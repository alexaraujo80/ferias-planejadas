// =====================================================================
// Módulo Organizador — regras de cálculo (funções puras, sem React nem banco).
// Ponto de equilíbrio, lucro por lotação e sugestão de veículo.
//
//   Custo fixo (CF)          = veículo + custos extras "total" (guia, taxas, brindes…)
//   Custo variável (CV)      = hospedagem por pessoa + extras "por passageiro"
//                              + % sobre o preço (taxa de pagamento, impostos, comissão)
//   Margem de contribuição   = preço − CV
//   Ponto de equilíbrio (PE) = ⌈ CF ÷ margem ⌉ passageiros
//   Lucro(n)                 = n × margem − CF
// =====================================================================

const EPS = 1e-9;
export const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const n0 = (v) => (v === "" || v == null || isNaN(Number(v)) ? 0 : Number(v));
const pos = (v) => (v === "" || v == null || isNaN(Number(v)) || Number(v) <= 0 ? null : Number(v));

export const TIPOS_VEICULO = [["van", "Van"], ["micro", "Micro-ônibus"], ["onibus", "Ônibus"], ["outro", "Outro"]];
export const CATEGORIAS_CUSTO = [["guia", "Guia"], ["ingresso", "Ingressos"], ["alimentacao", "Alimentação"], ["seguro", "Seguro viagem"], ["taxa", "Taxas"], ["brinde", "Brindes"], ["fixo", "Custo fixo"], ["outro", "Outro"]];
export const STATUS_EXCURSAO = [["planejamento", "Planejamento"], ["vendas_abertas", "Vendas abertas"], ["confirmada", "Confirmada"], ["em_andamento", "Em andamento"], ["concluida", "Concluída"], ["cancelada", "Cancelada"]];

/** Custo de hospedagem por pessoa de uma cotação (média ponderada pelas vagas de cada tipo de quarto). */
export function hospedagemPorPessoa(cotacao, quartos = []) {
  const diarias = Math.max(1, n0(cotacao?.diarias) || 1);
  const tipos = (quartos || [])
    .filter((q) => pos(q.capacidade) && q.valor_diaria !== "" && q.valor_diaria != null)
    .map((q) => {
      const cap = pos(q.capacidade);
      const total = n0(q.valor_diaria) * diarias;
      const porPessoa = q.modo_preco === "por_pessoa" ? total : total / cap;
      const qtd = q.quantidade_disponivel === "" || q.quantidade_disponivel == null ? null : n0(q.quantidade_disponivel);
      return { id: q.id, tipo: q.tipo_quarto, capacidade: cap, porPessoa: r2(porPessoa), vagas: qtd == null ? null : qtd * cap };
    });
  if (!tipos.length) return { porPessoa: 0, vagas: null, tipos: [], diarias };
  const comVagas = tipos.every((t) => t.vagas != null) && tipos.some((t) => t.vagas > 0);
  const porPessoa = comVagas
    ? tipos.reduce((a, t) => a + t.porPessoa * t.vagas, 0) / tipos.reduce((a, t) => a + t.vagas, 0)
    : tipos.reduce((a, t) => a + t.porPessoa, 0) / tipos.length;
  return { porPessoa: r2(porPessoa), vagas: comVagas ? tipos.reduce((a, t) => a + t.vagas, 0) : null, tipos, diarias, ponderado: comVagas };
}

/** Percentual total cobrado sobre o preço de venda (taxa de pagamento + impostos + comissão). */
export const pctSobrePreco = (exc) => n0(exc?.taxa_pagamento_pct) + n0(exc?.impostos_pct) + n0(exc?.comissao_pct);

/**
 * Custos da excursão para um cenário (veículo e hospedagem podem ser os escolhidos ou os do simulador).
 * @returns {{ cf, cvBase, veiculo, fixosExtras, hospedagemPessoa, extrasPessoa, capacidadeVeiculo, vagasHotel }}
 */
export function custos({ veiculo = null, hospedagem = null, quartos = [], extras = [] }) {
  const ativos = (extras || []).filter((c) => c.ativo !== false);
  const fixosExtras = r2(ativos.filter((c) => c.base !== "por_passageiro").reduce((a, c) => a + n0(c.valor), 0));
  const extrasPessoa = r2(ativos.filter((c) => c.base === "por_passageiro").reduce((a, c) => a + n0(c.valor), 0));
  const h = hospedagem ? hospedagemPorPessoa(hospedagem, quartos) : { porPessoa: 0, vagas: null };
  const valorVeiculo = r2(n0(veiculo?.valor_total));
  return {
    veiculo: valorVeiculo,
    fixosExtras,
    hospedagemPessoa: h.porPessoa,
    extrasPessoa,
    cf: r2(valorVeiculo + fixosExtras),
    cvBase: r2(h.porPessoa + extrasPessoa),
    capacidadeVeiculo: pos(veiculo?.capacidade),
    vagasHotel: h.vagas,
  };
}

/** Lotação considerada: o menor entre a capacidade da excursão e a do veículo. */
export function lotacao(capacidadeExcursao, capacidadeVeiculo) {
  const a = pos(capacidadeExcursao), b = pos(capacidadeVeiculo);
  if (a && b) return Math.min(a, b);
  return a || b || null;
}

/**
 * Ponto de equilíbrio e lucro.
 * @param {{ preco:number, cf:number, cvBase:number, pct?:number, capacidade?:number|null, vendidos?:number }} p
 */
export function equilibrio({ preco, cf, cvBase, pct = 0, capacidade = null, vendidos = 0 }) {
  const P = n0(preco), CF = n0(cf);
  const cv = r2(n0(cvBase) + (P * n0(pct)) / 100);
  const mc = r2(P - cv);
  const viavel = mc > 0;
  const pe = !viavel ? null : CF <= 0 ? 0 : Math.ceil(CF / mc - EPS);
  const primeiroLucro = !viavel ? null : Math.floor(CF / mc + EPS) + 1;
  const lucro = (n) => r2(n0(n) * mc - CF);
  const cap = pos(capacidade);
  const cenarios = cap ? [50, 75, 100].map((p) => { const n = Math.floor((cap * p) / 100); return { pct: p, n, lucro: lucro(n), receita: r2(n * P) }; }) : [];
  const v = Math.max(0, Math.floor(n0(vendidos)));
  return {
    preco: P, cf: CF, cv, mc, viavel, pe, primeiroLucro, capacidade: cap,
    cabeNaLotacao: viavel && cap ? pe <= cap : null,
    margemPct: P > 0 ? r2((mc / P) * 100) : 0,
    lucroLotado: cap ? lucro(cap) : null,
    margemTotalPct: cap && P > 0 ? r2((lucro(cap) / (cap * P)) * 100) : null,
    vendidos: v,
    lucroAtual: lucro(v),
    faltamParaPE: viavel ? Math.max(0, pe - v) : null,
    pctDoPE: viavel && pe > 0 ? r2((v / pe) * 100) : null,
    cenarios,
    lucro,
  };
}

/** Pontos do gráfico de lucro por número de passageiros (0 até a capacidade). */
export function serieLucro(eq, ate) {
  const max = Math.max(1, Math.floor(n0(ate) || eq.capacidade || Math.max(10, (eq.pe || 0) * 2)));
  const passo = max > 120 ? Math.ceil(max / 120) : 1;
  const out = [];
  for (let n = 0; n <= max; n += passo) out.push({ n, lucro: eq.lucro(n), receita: r2(n * eq.preco), custo: r2(eq.cf + n * eq.cv) });
  if (out[out.length - 1].n !== max) out.push({ n: max, lucro: eq.lucro(max), receita: r2(max * eq.preco), custo: r2(eq.cf + max * eq.cv) });
  return out;
}

/**
 * Compara as cotações de veículo para um número de passageiros.
 * Melhor = maior lucro entre os veículos que comportam n; empate → menor custo por assento.
 * @param {{ veiculos:any[], n:number, mc:number, fixosExtras:number, capacidadeExcursao?:number }} p
 */
export function compararVeiculos({ veiculos = [], n = 0, mc, fixosExtras = 0, capacidadeExcursao = null }) {
  const N = Math.max(0, Math.floor(n0(n)));
  const linhas = (veiculos || []).filter((v) => v.status !== "descartada" && pos(v.capacidade)).map((v) => {
    const cap = lotacao(capacidadeExcursao, v.capacidade);
    const cf = r2(n0(v.valor_total) + n0(fixosExtras));
    const pe = mc > 0 ? (cf <= 0 ? 0 : Math.ceil(cf / mc - EPS)) : null;
    return {
      id: v.id, tipo: v.tipo, fornecedor: v.fornecedor, capacidade: Number(v.capacidade), lotacao: cap,
      valor: r2(n0(v.valor_total)), custoAssento: r2(n0(v.valor_total) / Number(v.capacidade)),
      comporta: cap >= N, pe, peCabe: pe != null && pe <= cap,
      lucroAtual: cap >= N ? r2(N * mc - cf) : null,
      lucroLotado: r2(cap * mc - cf),
    };
  });
  const aptos = linhas.filter((l) => l.comporta).sort((a, b) => b.lucroAtual - a.lucroAtual || a.custoAssento - b.custoAssento);
  const melhor = aptos[0] || null;
  return { linhas: linhas.sort((a, b) => a.capacidade - b.capacidade || a.valor - b.valor), melhor, n: N };
}

/**
 * A partir de quantos vendidos o veículo maior dá mais lucro que o menor LOTADO.
 * Retorna null se nunca compensa dentro da lotação do maior.
 */
export function viradaVeiculo(menor, maior, mc, fixosExtras = 0, capacidadeExcursao = null) {
  if (!(mc > 0)) return null;
  const capMenor = lotacao(capacidadeExcursao, menor.capacidade), capMaior = lotacao(capacidadeExcursao, maior.capacidade);
  if (!(capMaior > capMenor)) return null;
  const melhorMenor = capMenor * mc - (n0(menor.valor_total) + n0(fixosExtras));
  const cfMaior = n0(maior.valor_total) + n0(fixosExtras);
  const n = Math.floor((melhorMenor + cfMaior) / mc + EPS) + 1;
  return n <= capMaior ? Math.max(n, capMenor + 1) : null;
}
