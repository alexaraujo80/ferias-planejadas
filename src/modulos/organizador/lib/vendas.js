// =====================================================================
// Módulo Organizador — regras de viajantes e vendas (funções puras).
// CPF, idade, cadastro completo para o seguro, situação de cada venda
// (saldo, parcelas em atraso) e totais da excursão.
// O banco é quem decide o status oficial da venda; aqui só se lê e resume.
// =====================================================================

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const num = (v) => (v === "" || v == null || isNaN(Number(v)) ? 0 : Number(v));

export const STATUS_VENDA = [["reservado", "Reservado"], ["sinal_pago", "Sinal pago"], ["quitado", "Quitado"], ["cancelado", "Cancelado"], ["reembolsado", "Reembolsado"]];
export const STATUS_VENDA_COR = { reservado: "b-sand", sinal_pago: "b-blue", quitado: "b-green", cancelado: "b-red", reembolsado: "" };
export const FORMAS = [["pix", "Pix"], ["cartao", "Cartão"], ["dinheiro", "Dinheiro"], ["transferencia", "Transferência"], ["boleto", "Boleto"], ["outro", "Outro"]];
export const ATIVA = (v) => !["cancelado", "reembolsado"].includes(v.status);

// ---------- CPF ----------
export const soDigitos = (s) => String(s || "").replace(/\D/g, "");
export function cpfValido(cpf) {
  const d = soDigitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n) => { let s = 0; for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}
export const formatarCpf = (cpf) => { const d = soDigitos(cpf); return d.length === 11 ? `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}` : cpf || ""; };
/** Máscara enquanto digita: 000.000.000-00 */
export const mascaraCpf = (s) => {
  const d = soDigitos(s).slice(0, 11);
  return d.replace(/^(\d{3})(\d)/, "$1.$2").replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1-$2");
};

// ---------- Idade ----------
/** Idade completa em anos numa data (padrão: hoje). */
export function idade(nascimento, naData) {
  if (!nascimento) return null;
  const [y, m, d] = String(nascimento).slice(0, 10).split("-").map(Number);
  const ref = naData ? String(naData).slice(0, 10).split("-").map(Number) : (() => { const t = new Date(); return [t.getFullYear(), t.getMonth() + 1, t.getDate()]; })();
  let a = ref[0] - y;
  if (ref[1] < m || (ref[1] === m && ref[2] < d)) a--;
  return a;
}
export const menorDeIdade = (v, dataViagem) => { const i = idade(v?.data_nascimento, dataViagem); return i != null && i < 18; };

// ---------- Cadastro completo (o mínimo que a seguradora pede) ----------
export function pendenciasCadastro(v, dataViagem) {
  if (!v) return ["cadastro"];
  const f = [];
  if (String(v.nome_completo || "").trim().split(/\s+/).length < 2) f.push("nome completo");
  if (!v.cpf) f.push("CPF");
  if (!v.data_nascimento) f.push("data de nascimento");
  const menor = menorDeIdade(v, dataViagem);
  if (!v.telefone && !v.email && !(menor && v.responsavel_id)) f.push("telefone ou e-mail");
  if (menor && !v.responsavel_id) f.push("responsável (menor de idade)");
  return f;
}

// ---------- Parcelas (prévia igual à função gerar_parcelas do banco) ----------
const addMeses = (iso, n) => {
  const [y, m, d] = iso.split("-").map(Number);
  const alvo = new Date(Date.UTC(y, m - 1 + n, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
};
export function previaParcelas(valorFinal, qtd, primeiro, entrada = 0) {
  const total = r2(valorFinal), q = Math.floor(num(qtd));
  if (!(total > 0) || q < 1 || !primeiro) return [];
  const out = []; let resto = total, n = q, off = 0;
  if (num(entrada) > 0 && q > 1 && num(entrada) < total) { out.push({ numero: 1, valor: r2(entrada), vencimento: primeiro }); resto = r2(total - r2(entrada)); n = q - 1; off = 1; }
  const base = Math.floor((resto * 100) / n) / 100;
  for (let i = 1; i <= n; i++) out.push({ numero: off + i, valor: i === n ? r2(resto - base * (n - 1)) : base, vencimento: addMeses(primeiro, off + i - 1) });
  return out;
}

// ---------- Situação da venda ----------
/** Saldo, parcelas vencidas e próximo vencimento. `hoje` em ISO (aaaa-mm-dd). */
export function situacaoVenda(venda, parcelas = [], hoje) {
  const h = hoje || new Date().toISOString().slice(0, 10);
  const ativa = ATIVA(venda);
  const saldo = ativa ? Math.max(0, r2(num(venda.valor_final) - num(venda.valor_pago))) : 0;
  const pend = ativa ? parcelas.filter((p) => p.venda_id === venda.id && p.status === "pendente").sort((a, b) => a.numero - b.numero) : [];
  // Valor em atraso: soma das parcelas vencidas, descontando o que já foi pago parcialmente da primeira em aberto.
  const pagas = parcelas.filter((p) => p.venda_id === venda.id && p.status === "paga").reduce((a, p) => a + num(p.valor), 0);
  let credito = Math.max(0, r2(num(venda.valor_pago) - pagas));
  let emAtraso = 0, qtdAtraso = 0;
  for (const p of pend) {
    const devido = Math.max(0, r2(num(p.valor) - credito)); credito = Math.max(0, r2(credito - num(p.valor)));
    if (p.vencimento < h && devido > 0) { emAtraso = r2(emAtraso + devido); qtdAtraso++; }
  }
  const prox = pend.find((p) => p.vencimento >= h) || null;
  return { ativa, saldo, emAtraso, qtdAtraso, proximo: prox, temParcelas: parcelas.some((p) => p.venda_id === venda.id && p.status !== "cancelada") };
}

/** Totais da excursão a partir das vendas e parcelas. */
export function resumoVendas(vendas = [], parcelas = [], hoje) {
  const ativas = vendas.filter(ATIVA);
  const sit = ativas.map((v) => situacaoVenda(v, parcelas, hoje));
  return {
    vendidos: ativas.length,
    totalVendido: r2(ativas.reduce((a, v) => a + num(v.valor_final), 0)),
    recebido: r2(ativas.reduce((a, v) => a + num(v.valor_pago), 0)),
    aReceber: r2(sit.reduce((a, s) => a + s.saldo, 0)),
    emAtraso: r2(sit.reduce((a, s) => a + s.emAtraso, 0)),
    inadimplentes: sit.filter((s) => s.emAtraso > 0).length,
    quitados: ativas.filter((v) => v.status === "quitado").length,
    descontos: r2(ativas.reduce((a, v) => a + num(v.desconto), 0)),
    cancelados: vendas.length - ativas.length,
  };
}

// ---------- Fase 3: links e financeiro ----------
/** Quanto falta de cada parcela (os pagamentos quitam na ordem) — igual a fp_devido_parcelas do banco. */
export function devidoPorParcela(venda, parcelas = []) {
  let pago = num(venda.valor_pago), acum = 0;
  return parcelas.filter((p) => p.venda_id === venda.id && p.status !== "cancelada").sort((a, b) => a.numero - b.numero)
    .map((p) => { acum = r2(acum + num(p.valor)); return { ...p, devido: Math.max(0, Math.min(num(p.valor), r2(acum - pago))) }; });
}
/** Valor pago acima do total (crédito a devolver). */
export const credito = (venda) => Math.max(0, r2(num(venda.valor_pago) - num(venda.valor_final)));

/**
 * Financeiro de uma excursão com as cotações escolhidas.
 * custoTotal = custo fixo + (custo por passageiro × vendidos) + % sobre o valor vendido.
 * lucroProjetado = vendido − custoTotal; emCaixa = recebido − custoTotal.
 */
export function financeiroExcursao({ resumo, cf = 0, cvBase = 0, pct = 0, lucroLotado = null }) {
  const custoTotal = r2(num(cf) + num(cvBase) * resumo.vendidos + (resumo.totalVendido * num(pct)) / 100);
  return {
    ...resumo,
    custoTotal,
    lucroProjetado: r2(resumo.totalVendido - custoTotal),
    emCaixa: r2(resumo.recebido - custoTotal),
    lucroLotado,
  };
}

/** Recebimentos líquidos (pagamentos − reembolsos) por mês aaaa-mm, nos últimos `meses`. */
export function recebidoPorMes(pagamentos = [], meses = 6, hoje) {
  const h = hoje ? new Date(`${hoje}T12:00:00Z`) : new Date();
  const chaves = [];
  for (let i = meses - 1; i >= 0; i--) { const d = new Date(Date.UTC(h.getUTCFullYear(), h.getUTCMonth() - i, 1)); chaves.push(d.toISOString().slice(0, 7)); }
  const m = Object.fromEntries(chaves.map((k) => [k, 0]));
  for (const p of pagamentos) { const k = String(p.pago_em).slice(0, 7); if (k in m) m[k] = r2(m[k] + (p.tipo === "reembolso" ? -1 : 1) * num(p.valor)); }
  return chaves.map((k) => ({ mes: k, valor: m[k] }));
}
