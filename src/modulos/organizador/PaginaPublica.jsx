// Aba "Página pública" da excursão (só o titular): publicar, link para divulgar,
// texto de apresentação, fotos e regras da reserva online (sinal e prazo).
import React, { useEffect, useRef, useState } from "react";
import { Globe, Copy, MessageCircle, ExternalLink, ImagePlus, Trash2, ArrowLeft, ArrowRight, Info, AlertTriangle, CheckCircle2, EyeOff } from "lucide-react";
import { Fld, Inp, Ta, Money, Toggle } from "../../components/ui";
import { brl } from "../../lib/format";
import * as db from "./lib/dados";

export default function PaginaPublica({ exc, ag, toast, recarregar }) {
  const [fotos, setFotos] = useState(null);
  const [f, setF] = useState({ descricao_publica: exc.descricao_publica || "", sinal_publico: exc.sinal_publico ?? (exc.preco_passageiro ? Math.round(exc.preco_passageiro * 0.3) : ""), reserva_horas: exc.reserva_horas || 48 });
  const [busy, setBusy] = useState("");
  const input = useRef(null);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const carregarFotos = async () => { try { setFotos(await db.listarFotos(exc.id)); } catch (e) { setFotos([]); } };
  useEffect(() => { carregarFotos(); }, [exc.id]); // eslint-disable-line

  const url = exc.slug ? db.urlPublica(ag.slug, exc.slug) : null;
  const vendasAbertas = ["vendas_abertas", "confirmada"].includes(exc.status);
  const online = ag.stripe_pronto && ((ag.stripe_pix && (ag.pagamento_formas || []).includes("pix")) || (ag.stripe_cartao && (ag.pagamento_formas || []).includes("cartao")));
  const alterado = f.descricao_publica !== (exc.descricao_publica || "") || String(f.sinal_publico) !== String(exc.sinal_publico ?? "") || Number(f.reserva_horas) !== Number(exc.reserva_horas || 48);

  const salvar = async () => {
    setBusy("salvar");
    try { await db.salvar("excursoes", { id: exc.id, descricao_publica: f.descricao_publica, sinal_publico: f.sinal_publico === "" ? null : f.sinal_publico, reserva_horas: Math.min(720, Math.max(1, Number(f.reserva_horas) || 48)) }); await recarregar(); toast("Página atualizada"); }
    catch (e) { toast(db.msgErro(e), "err"); }
    setBusy("");
  };
  const publicar = async (v) => {
    setBusy("pub");
    try { if (alterado) await salvar(); await db.publicarExcursao(exc.id, v); await recarregar(); toast(v ? "Página publicada" : "Página fora do ar"); }
    catch (e) { toast(db.msgErro(e), "err"); }
    setBusy("");
  };
  const enviar = async (arquivos) => {
    const lista = [...arquivos].slice(0, 10 - (fotos?.length || 0));
    if (!lista.length) { toast("Limite de 10 fotos por excursão.", "err"); return; }
    setBusy("fotos");
    let n = fotos?.length || 0;
    for (const a of lista) { try { await db.enviarFoto(exc, a, n++); } catch (e) { toast(db.msgErro(e), "err"); } }
    await carregarFotos(); setBusy("");
  };
  const mover = async (i, d) => { const l = [...fotos]; const [x] = l.splice(i, 1); l.splice(i + d, 0, x); setFotos(l); try { await db.ordenarFotos(l); } catch (e) { toast(db.msgErro(e), "err"); } };
  const copiar = async () => { try { await navigator.clipboard.writeText(url); toast("Link copiado"); } catch (e) { toast(url); } };
  const msgZap = url ? `🚌 ${exc.titulo}${exc.data_ida ? ` — saída em ${exc.data_ida.split("-").reverse().join("/")}` : ""}\n${brl(exc.preco_passageiro)} por pessoa. Veja o roteiro e garanta sua vaga:\n${url}` : "";

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div style={{ minWidth: 0 }}>
            <h3 style={{ margin: 0 }}><Globe size={17} color="#167D9A" />Página pública {exc.publicada ? <span className="badge b-green" style={{ marginLeft: 8 }}>No ar</span> : <span className="badge" style={{ marginLeft: 8 }}>Fora do ar</span>}</h3>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>Um link para divulgar no WhatsApp e nas redes, com fotos, roteiro, vagas e reserva com pagamento do sinal.</p>
          </div>
          {exc.publicada
            ? <button className="btn" disabled={!!busy} onClick={() => publicar(false)}><EyeOff size={15} />Tirar do ar</button>
            : <button className="btn pri" disabled={!!busy} onClick={() => publicar(true)}><Globe size={15} />{busy === "pub" ? "Publicando…" : "Publicar página"}</button>}
        </div>
        {exc.publicada && url && <>
          <div className="linkbox" style={{ marginTop: 14 }}><input className="inp" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Endereço da página" /><button className="btn sm" onClick={copiar}><Copy size={14} />Copiar</button></div>
          <div className="row" style={{ marginTop: 10 }}>
            <a className="btn sm" href={url} target="_blank" rel="noreferrer"><ExternalLink size={14} />Abrir página</a>
            <a className="btn sm" href={`https://wa.me/?text=${encodeURIComponent(msgZap)}`} target="_blank" rel="noreferrer"><MessageCircle size={14} />Divulgar no WhatsApp</a>
          </div>
        </>}
        <div className="grid" style={{ gap: 8, marginTop: 14 }}>
          {!vendasAbertas && <div className="alert orange"><AlertTriangle size={16} /><span>A excursão está em “{exc.status === "planejamento" ? "Planejamento" : exc.status}”. A página aparece, mas o botão de reserva só funciona com o status “Vendas abertas” ou “Confirmada”.</span></div>}
          {!ag.limites?.pode_vender && <div className="alert orange"><AlertTriangle size={16} /><span>O plano Gratuito não recebe reservas. Assine o Organizador ou o Agência.</span></div>}
          {vendasAbertas && !online && <div className="alert blue"><Info size={16} /><span>Sem pagamento online ativo: as reservas chegam como “Reservado” e você combina o pagamento com o viajante. Para cobrar o sinal na hora, conecte o Stripe em Agência &gt; Pagamentos online.</span></div>}
          {vendasAbertas && online && exc.publicada && <div className="alert green"><CheckCircle2 size={16} /><span>Reservas abertas com pagamento do sinal online. A venda aparece em Passageiros e vendas, com baixa automática.</span></div>}
        </div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card">
          <h3>Apresentação e reserva</h3>
          <div className="form">
            <Fld label="Texto de apresentação" hint="O que está incluso, diferenciais, para quem é" full><Ta value={f.descricao_publica} onChange={set("descricao_publica")} placeholder="Ex.: Quatro dias na Serra Gaúcha com hotel e café da manhã, ônibus executivo e guia…" /></Fld>
            <Fld label="Sinal para reservar" hint={online ? "Cobrado por Pix/cartão logo após o cadastro" : "Vale quando o pagamento online estiver ativo"}><Money value={f.sinal_publico} onChange={set("sinal_publico")} /></Fld>
            <Fld label="Prazo para pagar o sinal" hint="Sem pagamento, a vaga é liberada"><Inp type="number" min="1" max="720" value={f.reserva_horas} onChange={set("reserva_horas")} /></Fld>
          </div>
          <p className="note" style={{ marginTop: 10 }}><Info size={14} />O roteiro, os embarques, o preço e as datas vêm do cadastro da excursão. O restante do valor vence {ag.regras_decisao?.quitacao_dias_antes || 15} dias antes da viagem (regra da agência). Com sinal igual a zero, a reserva fica sem prazo e você combina o pagamento.</p>
          <button className="btn pri" disabled={!alterado || !!busy} onClick={salvar} style={{ marginTop: 6 }}>{busy === "salvar" ? "Salvando…" : "Salvar"}</button>
        </div>
        <div className="card">
          <h3>Fotos <small>{fotos?.length || 0} de 10 · a primeira é a capa</small></h3>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { enviar(e.target.files); e.target.value = ""; }} />
          <div className="fotos">
            {(fotos || []).map((ft, i) => (
              <div key={ft.id} className={`foto ${i === 0 ? "capa" : ""}`}>
                <img src={db.fotoUrl(ft.caminho)} alt="" loading="lazy" />
                {i === 0 && <span className="badge">Capa</span>}
                <div className="foto-acoes">
                  {i > 0 && <button className="ib" aria-label="Mover para a esquerda" onClick={() => mover(i, -1)}><ArrowLeft size={14} /></button>}
                  {i < fotos.length - 1 && <button className="ib" aria-label="Mover para a direita" onClick={() => mover(i, 1)}><ArrowRight size={14} /></button>}
                  <button className="ib dng" aria-label="Excluir foto" onClick={async () => { try { await db.excluirFoto(ft); await carregarFotos(); } catch (e) { toast(db.msgErro(e), "err"); } }}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
            {(fotos?.length || 0) < 10 && <button className="foto add" disabled={busy === "fotos"} onClick={() => input.current?.click()}><ImagePlus size={22} /><span>{busy === "fotos" ? "Enviando…" : "Adicionar fotos"}</span></button>}
          </div>
          <p className="note" style={{ marginBottom: 0 }}><Info size={14} />As fotos são reduzidas no próprio aparelho antes do envio, para a página abrir rápido no celular. Use fotos próprias ou com autorização.</p>
        </div>
      </div>
    </div>
  );
}
