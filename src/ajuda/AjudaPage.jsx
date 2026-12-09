// Central de ajuda: guias passo a passo e perguntas frequentes, para viajantes e para organizadores.
// Abre no menu do app (com atalhos para cada tela) e também como página pública em /ajuda.
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, Plane, LayoutDashboard, Wallet, FileText, Scale, CalendarClock, MapPin, Receipt, Gift, Users, BarChart3, Settings,
  Building2, UserPlus, Bus, Target, Ticket, CreditCard, Globe, Armchair, ScanLine, Smartphone, ChevronDown, ArrowRight,
  Lightbulb, Crown, LifeBuoy, Mail, Sun, ArrowLeft, X, Rocket, CircleHelp,
} from "lucide-react";
import { TRILHAS, PRIMEIROS_PASSOS, GUIAS, buscarAjuda } from "./conteudo";
import { LEGAL } from "../legal/termos";

const ICONES = { Plane, LayoutDashboard, Wallet, FileText, Scale, CalendarClock, MapPin, Receipt, Gift, Users, BarChart3, Settings, Building2, UserPlus, Bus, Target, Ticket, CreditCard, Globe, Armchair, ScanLine, Smartphone, Sun };
const CHAVE_TOPICO = "fp-ajuda-topico";

/** Pede para a Central abrir num guia (usado pelo botão de ajuda do cabeçalho). */
export function abrirTopico(id) { try { if (id) sessionStorage.setItem(CHAVE_TOPICO, id); else sessionStorage.removeItem(CHAVE_TOPICO); } catch (e) { /* ignore */ } }

function Guia({ g, aberto, onToggle, go }) {
  const I = ICONES[g.icone] || CircleHelp;
  const ref = useRef(null);
  useEffect(() => { if (aberto && ref.current?.dataset.rolar === "1") { ref.current.scrollIntoView({ behavior: "smooth", block: "start" }); ref.current.dataset.rolar = "0"; } }, [aberto]);
  return (
    <article ref={ref} data-rolar="1" className={`aj-guia ${aberto ? "open" : ""}`} id={`guia-${g.id}`}>
      <button className="aj-guia-h" onClick={onToggle} aria-expanded={aberto}>
        <span className="aj-ic"><I size={19} /></span>
        <span className="aj-guia-t"><b>{g.titulo}</b><small>{g.resumo}</small></span>
        <ChevronDown size={18} className="aj-chev" />
      </button>
      {aberto && (
        <div className="aj-guia-b">
          <ol className="aj-passos">{g.passos.map((p, i) => <li key={i}><span>{i + 1}</span><p>{p}</p></li>)}</ol>
          {g.dicas?.length > 0 && <div className="aj-dicas"><Lightbulb size={16} /><ul>{g.dicas.map((d, i) => <li key={i}>{d}</li>)}</ul></div>}
          <div className="aj-guia-f">
            {g.plano ? <span className="aj-plano"><Crown size={13} />{g.plano}</span> : <span />}
            {go && <button className="btn sm pri" onClick={() => go(g.pagina)}>Abrir esta tela<ArrowRight size={14} /></button>}
          </div>
        </div>
      )}
    </article>
  );
}

export default function AjudaPage({ go, publico = false, trilhaInicial }) {
  const inicial = useMemo(() => { try { const id = sessionStorage.getItem(CHAVE_TOPICO); sessionStorage.removeItem(CHAVE_TOPICO); return GUIAS.find((g) => g.id === id) || null; } catch (e) { return null; } }, []);
  const [trilha, setTrilha] = useState(inicial?.trilha || trilhaInicial || (typeof location !== "undefined" && location.hash === "#organizador" ? "organizador" : "viajante"));
  const [q, setQ] = useState("");
  const [aberto, setAberto] = useState(inicial?.id || null);
  const [faqAberta, setFaqAberta] = useState(null);
  const r = buscarAjuda(q, q.trim() ? null : trilha);
  const buscando = Boolean(q.trim());
  const email = LEGAL.email;

  const corpo = (
    <div className="aj">
      <section className="aj-hero">
        <div className="aj-hero-ic"><LifeBuoy size={26} /></div>
        <h2 className="serif">Como podemos ajudar?</h2>
        <p>Guias passo a passo de cada tela e respostas para as dúvidas mais comuns.</p>
        <div className="aj-busca">
          <Search size={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Busque por cotação, parcela, poltrona, QR code…" aria-label="Buscar na ajuda" />
          {q && <button className="ib" onClick={() => setQ("")} aria-label="Limpar busca"><X size={16} /></button>}
        </div>
        {!buscando && <div className="aj-trilhas" role="tablist">
          {TRILHAS.map((t) => <button key={t.k} role="tab" aria-selected={trilha === t.k} className={trilha === t.k ? "on" : ""} onClick={() => { setTrilha(t.k); setAberto(null); setFaqAberta(null); }}>
            {t.k === "viajante" ? <Plane size={16} /> : <Bus size={16} />}<span><b>{t.titulo}</b><small>{t.desc}</small></span></button>)}
        </div>}
      </section>

      {!buscando && <section>
        <h3 className="aj-sec"><Rocket size={18} />Primeiros passos</h3>
        <ol className="aj-inicio">{PRIMEIROS_PASSOS[trilha].map(([t, d], i) => <li key={t}><span>{i + 1}</span><b>{t}</b><p>{d}</p></li>)}</ol>
      </section>}

      <section>
        <h3 className="aj-sec"><FileText size={18} />{buscando ? `Guias encontrados (${r.guias.length})` : "Guias passo a passo"}</h3>
        {!r.guias.length ? <p className="muted">Nenhum guia com esses termos. Tente outra palavra, como “parcela”, “convite” ou “embarque”.</p> : (
          <div className="aj-guias">{r.guias.map((g) => (
            <Guia key={g.id} g={g} go={go} aberto={aberto === g.id} onToggle={() => setAberto((a) => (a === g.id ? null : g.id))} />
          ))}</div>
        )}
      </section>

      <section>
        <h3 className="aj-sec"><CircleHelp size={18} />{buscando ? `Perguntas encontradas (${r.faq.length})` : "Perguntas frequentes"}</h3>
        {!r.faq.length ? <p className="muted">Nenhuma pergunta com esses termos.</p> : (
          <div className="aj-faq">{r.faq.map((f, i) => (
            <div key={f.p} className={`aj-faq-i ${faqAberta === i ? "open" : ""}`}>
              <button onClick={() => setFaqAberta((x) => (x === i ? null : i))} aria-expanded={faqAberta === i}><b>{f.p}</b><ChevronDown size={17} /></button>
              {faqAberta === i && <p>{f.r}</p>}
            </div>
          ))}</div>
        )}
      </section>

      <section className="aj-contato">
        <div><b>Ainda com dúvida?</b><p>{email ? "Escreva para o suporte contando a tela e o que você tentou fazer." : "Fale com quem indicou o app para você ou com o suporte pelo site."}</p></div>
        {email ? <a className="btn" href={`mailto:${email}?subject=Ajuda%20no%20F%C3%A9rias%20Planejadas`}><Mail size={15} />{email}</a> : null}
        <a className="btn ghost" href="/termos">Termos de Uso</a>
      </section>
    </div>
  );

  if (!publico) return corpo;
  return (
    <div className="tm aj-pub">
      <header className="lp-top"><div className="lp-wrap lp-row" style={{ height: 64 }}>
        <a href="/" className="lp-logo" style={{ textDecoration: "none" }}><span className="lp-mark"><Sun size={20} /></span><b>Férias Planejadas</b></a>
        <a className="lp-ghost" href="/" style={{ textDecoration: "none" }}><ArrowLeft size={15} style={{ verticalAlign: -2 }} /> Ir para o app</a>
      </div></header>
      <main className="aj-pub-body">{corpo}</main>
    </div>
  );
}
