// =====================================================================
// Mapa de assentos e distribuição dos quartos (funções puras).
// Usadas no app e no portal do viajante.
// =====================================================================

export const LAYOUTS = [["2+2", "2 + 2 (ônibus e micro)"], ["2+1", "2 + 1 (executivo / leito)"], ["1+1", "1 + 1 (van)"]];

/**
 * Fileiras do veículo. Cada fileira é uma lista de células: número da poltrona, "c" (corredor) ou null (vazio).
 * A numeração segue a ordem usual: da frente para trás, janela esquerda → corredor → janela direita.
 */
export function gerarMapa(capacidade, layout = "2+2") {
  const cap = Math.max(0, Math.floor(Number(capacidade) || 0));
  const [esq, dir] = (layout || "2+2").split("+").map(Number);
  const porFileira = esq + dir;
  const fileiras = [];
  let n = 1;
  while (n <= cap) {
    const f = [];
    for (let i = 0; i < esq; i++) f.push(n <= cap ? n++ : null);
    f.push("c");
    for (let i = 0; i < dir; i++) f.push(n <= cap ? n++ : null);
    fileiras.push(f);
  }
  return { colunas: porFileira + 1, fileiras };
}

/**
 * Distribui passageiros nos quartos. Mantém juntos os grupos (menor + responsável, ou o mesmo `grupo`).
 * @param passageiros [{ venda_id, grupo, quarto_id }]  (quarto_id já definido é respeitado)
 * @param quartos [{ id, capacidade }]
 * @returns { atribuicoes: {venda_id: quarto_id}, semQuarto: [venda_id] }
 */
export function distribuirQuartos(passageiros, quartos) {
  const livre = Object.fromEntries(quartos.map((q) => [q.id, Number(q.capacidade) || 0]));
  for (const p of passageiros) if (p.quarto_id && p.quarto_id in livre) livre[p.quarto_id]--;
  const pendentes = passageiros.filter((p) => !p.quarto_id || !(p.quarto_id in livre));
  const grupos = {};
  for (const p of pendentes) (grupos[p.grupo || p.venda_id] ||= []).push(p.venda_id);
  const lista = Object.values(grupos).sort((a, b) => b.length - a.length);
  const atribuicoes = {}, semQuarto = [];
  for (const g of lista) {
    // menor quarto que cabe o grupo inteiro (evita desperdiçar quartos grandes)
    const cabe = quartos.filter((q) => livre[q.id] >= g.length).sort((a, b) => livre[a.id] - livre[b.id])[0];
    if (cabe) { g.forEach((v) => (atribuicoes[v] = cabe.id)); livre[cabe.id] -= g.length; continue; }
    // não cabe junto: separa nos quartos com mais espaço
    for (const v of g) {
      const q = quartos.filter((x) => livre[x.id] > 0).sort((a, b) => livre[b.id] - livre[a.id])[0];
      if (q) { atribuicoes[v] = q.id; livre[q.id]--; } else semQuarto.push(v);
    }
  }
  return { atribuicoes, semQuarto };
}

/** Grupo de quarto de cada viajante: o menor fica com o responsável. */
export const grupoDoViajante = (v) => v?.responsavel_id || v?.id;

/** Sugere quartos a partir dos tipos da hospedagem escolhida: usa o duplo (ou o menor tipo) para todos. */
export function sugerirQuartos(tiposHotel = [], passageiros = 0) {
  const tipos = tiposHotel.filter((t) => Number(t.capacidade) > 0).sort((a, b) => Number(a.capacidade) - Number(b.capacidade));
  if (!tipos.length || passageiros <= 0) return [];
  const base = tipos.find((t) => Number(t.capacidade) === 2) || tipos[0];
  const n = Math.ceil(passageiros / Number(base.capacidade));
  return Array.from({ length: n }, (_, i) => ({ nome: String(101 + i), tipo: base.tipo_quarto, capacidade: Number(base.capacidade) }));
}
