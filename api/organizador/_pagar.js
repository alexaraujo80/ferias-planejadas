// GET /pagar/<token> (servido por publico.js) — página pública do link de pagamento.
// A cada abertura, cria um checkout novo no Stripe da agência com o valor ainda devido.
import { getStripe, getAdmin, appOrigin } from "../_lib.js";
import { montarCheckout, paginaHtml } from "./_logica.js";

const html = (corpo, status = 200) => new Response(corpo, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getPagar = async (request) => {
  const url = new URL(request.url);
  const token = url.searchParams.get("t") || url.pathname.split("/").pop();
  try {
    if (!UUID.test(token || "")) return html(paginaHtml({ titulo: "Link inválido", mensagem: "Confira o endereço com quem enviou." }), 404);
    const admin = getAdmin();
    const { data: link } = await admin.from("links_pagamento").select("*").eq("token", token).maybeSingle();
    if (!link) return html(paginaHtml({ titulo: "Link não encontrado", mensagem: "Confira o endereço com quem enviou." }), 404);
    const [{ data: venda }, { data: agencia }] = await Promise.all([
      admin.from("vendas").select("id, status, valor_final, valor_pago, excursao_id, viajante_id").eq("id", link.venda_id).single(),
      admin.from("agencias").select("id, nome, stripe_account_id, stripe_pronto, stripe_pix, stripe_cartao, pagamento_formas").eq("id", link.agencia_id).single(),
    ]);
    if (url.searchParams.has("ok")) {
      return html(paginaHtml({ ok: true, titulo: "Pagamento enviado!", mensagem: "Assim que o Stripe confirmar (no Pix costuma ser na hora), a agência recebe a baixa automaticamente. Você pode fechar esta página.", agencia: agencia?.nome }));
    }
    const [{ data: excursao }, { data: viajante }] = await Promise.all([
      admin.from("excursoes").select("titulo").eq("id", venda.excursao_id).single(),
      admin.from("viajantes").select("nome_completo, email").eq("id", venda.viajante_id).single(),
    ]);
    const r = montarCheckout({ link, venda, agencia, excursao, viajante, base: appOrigin(request) });
    if (r.erro) return html(paginaHtml({ ok: r.ok, titulo: r.ok ? "Tudo certo" : "Não foi possível abrir o pagamento", mensagem: r.erro, agencia: agencia?.nome }));
    const session = await getStripe().checkout.sessions.create(r.params, { stripeAccount: agencia.stripe_account_id });
    await admin.from("links_pagamento").update({ ultimo_checkout: session.id }).eq("id", link.id);
    return Response.redirect(session.url, 303);
  } catch (e) {
    console.error(e);
    return html(paginaHtml({ titulo: "Pagamento indisponível agora", mensagem: "Tente de novo em alguns minutos. Se continuar, fale com a agência." }), 500);
  }
};

