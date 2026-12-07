// Configuração dos pagamentos online da agência (Stripe Connect). Só o titular vê.
import React, { useEffect, useState } from "react";
import { CreditCard, QrCode, ExternalLink, RefreshCw, CheckCircle2, AlertTriangle, Info, Link2, ShieldCheck } from "lucide-react";
import * as db from "./lib/dados";

export default function PagamentosOnline({ ag, toast, recarregarAg, verificarAoAbrir }) {
  const [busy, setBusy] = useState("");
  const [formas, setFormas] = useState(ag.pagamento_formas || ["pix", "cartao"]);
  useEffect(() => setFormas(ag.pagamento_formas || ["pix", "cartao"]), [ag.pagamento_formas]);

  const conectar = async () => {
    setBusy("conectar");
    try { const r = await db.stripeAgencia("conectar", ag.id); window.location.href = r.url; }
    catch (e) { toast(e.message || "Não foi possível abrir o Stripe.", "err"); setBusy(""); }
  };
  const verificar = async (silencioso) => {
    setBusy("status");
    try {
      const r = await db.stripeAgencia("status", ag.id); await recarregarAg();
      if (!silencioso) toast(r.pronto ? "Conta Stripe ativa" : "O cadastro no Stripe ainda tem pendências");
    } catch (e) { if (!silencioso) toast(e.message || "Não foi possível consultar o Stripe.", "err"); }
    setBusy("");
  };
  useEffect(() => { if (verificarAoAbrir && ag.stripe_conectada) verificar(false); }, [verificarAoAbrir]); // eslint-disable-line
  const alternar = async (f) => {
    const nova = formas.includes(f) ? formas.filter((x) => x !== f) : [...formas, f];
    setFormas(nova);
    try { await db.salvarAgencia(ag.id, { pagamento_formas: nova }); await recarregarAg(); }
    catch (e) { setFormas(formas); toast(db.msgErro(e), "err"); }
  };
  const Forma = ({ k, ativo, icon: I, nome, dica }) => (
    <label className={`forma ${ativo ? "" : "off"}`}>
      <input type="checkbox" checked={ativo && formas.includes(k)} disabled={!ativo} onChange={() => alternar(k)} />
      <I size={18} />
      <span><b>{nome}</b><small>{ativo ? "Ativo na sua conta Stripe" : dica}</small></span>
      {ativo ? <span className="badge b-green">Ativo</span> : <span className="badge">Inativo</span>}
    </label>
  );

  return (
    <div className="card full">
      <h3><Link2 size={17} color="#167D9A" />Pagamentos online <small>Pix e cartão pelo Stripe</small></h3>
      {!ag.stripe_conectada ? (
        <div className="grid g2" style={{ gap: 18, alignItems: "center" }}>
          <div>
            <p style={{ marginTop: 0 }}>Conecte a conta Stripe da agência para mandar <b>links de pagamento</b> aos viajantes. Quando o pagamento é confirmado, a parcela recebe baixa sozinha.</p>
            <ul className="feat" style={{ margin: 0 }}>
              <li><ShieldCheck size={15} /><span>O dinheiro cai direto na conta da agência. O Férias Planejadas não toca no valor e não cobra taxa sobre as vendas.</span></li>
              <li><Info size={15} /><span>As taxas do Stripe são descontadas na conta da agência, como em qualquer venda feita pelo Stripe.</span></li>
              <li><Info size={15} /><span>O cadastro é feito no próprio Stripe (CPF ou CNPJ, dados bancários e documento) e leva poucos minutos.</span></li>
            </ul>
          </div>
          <div style={{ textAlign: "center" }}>
            <button className="btn pri" disabled={!!busy} onClick={conectar}><Link2 size={16} />{busy ? "Abrindo o Stripe…" : "Conectar conta Stripe"}</button>
            <p className="muted" style={{ fontSize: 12.5, margin: "8px 0 0" }}>Você será levado ao site do Stripe e volta para cá no fim.</p>
          </div>
        </div>
      ) : !ag.stripe_pronto ? (
        <>
          <div className="alert orange"><AlertTriangle size={16} /><span>O cadastro no Stripe ainda não foi concluído ou está em análise. Enquanto isso, os links de pagamento ficam desativados.</span></div>
          <div className="row" style={{ marginTop: 14 }}>
            <button className="btn pri" disabled={!!busy} onClick={conectar}><ExternalLink size={15} />{busy === "conectar" ? "Abrindo…" : "Continuar cadastro no Stripe"}</button>
            <button className="btn" disabled={!!busy} onClick={() => verificar(false)}><RefreshCw size={15} />{busy === "status" ? "Verificando…" : "Verificar de novo"}</button>
          </div>
        </>
      ) : (
        <>
          <div className="alert green" style={{ marginBottom: 14 }}><CheckCircle2 size={16} /><span>Conta Stripe ativa. Os links de pagamento já podem ser enviados aos viajantes.</span></div>
          <div className="grid g2" style={{ gap: 10 }}>
            <Forma k="pix" ativo={ag.stripe_pix} icon={QrCode} nome="Pix" dica="Ative em Configurações > Formas de pagamento no seu painel do Stripe" />
            <Forma k="cartao" ativo={ag.stripe_cartao} icon={CreditCard} nome="Cartão de crédito" dica="Conclua o cadastro no Stripe para ativar" />
          </div>
          {!ag.stripe_pix && <p className="note" style={{ marginTop: 10 }}><Info size={14} />Para receber por Pix, entre no painel do Stripe da agência, vá em Configurações &gt; Formas de pagamento e ative o Pix. Depois clique em “Atualizar situação”.</p>}
          <p className="note" style={{ marginTop: 6 }}><Info size={14} />O Stripe não oferece parcelamento no cartão no Brasil: cada parcela do carnê ganha o seu próprio link.</p>
          <div className="row" style={{ marginTop: 12 }}>
            <a className="btn" href="https://dashboard.stripe.com" target="_blank" rel="noreferrer"><ExternalLink size={15} />Abrir painel do Stripe</a>
            <button className="btn" disabled={!!busy} onClick={() => verificar(false)}><RefreshCw size={15} />{busy === "status" ? "Verificando…" : "Atualizar situação"}</button>
          </div>
        </>
      )}
    </div>
  );
}
