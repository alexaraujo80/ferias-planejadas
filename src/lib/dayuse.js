// Day use: custo do grupo, crédito de consumação, cardápio e o ranking dos melhores para N dias.

export const ESTRUTURA = [
  "Piscina", "Piscina infantil", "Praia ou rio", "Guarda-sol e espreguiçadeira", "Toalha", "Chuveiro e vestiário",
  "Restaurante", "Bar", "Recreação infantil", "Estacionamento", "Wi-Fi", "Acessibilidade", "Aceita pet", "Música ao vivo", "Transfer",
];
export const CONSUMO = [["", "Não informado"], ["total", "Sim, o valor todo vira consumação"], ["parcial", "Sim, parte do valor"], ["nao", "Não vira consumação"]];
export const CONSUMO_CURTO = { total: "Vira consumação", parcial: "Consumação parcial", nao: "Não vira consumação" };
export const PESOS_DAYUSE = { preco: 35, estrutura: 25, cardapio: 15, clubes: 10, avaliacao: 15 };
export const CRITERIOS_DAYUSE = [
  ["preco", "Custo do grupo"], ["estrutura", "Estrutura"], ["cardapio", "Cardápio"], ["clubes", "Clubes de benefícios"], ["avaliacao", "Sua avaliação"],
];

const num = (v) => { if (v === "" || v == null) return null; const n = Number(String(v).replace(",", ".")); return Number.isFinite(n) ? n : null; };
const r2 = (v) => Math.round(v * 100) / 100;

/** Idades dos viajantes: adultos sem idade (null) e crianças com a idade informada. */
export function pessoasDaViagem(trip) {
  const adultos = Math.max(0, Number(trip?.adults) || 0);
  const criancas = Math.max(0, Number(trip?.children) || 0);
  const idades = String(trip?.childrenAges || "").split(",").map((x) => num(x.trim())).filter((x) => x != null);
  return [...Array(adultos).fill(null), ...Array.from({ length: criancas }, (_, i) => (idades[i] != null ? idades[i] : 8))];
}

/** Valor de entrada de uma pessoa: adulto, criança pagante, criança grátis. */
export function precoPessoa(d, idade) {
  const adulto = num(d.adultPrice) || 0;
  if (idade == null) return adulto;
  const gratis = num(d.childFreeUntil);
  if (gratis != null && idade <= gratis) return 0;
  const crianca = num(d.childPrice), ate = num(d.childPriceUntil);
  if (crianca != null && idade <= (ate ?? 12)) return crianca;
  return adulto;
}

/** Média do cardápio por pessoa (preço ÷ quantas pessoas o prato serve). */
export function mediaCardapio(menu) {
  const ok = (menu || []).filter((p) => num(p.price) > 0);
  if (!ok.length) return null;
  return r2(ok.reduce((a, p) => a + num(p.price) / Math.max(1, num(p.serves) || 1), 0) / ok.length);
}

/** Custos do grupo num dia de day use. */
export function custoDayUse(d, trip) {
  const pessoas = pessoasDaViagem(trip);
  const precos = pessoas.map((i) => precoPessoa(d, i));
  const entrada = r2(precos.reduce((a, b) => a + b, 0));
  const pagantes = precos.filter((p) => p > 0).length;
  let credito = 0;
  if (d.consumo === "total") credito = entrada;
  else if (d.consumo === "parcial") credito = Math.min(entrada, r2((num(d.consumoValor) || 0) * pagantes));
  const media = mediaCardapio(d.menu);
  // criança come cerca de meia porção
  const equivalentes = pessoas.reduce((a, i) => a + (i != null && i <= 10 ? 0.5 : 1), 0);
  const comida = media != null ? r2(media * equivalentes) : null;
  const liquido = r2(entrada - credito);
  const gastoDia = r2(entrada + (comida != null ? Math.max(0, comida - credito) : 0));
  return { pessoas: pessoas.length, pagantes, entrada, credito: r2(credito), liquido, comida, gastoDia, media };
}

/** Ranking: nota de 0 a 100 por critério, com o peso redistribuído quando falta informação. */
export function rankingDayUse(lista, trip, programasDoUsuario = [], pesos = PESOS_DAYUSE) {
  const meus = new Set(programasDoUsuario.map((p) => p.id));
  const base = lista.map((d) => ({ d, c: custoDayUse(d, trip) }));
  const faixa = (vals) => { const v = vals.filter((x) => x != null); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  const norm = (v, f) => (v == null || !f ? null : f[1] === f[0] ? 100 : ((f[1] - v) / (f[1] - f[0])) * 100);
  const fPreco = faixa(base.map((x) => (num(x.d.adultPrice) != null ? x.c.liquido : null)));
  const fCard = faixa(base.map((x) => x.c.media));
  const out = base.map(({ d, c }) => {
    const p = {}, det = {};
    const temPreco = num(d.adultPrice) != null;
    p.preco = temPreco ? norm(c.liquido, fPreco) : null;
    det.preco = temPreco ? `Entrada do grupo ${fmt(c.entrada)}${c.credito ? `, ${fmt(c.credito)} voltam em consumação` : ""}: custo líquido ${fmt(c.liquido)}` : "Valor por pessoa não informado";
    const est = (d.features || []).filter((f) => ESTRUTURA.includes(f)).length + (String(d.featuresOther || "").trim() ? 1 : 0);
    p.estrutura = (d.features || []).length || d.featuresOther ? Math.min(100, (est / 10) * 100) : null;
    det.estrutura = p.estrutura != null ? `${est} item(ns) de estrutura (10 ou mais = 100)` : "Estrutura não informada";
    p.cardapio = c.media != null ? norm(c.media, fCard) : null;
    det.cardapio = c.media != null ? `Média de ${fmt(c.media)} por pessoa no cardápio` : "Cardápio sem preços";
    const clubes = d.clubs || [];
    if (d.acceptsClubs === "nao") { p.clubes = 0; det.clubes = "Não aceita clubes de benefícios"; }
    else if (clubes.some((id) => meus.has(id))) { p.clubes = 100; det.clubes = "Aceita um clube que você tem"; }
    else if (d.acceptsClubs === "sim") { p.clubes = 50; det.clubes = "Aceita clubes, mas não os seus"; }
    else { p.clubes = null; det.clubes = "Não informado se aceita clubes"; }
    p.avaliacao = num(d.rating) ? (num(d.rating) / 5) * 100 : null;
    det.avaliacao = num(d.rating) ? `Sua nota: ${d.rating}/5` : "Sem avaliação pessoal";
    let ws = 0, acc = 0; const falta = [];
    CRITERIOS_DAYUSE.forEach(([k, l]) => { const w = Number(pesos[k]) || 0; if (!w) return; if (p[k] == null) { falta.push(l); return; } ws += w; acc += w * p[k]; });
    return { d, c, p, det, nota: ws ? acc / ws : null, falta };
  });
  return out.sort((a, b) => (b.nota ?? -1) - (a.nota ?? -1) || a.c.liquido - b.c.liquido);
}

/** Os N melhores lugares, um por dia, sem repetir, e o total previsto para o grupo. */
export function sugestaoDias(ranking, dias) {
  const n = Math.max(0, Math.floor(Number(dias) || 0));
  const escolhidos = ranking.filter((r) => r.nota != null).slice(0, n);
  const total = r2(escolhidos.reduce((a, r) => a + r.c.gastoDia, 0));
  const comida = escolhidos.some((r) => r.c.comida != null);
  return { dias: n, escolhidos, total, faltam: Math.max(0, n - escolhidos.length), incluiComida: comida };
}

export const resumoConsumo = (d) => (d.consumo === "parcial" && num(d.consumoValor) ? `${CONSUMO_CURTO.parcial}: ${fmt(num(d.consumoValor))} por pessoa` : CONSUMO_CURTO[d.consumo] || "");

function fmt(v) { return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); }

/** Reduz a foto para caber no registro (lado maior 720 px, JPEG). Só no navegador. */
export function comprimirFoto(arquivo, lado = 720, qualidade = 0.68) {
  return new Promise((ok, erro) => {
    if (!arquivo || !/^image\//.test(arquivo.type)) { erro(new Error("Escolha um arquivo de imagem.")); return; }
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, lado / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL("image/jpeg", qualidade));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error("Não foi possível ler a imagem.")); };
    img.src = url;
  });
}
