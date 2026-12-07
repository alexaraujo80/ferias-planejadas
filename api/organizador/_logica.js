// Regras do Stripe Connect do módulo Organizador, separadas das rotas para serem testadas sem rede.
// (Arquivos com "_" não viram rotas na Vercel.)

/** Situação da conta conectada da agência. */
export function statusConta(acc) {
  const cap = acc?.capabilities || {};
  return {
    pronto: Boolean(acc?.charges_enabled && acc?.details_submitted),
    pix: cap.pix_payments === "active",
    cartao: cap.card_payments === "active" || Boolean(acc?.charges_enabled && cap.card_payments === undefined),
    pendencias: (acc?.requirements?.currently_due || []).length,
  };
}

/** Formas de pagamento do checkout: as que a agência escolheu E que a conta Stripe tem ativas. */
export function formasCheckout(agencia) {
  const f = agencia.pagamento_formas || ["pix", "cartao"];
  const out = [];
  if (agencia.stripe_pix && f.includes("pix")) out.push("pix");
  if (agencia.stripe_cartao && f.includes("cartao")) out.push("card");
  return out;
}

/**
 * Decide o que a página /pagar/<token> faz: erro amigável ou checkout com o valor ainda devido.
 * Retorna { erro } ou { valorCentavos, params } (params do checkout.sessions.create).
 */
export function montarCheckout({ link, venda, agencia, excursao, viajante, base }) {
  if (!link) return { erro: "Link de pagamento não encontrado. Confira o endereço com quem enviou." };
  if (link.status === "pago") return { erro: "Este link já foi pago. Obrigado!", ok: true };
  if (link.status === "cancelado") return { erro: "Este link foi cancelado pela agência. Peça um novo link." };
  if (!venda || ["cancelado", "reembolsado"].includes(venda.status)) return { erro: "Esta reserva foi cancelada. Fale com a agência." };
  if (!agencia?.stripe_account_id || !agencia.stripe_pronto) return { erro: "A agência ainda não ativou os pagamentos online. Fale com ela." };
  const formas = formasCheckout(agencia);
  if (!formas.length) return { erro: "A agência não tem Pix nem cartão ativos no momento. Fale com ela." };
  const saldo = Math.round((Number(venda.valor_final) - Number(venda.valor_pago)) * 100);
  const valor = Math.min(Math.round(Number(link.valor) * 100), saldo);
  if (valor < 50) return { erro: "Não há valor em aberto nesta reserva. Obrigado!", ok: true };
  const nome = String(viajante?.nome_completo || "").trim();
  const params = {
    mode: "payment",
    locale: "pt-BR",
    payment_method_types: formas,
    line_items: [{
      quantity: 1,
      price_data: {
        currency: "brl",
        unit_amount: valor,
        product_data: { name: `${excursao?.titulo || "Excursão"}${nome ? ` — ${nome}` : ""}`.slice(0, 250), description: String(link.descricao || "").slice(0, 500) || undefined },
      },
    }],
    metadata: { link_id: link.id, venda_id: link.venda_id, agencia_id: link.agencia_id, origem: "ferias_planejadas" },
    payment_intent_data: { description: String(link.descricao || "").slice(0, 500), metadata: { link_id: link.id, venda_id: link.venda_id, agencia_id: link.agencia_id } },
    success_url: `${base}/pagar/${link.token}?ok=1`,
    cancel_url: `${base}/pagar/${link.token}?voltou=1`,
  };
  if (viajante?.email) params.customer_email = viajante.email;
  if (formas.includes("pix")) params.payment_method_options = { pix: { expires_after_seconds: 1800 } };
  return { valorCentavos: valor, params };
}

const formaDoPagamento = (pi) => {
  const ch = typeof pi?.latest_charge === "object" ? pi.latest_charge : null;
  const t = ch?.payment_method_details?.type || (pi?.payment_method_types || [])[0];
  return t === "pix" ? "pix" : "cartao";
};

/**
 * Trata um evento do webhook Connect. deps = { rpc(nome, args), stripe }.
 * Retorna uma descrição curta do que foi feito (para log e testes).
 */
export async function processarEvento(event, { rpc, stripe }) {
  const conta = event.account;
  const obj = event.data?.object || {};
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const linkId = obj.metadata?.link_id;
      if (!linkId || obj.metadata?.origem !== "ferias_planejadas") return "ignorado: não é link do organizador";
      if (obj.payment_status !== "paid") return "aguardando confirmação do pagamento";
      const piId = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
      const pi = await stripe.paymentIntents.retrieve(piId, { expand: ["latest_charge"] }, { stripeAccount: conta });
      const r = await rpc("registrar_pagamento_stripe", {
        p_conta: conta, p_link: linkId, p_valor: (obj.amount_total ?? pi.amount_received) / 100,
        p_forma: formaDoPagamento(pi), p_ref: piId, p_pago_em: new Date((event.created || Date.now() / 1000) * 1000).toISOString(),
      });
      return `pagamento: ${r}`;
    }
    case "refund.created":
    case "refund.updated": {
      if (obj.status !== "succeeded") return `reembolso ${obj.status}: aguardando`;
      const piId = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
      if (!piId) return "ignorado: reembolso sem pagamento";
      const r = await rpc("registrar_reembolso_stripe", {
        p_conta: conta, p_payment_intent: piId, p_ref: obj.id, p_valor: obj.amount / 100,
        p_em: new Date((obj.created || event.created || Date.now() / 1000) * 1000).toISOString(),
      });
      return `reembolso: ${r}`;
    }
    case "account.updated": {
      const s = statusConta(obj);
      await rpc("atualizar_stripe_agencia", { p_conta: obj.id || conta, p_pronto: s.pronto, p_pix: s.pix, p_cartao: s.cartao });
      return `conta: pronto=${s.pronto} pix=${s.pix} cartao=${s.cartao}`;
    }
    default:
      return `ignorado: ${event.type}`;
  }
}

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/** Página simples (sem o app) para quem abre o link de pagamento. */
export function paginaHtml({ titulo, mensagem, agencia, ok = false }) {
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>${esc(titulo)}</title>
<style>body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#F4F8F9;color:#103140;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:20px}
.c{background:#fff;border:1px solid #E3EBEE;border-radius:18px;max-width:420px;width:100%;padding:32px 28px;text-align:center;box-shadow:0 20px 40px -30px rgba(16,49,64,.4)}
.i{width:56px;height:56px;border-radius:50%;margin:0 auto 16px;display:flex;align-items:center;justify-content:center;font-size:28px;background:${ok ? "#E5F5EC" : "#FDF4E4"};color:${ok ? "#21865B" : "#B7791F"}}
h1{font-size:20px;margin:0 0 8px}p{margin:0;color:#4A6A76;line-height:1.5}.a{margin-top:22px;font-size:13px;color:#7B949D}</style></head>
<body><div class="c"><div class="i">${ok ? "✓" : "!"}</div><h1>${esc(titulo)}</h1><p>${esc(mensagem)}</p>${agencia ? `<div class="a">${esc(agencia)}</div>` : ""}</div></body></html>`;
}
