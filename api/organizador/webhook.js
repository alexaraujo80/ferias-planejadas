// POST /api/organizador/webhook — eventos das contas conectadas das agências (Stripe Connect).
// No Stripe: Desenvolvedores > Webhooks > Adicionar destino > "Contas conectadas", com os eventos
// checkout.session.completed, checkout.session.async_payment_succeeded, refund.created, refund.updated, account.updated.
// O segredo desse destino vai em STRIPE_CONNECT_WEBHOOK_SECRET (é diferente do webhook das assinaturas).
import { getStripe, getAdmin, json, wrap, HttpError } from "../_lib.js";
import { processarEvento } from "./_logica.js";

export const POST = wrap(async (request) => {
  const secret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;
  if (!secret) throw new HttpError(500, "STRIPE_CONNECT_WEBHOOK_SECRET ausente na Vercel.");
  const stripe = getStripe();
  const raw = await request.text();
  let event;
  try { event = await stripe.webhooks.constructEventAsync(raw, request.headers.get("stripe-signature"), secret); }
  catch (e) { throw new HttpError(400, "Assinatura do webhook inválida."); }
  const admin = getAdmin();
  const rpc = async (nome, args) => { const { data, error } = await admin.rpc(nome, args); if (error) throw error; return data; };
  const r = await processarEvento(event, { rpc, stripe });
  console.log(`[organizador] ${event.type} ${event.account || ""}: ${r}`);
  return json({ received: true, resultado: r });
});
