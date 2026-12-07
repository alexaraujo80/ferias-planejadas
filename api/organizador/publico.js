// Páginas públicas do módulo Organizador numa só função (o plano gratuito da Vercel aceita 12 funções).
//   /pagar/<token>   → ?r=pagar&t=…      link de pagamento (GET)
//   /e/<ag>/<ex>     → ?r=excursao&ag&ex página da excursão (GET) e reserva / lista de espera (POST)
//   /v/<token>       → ?r=portal&t=…     portal do viajante (GET) e ações dele (POST)
import QRCode from "qrcode";
import { getAdmin, appOrigin, json } from "../_lib.js";
import { getPagar } from "./_pagar.js";
import { getExcursao, postExcursao } from "./_excursao.js";
import { paginaHtml } from "./_logica.js";
import { paginaPortal, validarDadosPortal, MENSAGENS_PORTAL } from "./_portal.js";
import { linkWhats } from "../../src/modulos/organizador/lib/mensagens.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const html = (corpo, status = 200) => new Response(corpo, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
const rota = (request) => new URL(request.url).searchParams.get("r");
const token = (request) => new URL(request.url).searchParams.get("t") || "";

async function getPortal(request) {
  const t = token(request);
  try {
    if (!UUID.test(t)) return html(paginaHtml({ titulo: "Link inválido", mensagem: "Confira o endereço com a agência." }), 404);
    const { data: d, error } = await getAdmin().rpc("portal_dados", { p_token: t });
    if (error) throw error;
    if (!d) return html(paginaHtml({ titulo: "Viagem não encontrada", mensagem: "Este link não existe mais. Peça um novo à agência." }), 404);
    const qrSvg = d.venda.codigo_embarque ? await QRCode.toString(`FP:${d.venda.codigo_embarque}`, { type: "svg", margin: 1, errorCorrectionLevel: "M" }) : "";
    const whats = linkWhats(d.agencia.telefone, `Olá! Sou ${d.viajante.nome_completo}, da excursão ${d.excursao.titulo}.`);
    return html(paginaPortal({ d, qrSvg, whats }));
  } catch (e) {
    console.error(e);
    return html(paginaHtml({ titulo: "Página indisponível agora", mensagem: "Tente de novo em alguns minutos." }), 500);
  }
}

async function postPortal(request) {
  const t = token(request);
  try {
    if (!UUID.test(t)) return json({ erro: MENSAGENS_PORTAL.INVALIDO }, 404);
    const b = await request.json().catch(() => null);
    const admin = getAdmin();
    const resp = (status) => (status === "OK" ? json({ ok: true }) : json({ erro: MENSAGENS_PORTAL[status] || MENSAGENS_PORTAL.INVALIDO }, 409));
    switch (b?.acao) {
      case "poltrona": {
        const n = Number(b.poltrona);
        if (!Number.isInteger(n) || n < 1 || n > 99) return json({ erro: MENSAGENS_PORTAL.INVALIDO }, 400);
        const { data, error } = await admin.rpc("portal_escolher_poltrona", { p_token: t, p_poltrona: n });
        if (error) throw error;
        return resp(data);
      }
      case "dados": {
        const v = validarDadosPortal(b);
        if (v.erro) return json({ erro: v.erro }, 400);
        const { data, error } = await admin.rpc("portal_atualizar_dados", { p_token: t, p_dados: v.dados });
        if (error) throw error;
        return resp(data);
      }
      case "pagar": {
        if (!UUID.test(String(b.parcela || ""))) return json({ erro: MENSAGENS_PORTAL.INVALIDO }, 400);
        const { data, error } = await admin.rpc("portal_link_parcela", { p_token: t, p_parcela: b.parcela });
        if (error) throw error;
        return data ? json({ ok: true, url: `${appOrigin(request)}/pagar/${data}` }) : json({ erro: MENSAGENS_PORTAL.SEM_LINK }, 409);
      }
      case "pesquisa": {
        const nota = Number(b.nota);
        if (!Number.isInteger(nota) || nota < 0 || nota > 10) return json({ erro: "Escolha uma nota de 0 a 10." }, 400);
        const { data, error } = await admin.rpc("portal_responder_pesquisa", { p_token: t, p_nota: nota, p_comentario: String(b.comentario || "").slice(0, 2000), p_novidades: Boolean(b.novidades) });
        if (error) throw error;
        return resp(data);
      }
      default:
        return json({ erro: MENSAGENS_PORTAL.INVALIDO }, 400);
    }
  } catch (e) {
    console.error(e);
    return json({ erro: "Não foi possível concluir agora. Tente de novo em alguns minutos." }, 500);
  }
}

export const GET = (request) => {
  switch (rota(request)) {
    case "pagar": return getPagar(request);
    case "excursao": return getExcursao(request);
    case "portal": return getPortal(request);
    default: return html(paginaHtml({ titulo: "Página não encontrada", mensagem: "Confira o endereço." }), 404);
  }
};

export const POST = (request) => {
  switch (rota(request)) {
    case "excursao": return postExcursao(request);
    case "portal": return postPortal(request);
    default: return json({ erro: "Rota inválida" }, 404);
  }
};
