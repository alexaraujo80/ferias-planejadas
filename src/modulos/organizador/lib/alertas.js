// =====================================================================
// Alertas de decisão da excursão: quando fechar veículo e hotel, cotações e
// sinais vencendo, veículo mais vantajoso, quitação, atrasos e checklist.
// Funções puras; as regras vêm de agencias.regras_decisao.
// =====================================================================
import { custos, equilibrio, lotacao, compararVeiculos, pctSobrePreco, TIPOS_VEICULO } from "./calculos.js";
import { ATIVA, situacaoVenda } from "./vendas.js";
import { progresso } from "./checklist.js";

const TIPO = Object.fromEntries(TIPOS_VEICULO);
const ART = { van: "a van", micro: "o micro-ônibus", onibus: "o ônibus", outro: "o veículo" };
const FEM = { van: true };
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const dias = (de, ate) => Math.round((new Date(`${ate}T12:00:00Z`) - new Date(`${de}T12:00:00Z`)) / 86400000);
const pl = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const NIVEL = { alta: 0, media: 1, info: 2 };
export const PADRAO_REGRAS = { fechar_veiculo_pct_pe: 70, fechar_veiculo_dias_antes: 30, fechar_hospedagem_pct_pe: 80, aviso_validade_cotacao_dias: 5, aviso_sinal_dias: 3, quitacao_dias_antes: 15 };

/**
 * @param p { excursao, regras, veiculos, hospedagens, quartos, extras, vendas, parcelas, checklist, contextoChecklist, hoje, dono }
 * @returns lista de { chave, nivel, titulo, texto, acao }
 */
export function gerarAlertas(p) {
  const { excursao: e, veiculos = [], hospedagens = [], quartos = [], extras = [], vendas = [], parcelas = [], checklist = null, dono } = p;
  const R = { ...PADRAO_REGRAS, ...(p.regras || {}) };
  const hoje = p.hoje || new Date().toISOString().slice(0, 10);
  const out = [];
  const add = (chave, nivel, titulo, texto, acao) => out.push({ chave, nivel, titulo, texto, acao });
  if (["concluida", "cancelada"].includes(e.status)) return out;
  const ativas = vendas.filter(ATIVA);
  const vendidos = ativas.length;
  const faltam = e.data_ida ? dias(hoje, e.data_ida) : null;
  const vEsc = veiculos.find((v) => v.escolhida), hEsc = hospedagens.find((h) => h.escolhida);

  // ---- Decisões de custo (só o titular vê cotações) ----
  if (dono && (veiculos.length || hospedagens.length || extras.length)) {
    const c = custos({ veiculo: vEsc, hospedagem: hEsc, quartos: quartos.filter((q) => q.cotacao_id === hEsc?.id), extras });
    const cap = lotacao(e.capacidade_max, c.capacidadeVeiculo);
    const eq = e.preco_passageiro ? equilibrio({ preco: e.preco_passageiro, cf: c.cf, cvBase: c.cvBase, pct: pctSobrePreco(e), capacidade: cap, vendidos }) : null;
    if (eq && !eq.viavel) add("nao_viavel", "alta", "O preço não cobre o custo por passageiro", `Custo por passageiro de ${brl(eq.cv)} contra preço de ${brl(eq.preco)}. Cada venda aumenta o prejuízo.`, "equilibrio");
    else if (eq && eq.cabeNaLotacao === false) add("pe_maior_lotacao", "alta", "A excursão não se paga com esta lotação", `O ponto de equilíbrio (${eq.pe}) passa da lotação (${cap}). Teste outro veículo, hotel ou preço.`, "equilibrio");

    if (eq?.viavel && eq.pe > 0) {
      const pctPE = (vendidos / eq.pe) * 100;
      if (vEsc && vEsc.status !== "fechada") {
        if (pctPE >= R.fechar_veiculo_pct_pe) add("fechar_veiculo", "alta", "Momento de fechar o veículo", `As vendas atingiram ${Math.round(pctPE)}% do ponto de equilíbrio (sua regra: ${R.fechar_veiculo_pct_pe}%). Feche com ${vEsc.fornecedor || TIPO[vEsc.tipo]} e marque a cotação como fechada.`, "cotacoes");
        else if (faltam != null && faltam >= 0 && faltam <= R.fechar_veiculo_dias_antes) add("fechar_veiculo", "alta", "Prazo para fechar o veículo", `Faltam ${pl(faltam, "dia", "dias")} para a viagem (sua regra: ${R.fechar_veiculo_dias_antes} dias), com ${Math.round(pctPE)}% do ponto de equilíbrio vendido.`, "cotacoes");
      }
      if (hEsc && hEsc.status !== "fechada" && pctPE >= R.fechar_hospedagem_pct_pe) add("fechar_hospedagem", "alta", "Momento de fechar a hospedagem", `As vendas atingiram ${Math.round(pctPE)}% do ponto de equilíbrio (sua regra: ${R.fechar_hospedagem_pct_pe}%). Confirme com ${hEsc.fornecedor}.`, "cotacoes");
    }
    if (!vEsc && veiculos.some((v) => v.status !== "descartada") && vendidos > 0) add("sem_veiculo", "media", "Nenhum veículo escolhido", "Marque a cotação de veículo escolhida para o ponto de equilíbrio e os alertas usarem os valores certos.", "cotacoes");

    // Veículo mais vantajoso com as vendas atuais
    if (eq?.viavel && vEsc && vEsc.status !== "fechada" && vendidos > 0) {
      const cmp = compararVeiculos({ veiculos, n: vendidos, mc: eq.mc, fixosExtras: c.fixosExtras, capacidadeExcursao: e.capacidade_max });
      const atual = cmp.linhas.find((l) => l.id === vEsc.id);
      if (cmp.melhor && atual && cmp.melhor.id !== vEsc.id && (atual.lucroAtual == null || cmp.melhor.lucroAtual - atual.lucroAtual >= 1)) {
        const mq = veiculos.find((x) => x.id === cmp.melhor.id);
        const aviso = mq?.validade && mq.validade < hoje ? " Atenção: essa cotação está vencida; confirme o valor com o fornecedor." : "";
        add("veiculo_melhor", "media", `${cap1(ART[cmp.melhor.tipo])} é mais vantajos${FEM[cmp.melhor.tipo] ? "a" : "o"} agora`,
          (atual.lucroAtual == null ? `O veículo escolhido não comporta ${vendidos} passageiros; ${ART[cmp.melhor.tipo]} de ${cmp.melhor.capacidade} lugares comporta.`
            : `Com ${vendidos} vendidos, ${ART[cmp.melhor.tipo]} de ${cmp.melhor.capacidade} lugares dá ${brl(cmp.melhor.lucroAtual - atual.lucroAtual)} a mais de resultado que ${ART[vEsc.tipo]} escolhido${FEM[vEsc.tipo] ? "a" : ""}.`) + aviso, "equilibrio");
      }
    }

    // Validade das cotações e prazos de sinal
    const cot = [
      ...veiculos.map((v) => ({ ...v, rot: `do ${TIPO[v.tipo].toLowerCase()}${v.fornecedor ? ` (${v.fornecedor})` : ""}`, k: "v" })),
      ...hospedagens.map((h) => ({ ...h, rot: `do hotel ${h.fornecedor}`, k: "h" })),
    ];
    const relevantes = cot.filter((x) => x.status === "aberta" && (x.escolhida || !(x.k === "v" ? vEsc : hEsc)));
    for (const x of relevantes) {
      if (x.validade) {
        const d = dias(hoje, x.validade);
        if (d < 0) add(`validade:${x.id}`, x.escolhida ? "alta" : "media", `Cotação ${x.rot} vencida`, `Venceu em ${br(x.validade)}. Peça uma nova cotação ou confirme o valor com o fornecedor.`, "cotacoes");
        else if (d <= R.aviso_validade_cotacao_dias) add(`validade:${x.id}`, x.escolhida ? "alta" : "media", `Cotação ${x.rot} vence ${d === 0 ? "hoje" : `em ${pl(d, "dia", "dias")}`}`, `Validade até ${br(x.validade)}.`, "cotacoes");
      }
    }
    for (const x of cot.filter((y) => y.escolhida && y.status !== "fechada" && y.sinal_valor && y.sinal_prazo)) {
      const d = dias(hoje, x.sinal_prazo);
      if (d <= R.aviso_sinal_dias) add(`sinal:${x.id}`, "alta", d < 0 ? `Prazo do sinal ${x.rot} passou` : `Pague o sinal ${x.rot}`, `Sinal de ${brl(x.sinal_valor)} ${d < 0 ? "venceu em" : "até"} ${br(x.sinal_prazo)}.`, "cotacoes");
    }
  }

  // ---- Recebimentos ----
  const sit = ativas.map((s) => ({ s, ...situacaoVenda(s, parcelas, hoje) }));
  const atraso = sit.filter((x) => x.emAtraso > 0);
  if (atraso.length) add("atraso", "media", `${brl(atraso.reduce((a, x) => a + x.emAtraso, 0))} em atraso`, `${pl(atraso.length, "passageiro está", "passageiros estão")} com parcelas vencidas. Envie a cobrança ou um link de pagamento.`, "vendas");
  if (faltam != null && faltam >= 0 && faltam <= R.quitacao_dias_antes) {
    const comSaldo = sit.filter((x) => x.saldo > 0);
    if (comSaldo.length) add("quitacao", "alta", "Prazo de quitação chegou", `Faltam ${pl(faltam, "dia", "dias")} para a viagem e ${pl(comSaldo.length, "passageiro ainda deve", "passageiros ainda devem")} ${brl(comSaldo.reduce((a, x) => a + x.saldo, 0))} (sua regra: quitar até ${R.quitacao_dias_antes} dias antes).`, "vendas");
  }
  const agora = p.agora || Date.now();
  const vencendo = ativas.filter((s) => s.origem === "pagina_publica" && s.status === "reservado" && s.reserva_expira_em && new Date(s.reserva_expira_em).getTime() - agora < 12 * 3600 * 1000);
  if (vencendo.length) add("reservas", "info", `${pl(vencendo.length, "reserva da página vence", "reservas da página vencem")} em breve`, "Sem o sinal, a vaga é liberada automaticamente no fim do prazo.", "vendas");

  // ---- Checklist ----
  if (faltam != null && faltam >= 0) {
    if (checklist && checklist.length) {
      const pr = progresso(checklist, p.contextoChecklist || {});
      if (pr.pendentes > 0 && faltam <= 7) add("checklist", "alta", `Faltam ${pl(pr.pendentes, "item", "itens")} do checklist`, `A viagem é em ${pl(faltam, "dia", "dias")} e o checklist está ${pr.pct}% concluído.`, "checklist");
      else if (pr.pendentes > 0 && faltam <= 21) add("checklist", "media", `Checklist ${pr.pct}% concluído`, `${pl(pr.pendentes, "item pendente", "itens pendentes")}; a viagem é em ${pl(faltam, "dia", "dias")}.`, "checklist");
    } else if (faltam <= 30 && vendidos > 0) add("checklist", "media", "Crie o checklist da viagem", `A viagem é em ${pl(faltam, "dia", "dias")}. O checklist ajuda a não esquecer licença, seguro, rooming list e autorizações.`, "checklist");
  }
  return out.sort((a, b) => NIVEL[a.nivel] - NIVEL[b.nivel]);
}

/** Remove os alertas dispensados que ainda estão no prazo. */
export const filtrarDispensados = (alertas, dispensados = [], agora = Date.now()) =>
  alertas.filter((a) => !dispensados.some((d) => d.chave === a.chave && new Date(d.ate).getTime() > agora));
