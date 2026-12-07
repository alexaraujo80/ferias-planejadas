// =====================================================================
// Checklist "pronta para viajar": modelo padrão, itens verificados pelo app e % concluído.
// =====================================================================
import { ATIVA, menorDeIdade, pendenciasCadastro } from "./vendas.js";

export const CATEGORIAS_CHECK = [["transporte", "Transporte"], ["hospedagem", "Hospedagem"], ["passageiros", "Passageiros"], ["documentos", "Documentos e seguro"], ["financeiro", "Financeiro"], ["comunicacao", "Comunicação"], ["geral", "Outros"]];

export const MODELO_PADRAO = [
  { titulo: "Veículo contratado e contrato assinado", categoria: "transporte", chave_auto: "veiculo_contratado" },
  { titulo: "Transportadora com autorização de fretamento (ANTT nas interestaduais; órgão estadual nas intermunicipais)", categoria: "transporte" },
  { titulo: "Licença de Viagem emitida e lista oficial de passageiros entregue ao motorista", categoria: "transporte" },
  { titulo: "Motorista(s) definido(s) e documentos conferidos", categoria: "transporte" },
  { titulo: "Hospedagem confirmada", categoria: "hospedagem", chave_auto: "hospedagem_confirmada" },
  { titulo: "Rooming list enviada ao hotel", categoria: "hospedagem" },
  { titulo: "Todos os passageiros com cadastro completo", categoria: "passageiros", chave_auto: "cadastros_completos" },
  { titulo: "Autorização de viagem para menores de idade", categoria: "passageiros", chave_auto: "menores" },
  { titulo: "Seguro viagem contratado com todos os passageiros incluídos", categoria: "documentos" },
  { titulo: "Pagamentos quitados ou pendências tratadas", categoria: "financeiro", chave_auto: "pagamentos_quitados" },
  { titulo: "Roteiro e informações enviados aos viajantes", categoria: "comunicacao" },
  { titulo: "Contatos de emergência e lista de embarque impressa", categoria: "comunicacao" },
];

/** Dados que os itens automáticos consultam. */
export function contextoChecklist({ excursao, veiculos = [], hospedagens = [], vendas = [], viajantes = [] }) {
  const V = Object.fromEntries(viajantes.map((v) => [v.id, v]));
  const ativas = vendas.filter(ATIVA);
  const pass = ativas.map((s) => V[s.viajante_id]).filter(Boolean);
  return {
    veiculo: veiculos.find((v) => v.escolhida) || null,
    hospedagem: hospedagens.find((h) => h.escolhida) || null,
    passageiros: ativas.length,
    incompletos: pass.filter((v) => pendenciasCadastro(v, excursao?.data_ida).length > 0).length,
    menores: pass.filter((v) => menorDeIdade(v, excursao?.data_ida)).length,
    comSaldo: ativas.filter((s) => s.status !== "quitado").length,
    custosVisiveis: veiculos.length + hospedagens.length > 0,
  };
}

/** Resultado de um item automático: { status: 'ok'|'pendente'|'na'|null, info } (null = decide o organizador). */
export function verificarAuto(chave, c) {
  switch (chave) {
    case "veiculo_contratado":
      if (!c.custosVisiveis) return { status: null, info: "" };
      return c.veiculo?.status === "fechada" ? { status: "ok", info: "veículo marcado como contratado" } : { status: null, info: c.veiculo ? "marque a cotação escolhida como “Fechada” nas cotações" : "nenhum veículo escolhido" };
    case "hospedagem_confirmada":
      if (!c.custosVisiveis) return { status: null, info: "" };
      return c.hospedagem?.status === "fechada" ? { status: "ok", info: "hospedagem marcada como contratada" } : { status: null, info: c.hospedagem ? "marque a cotação escolhida como “Fechada”" : "nenhuma hospedagem escolhida" };
    case "cadastros_completos":
      if (!c.passageiros) return { status: null, info: "nenhum passageiro ainda" };
      return c.incompletos === 0 ? { status: "ok", info: `${c.passageiros} passageiros com cadastro completo` } : { status: "pendente", info: `${c.incompletos} com cadastro incompleto` };
    case "menores":
      if (!c.passageiros) return { status: null, info: "" };
      return c.menores === 0 ? { status: "na", info: "nenhum menor de idade" } : { status: null, info: `${c.menores} ${c.menores === 1 ? "menor" : "menores"} de idade na lista` };
    case "pagamentos_quitados":
      if (!c.passageiros) return { status: null, info: "" };
      return c.comSaldo === 0 ? { status: "ok", info: "todos quitados" } : { status: null, info: `${c.comSaldo} ${c.comSaldo === 1 ? "passageiro" : "passageiros"} com saldo` };
    default:
      return { status: null, info: "" };
  }
}

/** Status que vale para o item: "não se aplica" manual vence; depois o automático; depois o manual. */
export function statusEfetivo(item, c) {
  if (item.status === "na") return { status: "na", auto: false, info: "" };
  const a = item.chave_auto ? verificarAuto(item.chave_auto, c) : { status: null, info: "" };
  if (a.status === "ok" || a.status === "na") return { status: a.status, auto: true, info: a.info };
  if (a.status === "pendente") return { status: "pendente", auto: true, info: a.info };
  return { status: item.status, auto: false, info: a.info };
}

export function progresso(itens, c) {
  const st = itens.map((i) => statusEfetivo(i, c).status);
  const aplicaveis = st.filter((s) => s !== "na").length;
  const ok = st.filter((s) => s === "ok").length;
  return { ok, total: aplicaveis, pendentes: aplicaveis - ok, pct: aplicaveis ? Math.round((ok / aplicaveis) * 100) : 0 };
}
