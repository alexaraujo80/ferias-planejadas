// =====================================================================
// Painel da agência: ocupação, ranking de destinos e clientes recorrentes (funções puras).
// =====================================================================
import { ATIVA } from "./vendas.js";

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const normal = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

/** Ranking de destinos pelo lucro projetado (linhas = financeiro por excursão, com e.destino). */
export function rankingDestinos(linhas) {
  const m = {};
  for (const l of linhas) {
    if (l.e.status === "cancelada") continue;
    const chave = normal(l.e.destino) || "(sem destino)";
    const d = (m[chave] ||= { destino: l.e.destino || "Sem destino", excursoes: 0, passageiros: 0, vendido: 0, lucro: 0, capacidade: 0 });
    d.excursoes++; d.passageiros += l.vendidos; d.vendido = r2(d.vendido + l.totalVendido); d.lucro = r2(d.lucro + (l.lucroProjetado || 0));
    d.capacidade += Number(l.e.capacidade_max) || 0;
  }
  return Object.values(m).map((d) => ({ ...d, margem: d.vendido > 0 ? r2((d.lucro / d.vendido) * 100) : 0, ocupacao: d.capacidade ? r2((d.passageiros / d.capacidade) * 100) : null, lucroPorPassageiro: d.passageiros ? r2(d.lucro / d.passageiros) : 0 }))
    .sort((a, b) => b.lucro - a.lucro || b.vendido - a.vendido);
}

/** Clientes com mais viagens (vendas ativas ou concluídas). */
export function clientesRecorrentes(vendas, viajantes, limite = 10) {
  const V = Object.fromEntries(viajantes.map((v) => [v.id, v]));
  const m = {};
  for (const s of vendas) {
    if (!ATIVA(s)) continue;
    const c = (m[s.viajante_id] ||= { viajante: V[s.viajante_id], viagens: 0, gasto: 0, excursoes: new Set() });
    c.excursoes.add(s.excursao_id); c.viagens = c.excursoes.size; c.gasto = r2(c.gasto + Number(s.valor_final || 0));
  }
  return Object.values(m).filter((c) => c.viajante && !c.viajante.anonimizado_em && c.viagens >= 2)
    .sort((a, b) => b.viagens - a.viagens || b.gasto - a.gasto).slice(0, limite)
    .map(({ excursoes, ...c }) => c);
}

/** Índice NPS a partir das notas 0–10 (promotores 9–10, detratores 0–6). */
export function nps(notas) {
  const n = notas.length;
  if (!n) return null;
  const prom = notas.filter((x) => x >= 9).length, detr = notas.filter((x) => x <= 6).length;
  return { nps: Math.round(((prom - detr) / n) * 100), media: r2(notas.reduce((a, x) => a + x, 0) / n), respostas: n, promotores: prom, detratores: detr };
}

/** Totais gerais e taxa de clientes que voltaram. */
export function resumoAgencia(linhas, vendas) {
  const ativas = linhas.filter((l) => l.e.status !== "cancelada");
  const cap = ativas.reduce((a, l) => a + (Number(l.e.capacidade_max) || 0), 0);
  const pass = ativas.reduce((a, l) => a + l.vendidos, 0);
  const porCliente = {};
  for (const s of vendas.filter(ATIVA)) (porCliente[s.viajante_id] ||= new Set()).add(s.excursao_id);
  const clientes = Object.keys(porCliente).length;
  const voltaram = Object.values(porCliente).filter((x) => x.size >= 2).length;
  return {
    excursoes: ativas.length, passageiros: pass, ocupacao: cap ? r2((pass / cap) * 100) : null,
    vendido: r2(ativas.reduce((a, l) => a + l.totalVendido, 0)), lucro: r2(ativas.reduce((a, l) => a + (l.lucroProjetado || 0), 0)),
    clientes, taxaRetorno: clientes ? r2((voltaram / clientes) * 100) : null,
  };
}
