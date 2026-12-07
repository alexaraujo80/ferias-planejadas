// /e/<agência>/<excursão> (servido por publico.js) — página pública da excursão.
//   GET  → página com fotos, roteiro, embarques, preço, vagas e formulário de reserva
//   POST → cria a reserva (viajante + venda) e devolve o link do pagamento do sinal, se houver;
//          com acao "espera", coloca o interessado na lista de espera (excursão lotada)
import { getAdmin, appOrigin, json } from "../_lib.js";
import { paginaExcursao, validarReserva, validarEspera, MENSAGENS_RESERVA, MENSAGENS_ESPERA } from "./_pagina.js";
import { paginaHtml } from "./_logica.js";

const SLUG = /^[a-z0-9-]{1,80}$/;
const html = (corpo, status = 200, cache = "public, max-age=60, s-maxage=60") =>
  new Response(corpo, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": cache } });
const nomes = (request) => { const u = new URL(request.url); return { ag: u.searchParams.get("ag") || "", ex: u.searchParams.get("ex") || "" }; };

async function carregar(admin, ag, ex) {
  const { data: agencia } = await admin.from("agencias").select("id, nome, slug, telefone, stripe_pronto, stripe_pix, stripe_cartao, pagamento_formas, regras_decisao").eq("slug", ag).maybeSingle();
  if (!agencia) return null;
  const { data: excursao } = await admin.from("excursoes").select("*").eq("agencia_id", agencia.id).eq("slug", ex).eq("publicada", true).maybeSingle();
  if (!excursao) return null;
  return { agencia, excursao };
}

export const getExcursao = async (request) => {
  const { ag, ex } = nomes(request);
  try {
    if (!SLUG.test(ag) || !SLUG.test(ex)) return html(paginaHtml({ titulo: "Excursão não encontrada", mensagem: "Confira o endereço com quem enviou." }), 404);
    const admin = getAdmin();
    const base = await carregar(admin, ag, ex);
    if (!base) return html(paginaHtml({ titulo: "Excursão não encontrada", mensagem: "Ela pode ter saído do ar. Fale com a agência." }), 404);
    const { agencia, excursao: e } = base;
    await admin.rpc("fp_expirar_reservas", { p_excursao: e.id });
    const [{ data: fotos }, { data: embarques }, { count }, { data: lim }] = await Promise.all([
      admin.from("excursao_fotos").select("caminho, ordem").eq("excursao_id", e.id).order("ordem").order("created_at"),
      admin.from("excursao_embarques").select("id, local, endereco, horario, ordem").eq("excursao_id", e.id).order("ordem").order("horario"),
      admin.from("vendas").select("id", { count: "exact", head: true }).eq("excursao_id", e.id).not("status", "in", "(cancelado,reembolsado)"),
      admin.rpc("fp_limites_agencia", { p_agencia: agencia.id }),
    ]);
    const supa = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.VITE_SUPABASE_URL || "").replace(/\/$/, "");
    const formas = [agencia.stripe_pix && (agencia.pagamento_formas || []).includes("pix") && "Pix", agencia.stripe_cartao && (agencia.pagamento_formas || []).includes("cartao") && "cartão"].filter(Boolean);
    const quitacao = Number(agencia.regras_decisao?.quitacao_dias_antes) || 15;
    const prazo = e.data_ida ? new Date(new Date(`${e.data_ida}T12:00:00Z`).getTime() - quitacao * 86400000).toISOString().slice(0, 10) : null;
    const origem = appOrigin(request);
    return html(paginaExcursao({
      agencia, excursao: e, fotos: fotos || [], embarques: embarques || [],
      restantes: Math.max(0, (e.capacidade_max || 0) - (count || 0)),
      fotoUrl: (c) => `${supa}/storage/v1/object/public/excursao-fotos/${c.split("/").map(encodeURIComponent).join("/")}`,
      reservasAbertas: ["vendas_abertas", "confirmada"].includes(e.status) && Boolean(lim?.pode_vender),
      listaEspera: ["vendas_abertas", "confirmada"].includes(e.status),
      pagamentoOnline: Boolean(agencia.stripe_pronto && formas.length), formas, prazoQuitacao: prazo,
      url: `${origem}/e/${agencia.slug}/${e.slug}`,
    }));
  } catch (err) {
    console.error(err);
    return html(paginaHtml({ titulo: "Página indisponível agora", mensagem: "Tente de novo em alguns minutos." }), 500, "no-store");
  }
};

export const postExcursao = async (request) => {
  const { ag, ex } = nomes(request);
  try {
    if (!SLUG.test(ag) || !SLUG.test(ex)) return json({ erro: MENSAGENS_RESERVA.NAO_ENCONTRADA }, 404);
    const body = await request.json().catch(() => null);
    if (body?.acao === "espera") {
      const w = validarEspera(body);
      if (w.erro) return json({ erro: w.erro }, 400);
      const { data, error } = await getAdmin().rpc("entrar_lista_espera", { p_agencia_slug: ag, p_excursao_slug: ex, ...w.dados });
      if (error) throw error;
      return data === "NAO_ENCONTRADA" ? json({ erro: MENSAGENS_RESERVA.NAO_ENCONTRADA }, 404) : json({ ok: true, mensagem: MENSAGENS_ESPERA[data] || MENSAGENS_ESPERA.OK });
    }
    const v = validarReserva(body);
    if (v.erro) return json({ erro: v.erro }, 400);
    const { data, error } = await getAdmin().rpc("reservar_publico", { p_agencia_slug: ag, p_excursao_slug: ex, p_dados: v.dados });
    if (error) throw error;
    if (data?.status !== "OK") return json({ erro: MENSAGENS_RESERVA[data?.status] || "Não foi possível reservar agora." }, 409);
    if (data.token) return json({ ok: true, url: `${appOrigin(request)}/pagar/${data.token}` });
    return json({ ok: true, mensagem: "Reserva recebida! A agência vai entrar em contato pelo WhatsApp para combinar o pagamento e confirmar a sua vaga." });
  } catch (err) {
    console.error(err);
    return json({ erro: "Não foi possível reservar agora. Tente de novo em alguns minutos." }, 500);
  }
};
