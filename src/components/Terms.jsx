import React from "react";
import { Sun, ArrowLeft, Printer } from "lucide-react";
import { LEGAL, TERMOS, TERMOS_ATUALIZACAO } from "../legal/termos";
import { PRIVACIDADE, PRIVACIDADE_ATUALIZACAO } from "../legal/privacidade";

const DOCS = {
  termos: { title: "Termos de Uso", date: TERMOS_ATUALIZACAO, sections: TERMOS, other: ["/privacidade", "Política de Privacidade"] },
  privacidade: { title: "Política de Privacidade", date: PRIVACIDADE_ATUALIZACAO, sections: PRIVACIDADE, other: ["/termos", "Termos de Uso"] },
};

// Substitui {campo} pelos dados de LEGAL; campo vazio aparece destacado para lembrar de preencher.
function fill(text) {
  return text.split(/(\{\w+\})/g).map((part, i) => {
    const m = part.match(/^\{(\w+)\}$/);
    if (!m) return part;
    const v = LEGAL[m[1]];
    return v ? <b key={i}>{v}</b> : <mark key={i} className="tm-missing">[preencher: {m[1]}]</mark>;
  });
}

// Páginas legais públicas: /termos e /privacidade
export default function Terms({ doc = "termos" }) {
  const d = DOCS[doc] || DOCS.termos;
  const back = () => { if (window.history.length > 1) window.history.back(); else window.location.href = "/"; };
  return (
    <div className="tm">
      <header className="lp-top"><div className="lp-wrap lp-row" style={{ height: 64 }}>
        <a href="/" className="lp-logo" style={{ textDecoration: "none" }}><span className="lp-mark"><Sun size={20} /></span><b>Férias Planejadas</b></a>
        <div className="lp-row" style={{ gap: 8 }}><button className="lp-ghost" onClick={() => window.print()}><Printer size={15} style={{ verticalAlign: -2 }} /> Imprimir</button><button className="lp-ghost" onClick={back}><ArrowLeft size={15} style={{ verticalAlign: -2 }} /> Voltar</button></div>
      </div></header>
      <main className="tm-body">
        <h1>{d.title}</h1>
        <p className="tm-date">Última atualização: {d.date}. Veja também: <a href={d.other[0]}>{d.other[1]}</a>.</p>
        {d.sections.map(([title, paras]) => (
          <section key={title}>
            <h2>{title}</h2>
            {paras.map((p, i) => { const k = p.match(/^([^.]{3,40})\. (.*)$/); return k && /^(4\.|2\.)/.test(title) && !/^(O |Estes |Esta |Ao |Para |Não |Os |Se )/.test(p) ? <p key={i}><b>{k[1]}.</b> {fill(k[2])}</p> : <p key={i}>{fill(p)}</p>; })}
          </section>
        ))}
      </main>
      <footer className="lp-foot"><div className="lp-wrap lp-row"><span>© {new Date().getFullYear()} Férias Planejadas</span><div className="lp-row" style={{ gap: 18 }}><a href={d.other[0]} className="lp-link" style={{ textDecoration: "none" }}>{d.other[1]}</a><a href="/" className="lp-link" style={{ textDecoration: "none" }}>Página inicial</a></div></div></footer>
    </div>
  );
}
