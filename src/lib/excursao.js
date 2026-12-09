// Viagem por excursão: opções do formulário e a nota de transporte das ofertas de excursão.

export const VEICULOS = [
  ["", "Não informado"], ["leito", "Ônibus leito"], ["semileito", "Ônibus semileito"], ["executivo", "Ônibus executivo"],
  ["convencional", "Ônibus convencional"], ["dd", "Ônibus double deck"], ["micro", "Micro-ônibus"], ["van", "Van"],
];
export const VEICULO_LABEL = Object.fromEntries(VEICULOS);
export const VEICULO_NOTA = { leito: 100, dd: 90, semileito: 85, executivo: 70, micro: 55, van: 50, convencional: 40 };

export const COMODIDADES = ["Ar-condicionado", "Banheiro", "Wi-Fi", "Tomadas USB", "Água e serviço de bordo", "TV / som"];
export const INCLUI = ["Transporte", "Hospedagem", "Café da manhã", "Almoço", "Jantar", "Guia acompanhante", "Seguro-viagem", "Ingressos", "Passeios"];

export const ehExcursao = (trip) => (trip?.transport || []).includes("Excursão");
export const ofertaExcursao = (q) => q?.kind === "excursao";

/** Nota (0 a 100) do transporte de uma oferta de excursão e a explicação. null se nada foi informado. */
export function notaTransporte(q) {
  const partes = [], txt = [];
  if (VEICULO_NOTA[q.vehicle] != null) { partes.push(VEICULO_NOTA[q.vehicle]); txt.push(VEICULO_LABEL[q.vehicle].toLowerCase()); }
  const com = (q.amenities || []).filter((a) => COMODIDADES.includes(a));
  if (q.vehicle || com.length) { partes.push((com.length / COMODIDADES.length) * 100); txt.push(`${com.length} de ${COMODIDADES.length} comodidades`); }
  if (q.guide === "sim" || q.guide === "nao") { partes.push(q.guide === "sim" ? 100 : 0); txt.push(q.guide === "sim" ? "com guia" : "sem guia"); }
  if (q.antt === "sim" || q.antt === "nao") { partes.push(q.antt === "sim" ? 100 : 0); txt.push(q.antt === "sim" ? "fretamento ANTT informado" : "sem registro ANTT informado"); }
  if (!partes.length) return { nota: null, det: "Veículo, comodidades e guia não informados" };
  return { nota: partes.reduce((a, b) => a + b, 0) / partes.length, det: `Média de: ${txt.join(", ")}` };
}

/** Pontos fortes e fracos específicos de excursão. */
export function prosConsExcursao(q) {
  const pros = [], cons = [];
  if (["leito", "dd", "semileito"].includes(q.vehicle)) pros.push(VEICULO_LABEL[q.vehicle]);
  if (q.vehicle === "convencional") cons.push("Ônibus convencional");
  const com = q.amenities || [];
  if (com.includes("Banheiro")) pros.push("Ônibus com banheiro"); else if (q.vehicle && !["van", "micro"].includes(q.vehicle)) cons.push("Sem banheiro informado");
  if (q.guide === "sim") pros.push("Guia acompanhante");
  if (q.antt === "sim") pros.push("Fretamento ANTT informado"); if (q.antt === "nao") cons.push("Sem registro ANTT informado");
  const inc = q.includes || [];
  if (inc.includes("Seguro-viagem")) pros.push("Seguro incluso");
  return { pros, cons };
}

/** Dados da excursão que vêm da oferta escolhida, sem apagar o que o viajante já preencheu. */
export function dadosDaOferta(exc = {}, q) {
  const vazio = (v) => v == null || v === "" || (Array.isArray(v) && !v.length);
  const de = { organizer: q.agency, contact: q.phone || q.email, cadastur: q.cadastur, vehicle: q.vehicle, boarding: q.boardingPlace, departure: q.departureTime, includes: q.includes, link: q.link };
  const out = { ...exc };
  Object.entries(de).forEach(([k, v]) => { if (vazio(out[k]) && !vazio(v)) out[k] = v; });
  return out;
}

/** Contagem regressiva e situação do embarque para o card do Dashboard. */
export function situacaoEmbarque(trip, hoje) {
  if (!trip?.startDate) return null;
  const d = Math.round((new Date(`${trip.startDate}T12:00:00Z`) - new Date(`${hoje}T12:00:00Z`)) / 86400000);
  if (d > 1) return `Embarque em ${d} dias`;
  if (d === 1) return "Embarque amanhã";
  if (d === 0) return "Embarque hoje";
  return null;
}
