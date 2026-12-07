// =====================================================================
// Mensagens prontas para o WhatsApp (links wa.me com texto preenchido).
// =====================================================================
import { soDigitos } from "./vendas.js";

const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const nome1 = (s) => String(s || "").trim().split(/\s+/)[0] || "";
const hora = (h) => (h ? String(h).slice(0, 5) : "");

/** Link do WhatsApp para um número brasileiro (com ou sem DDI). null se o número for inválido. */
export function linkWhats(tel, texto) {
  const d = soDigitos(tel).replace(/^55(?=\d{10,11}$)/, "");
  if (d.length < 10 || d.length > 11) return null;
  return `https://wa.me/55${d}?text=${encodeURIComponent(texto)}`;
}

export const TIPOS_MENSAGEM = [
  ["confirmacao", "Confirmação da reserva"],
  ["portal", "Link do portal do viajante"],
  ["roteiro", "Roteiro da viagem"],
  ["lembrete", "Lembrete de embarque"],
  ["cobranca", "Cobrança"],
  ["pesquisa", "Pesquisa de satisfação"],
];

/**
 * Texto de cada mensagem.
 * c = { tipo, agencia, excursao, viajante, venda, embarque, saldo, emAtraso, proximo, portalUrl }
 */
export function mensagem(c) {
  const { agencia: a, excursao: e, viajante: v, venda: s, embarque: b } = c;
  const oi = `Olá, ${nome1(v?.nome_completo)}!`;
  const ass = a?.nome ? `\n${a.nome}` : "";
  const quando = e?.data_ida ? ` (${br(e.data_ida)}${e.data_volta ? ` a ${br(e.data_volta)}` : ""})` : "";
  switch (c.tipo) {
    case "confirmacao":
      return `${oi} Sua vaga na excursão ${e.titulo}${quando} está confirmada ✅\nValor: ${brl(s.valor_final)}${Number(s.valor_pago) > 0 ? ` · pago: ${brl(s.valor_pago)}` : ""}.${c.portalUrl ? `\nNo seu portal você vê roteiro, pagamentos e dados do embarque: ${c.portalUrl}` : ""}${ass}`;
    case "portal":
      return `${oi} Este é o seu portal da excursão ${e.titulo}: ${c.portalUrl}\nLá estão o roteiro, as parcelas, o embarque${e.poltrona_portal ? ", a escolha da poltrona" : ""} e o QR code para apresentar no embarque.${ass}`;
    case "roteiro":
      return `${oi} Segue o roteiro da excursão ${e.titulo}${quando}:\n\n${e.roteiro_resumo || "(roteiro a confirmar)"}${b ? `\n\nEmbarque: ${hora(b.horario) ? `${hora(b.horario)} · ` : ""}${b.local}${b.endereco ? ` (${b.endereco})` : ""}` : ""}${ass}`;
    case "lembrete":
      return `${oi} Lembrete do embarque para ${e.titulo} 🚌\n📅 ${br(e.data_ida)}${b ? `\n📍 ${b.local}${b.endereco ? ` — ${b.endereco}` : ""}\n⏰ ${hora(b.horario) || "horário a confirmar"} (chegue 30 minutos antes)` : ""}${s?.poltrona ? `\n💺 Poltrona ${s.poltrona}` : ""}\nLeve documento com foto${c.portalUrl ? ` e o QR code do seu portal: ${c.portalUrl}` : ""}.${Number(c.saldo) > 0 ? `\nSaldo em aberto: ${brl(c.saldo)}.` : ""}${ass}`;
    case "cobranca":
      return Number(c.emAtraso) > 0
        ? `${oi} Tudo bem? Passando para lembrar que há ${brl(c.emAtraso)} em atraso na sua passagem para ${e.titulo}. O saldo total é ${brl(c.saldo)}.${c.portalUrl ? ` Você pode pagar pelo portal: ${c.portalUrl}` : ""}${ass}`
        : `${oi} Tudo bem? Sua passagem para ${e.titulo} tem saldo de ${brl(c.saldo)}${c.proximo ? `, com a próxima parcela de ${brl(c.proximo.valor)} vencendo em ${br(c.proximo.vencimento)}` : ""}.${c.portalUrl ? ` Pague pelo portal: ${c.portalUrl}` : ""}${ass}`;
    case "pesquisa":
      return `${oi} Obrigado por viajar com a gente para ${e.titulo}! 💙 Conta pra gente como foi? Leva 1 minuto: ${c.portalUrl}${ass}`;
    default:
      return "";
  }
}

/** Mensagem para quem está na lista de espera quando abre uma vaga. */
export const mensagemVaga = ({ agencia, excursao, nome, paginaUrl }) =>
  `Olá, ${nome1(nome)}! Abriu vaga na excursão ${excursao.titulo}${excursao.data_ida ? ` (${br(excursao.data_ida)})` : ""}. Ainda tem interesse?${paginaUrl ? ` Reserve aqui: ${paginaUrl}` : " Me responda por aqui que eu garanto a sua vaga."}${agencia?.nome ? `\n${agencia.nome}` : ""}`;

/** Divulgação de uma nova excursão para clientes que aceitaram receber novidades. */
export const mensagemDivulgacao = ({ agencia, excursao, nome, paginaUrl }) =>
  `Olá, ${nome1(nome)}! Temos uma nova excursão: ${excursao.titulo}${excursao.data_ida ? `, saindo em ${br(excursao.data_ida)}` : ""}${excursao.preco_passageiro ? `, por ${brl(excursao.preco_passageiro)}` : ""}.${paginaUrl ? ` Veja o roteiro e reserve: ${paginaUrl}` : ""}${agencia?.nome ? `\n${agencia.nome}` : ""}\n(Se não quiser mais receber novidades, é só responder SAIR.)`;
