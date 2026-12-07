// POST /api/organizador/stripe — conecta a conta Stripe da agência (só o titular).
//   { acao: "conectar", agencia_id }  → cria a conta conectada (se ainda não existe) e devolve o link do cadastro no Stripe
//   { acao: "status",   agencia_id }  → consulta a conta e atualiza Pix/cartão/pronto no banco
// A conta é da agência (painel completo do Stripe): ela recebe direto e paga as taxas do Stripe.
import { getStripe, getAdmin, requireUser, appOrigin, json, wrap, HttpError } from "../_lib.js";
import { statusConta } from "./_logica.js";

export const POST = wrap(async (request) => {
  const admin = getAdmin();
  const user = await requireUser(request, admin);
  const { acao, agencia_id } = await request.json().catch(() => ({}));
  if (!agencia_id || !["conectar", "status"].includes(acao)) throw new HttpError(400, "Pedido inválido.");

  const { data: membro } = await admin.from("agencia_membros").select("papel").eq("agencia_id", agencia_id).eq("user_id", user.id).maybeSingle();
  if (membro?.papel !== "dono") throw new HttpError(403, "Só o titular da agência conecta a conta Stripe.");
  const { data: ag, error } = await admin.from("agencias").select("id, nome, email, stripe_account_id").eq("id", agencia_id).single();
  if (error) throw error;
  const stripe = getStripe();

  if (acao === "status") {
    if (!ag.stripe_account_id) return json({ conectada: false });
    const acc = await stripe.accounts.retrieve(ag.stripe_account_id);
    const s = statusConta(acc);
    const { error: e2 } = await admin.rpc("atualizar_stripe_agencia", { p_conta: ag.stripe_account_id, p_pronto: s.pronto, p_pix: s.pix, p_cartao: s.cartao });
    if (e2) throw e2;
    return json({ conectada: true, ...s });
  }

  let conta = ag.stripe_account_id;
  if (!conta) {
    const acc = await stripe.accounts.create({
      country: "BR",
      email: ag.email || user.email,
      business_profile: { name: ag.nome, mcc: "4722" },   // 4722 = agências de viagem e operadoras de turismo
      controller: {
        stripe_dashboard: { type: "full" },                // a agência usa o próprio painel do Stripe
        fees: { payer: "account" },                        // taxas do Stripe cobradas da agência
        losses: { payments: "stripe" },
        requirement_collection: "stripe",
      },
      metadata: { agencia_id: ag.id, origem: "ferias_planejadas" },
    });
    conta = acc.id;
    // Só grava se ainda estiver vazio (evita duas contas em cliques simultâneos).
    const { data: upd, error: e3 } = await admin.from("agencias").update({ stripe_account_id: conta }).eq("id", ag.id).is("stripe_account_id", null).select("id");
    if (e3) throw e3;
    if (!upd?.length) {
      const { data: atual } = await admin.from("agencias").select("stripe_account_id").eq("id", ag.id).single();
      conta = atual.stripe_account_id;
    }
  }
  const base = appOrigin(request);
  const link = await stripe.accountLinks.create({
    account: conta, type: "account_onboarding",
    refresh_url: `${base}/?agencia_stripe=renovar`, return_url: `${base}/?agencia_stripe=retorno`,
  });
  return json({ url: link.url });
});
