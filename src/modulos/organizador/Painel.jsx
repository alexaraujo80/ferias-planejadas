// Painel da agência (titular): ocupação das excursões, destinos que mais dão lucro,
// clientes que voltam e a satisfação dos viajantes (NPS e comentários).
import React, { useEffect, useMemo, useState } from "react";
import { BarChart3, Users, Target, Repeat, Smile, MapPin, MessageCircle, Info, ArrowRight, Star } from "lucide-react";
import { Empty } from "../../components/ui";
import { brl, fdate, todayISO } from "../../lib/format";
import * as db from "./lib/dados";
import { rankingDestinos, clientesRecorrentes, nps, resumoAgencia } from "./lib/painel";
import { linkWhats } from "./lib/mensagens";
import { linhasFinanceiras } from "./Financeiro";
import { StatusBadge } from "./Excursao";

const PERIODOS = [["12m", "Últimos 12 meses"], ["ano", "Este ano"], ["tudo", "Tudo"]];
const cor = (v) => (v < 0 ? "var(--red)" : v > 0 ? "var(--green)" : undefined);
const pctTxt = (v) => (v == null ? "—" : `${Math.round(v)}%`);

export default function Painel({ ag, dono, toast, abrirExcursao }) {
  const [d, setD] = useState(null);
  const [periodo, setPeriodo] = useState("12m");
  const hoje = todayISO();
  useEffect(() => {
    (async () => {
      try { const [f, p] = await Promise.all([db.carregarFinanceiro(ag.id, dono), db.pesquisasAgencia(ag.id).catch(() => [])]); setD({ ...f, pesquisas: p }); }
      catch (e) { toast(db.msgErro(e), "err"); setD({ excursoes: [], vendas: [], parcelas: [], pagamentos: [], viajantes: [], pesquisas: [] }); }
    })();
  }, [ag.id, dono]); // eslint-disable-line

  const calc = useMemo(() => {
    if (!d) return null;
    const desde = periodo === "12m" ? new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 10) : periodo === "ano" ? `${hoje.slice(0, 4)}-01-01` : "0000";
    const exs = d.excursoes.filter((e) => String(e.data_ida || e.created_at || "9999").slice(0, 10) >= desde);
    const ids = new Set(exs.map((e) => e.id));
    const vendas = d.vendas.filter((v) => ids.has(v.excursao_id));
    const linhas = linhasFinanceiras(d, exs, vendas, d.parcelas, true, hoje);
    const pesq = d.pesquisas.filter((p) => ids.has(p.excursao_id));
    const E = Object.fromEntries(d.excursoes.map((e) => [e.id, e]));
    const V = Object.fromEntries(d.viajantes.map((v) => [v.id, v]));
    const VS = Object.fromEntries(d.vendas.map((v) => [v.id, v]));
    return {
      linhas, resumo: resumoAgencia(linhas, vendas), ranking: rankingDestinos(linhas),
      recorrentes: clientesRecorrentes(vendas, d.viajantes, 10), nps: nps(pesq.map((p) => p.nota)),
      comentarios: pesq.filter((p) => p.comentario).slice(0, 8).map((p) => ({ ...p, e: E[p.excursao_id], v: V[VS[p.venda_id]?.viajante_id] })),
      ocupacao: linhas.filter((l) => l.e.status !== "cancelada" && l.e.capacidade_max).sort((a, b) => String(b.e.data_ida || "").localeCompare(String(a.e.data_ida || ""))).slice(0, 10),
      npsPorExc: Object.fromEntries(Object.entries(pesq.reduce((m, p) => ((m[p.excursao_id] ||= []).push(p.nota), m), {})).map(([k, v]) => [k, nps(v)])),
    };
  }, [d, periodo, hoje]);

  if (!calc) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando painel…</p></div>;
  const { resumo: r, ranking, recorrentes, comentarios, ocupacao } = calc;
  const maxLucro = Math.max(1, ...ranking.map((x) => Math.abs(x.lucro)));
  if (!r.excursoes) return <div className="card"><Empty icon={BarChart3} title="Ainda sem dados" text="O painel mostra ocupação, destinos que mais dão lucro, clientes que voltam e a satisfação dos viajantes, assim que houver excursões no período." /></div>;

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="row between toolbar">
        <div><h2 className="serif" style={{ margin: 0, fontSize: 22 }}>Painel da agência</h2><p className="muted" style={{ margin: "2px 0 0", fontSize: 13 }}>Excursões com ida no período, sem as canceladas.</p></div>
        <div className="tabs">{PERIODOS.map(([k, l]) => <button key={k} className={periodo === k ? "on" : ""} onClick={() => setPeriodo(k)}>{l}</button>)}</div>
      </div>

      <div className="strip kpis">
        <div><div className="kl"><Target size={14} />Ocupação média</div><div className="kv">{pctTxt(r.ocupacao)}</div><div className="kh">{r.passageiros} passageiros em {r.excursoes} excursões</div></div>
        <div><div className="kl"><BarChart3 size={14} />Lucro projetado</div><div className="kv" style={{ color: cor(r.lucro) }}>{brl(r.lucro)}</div><div className="kh">sobre {brl(r.vendido)} vendidos</div></div>
        <div><div className="kl"><Repeat size={14} />Clientes que voltaram</div><div className="kv">{pctTxt(r.taxaRetorno)}</div><div className="kh">{r.clientes} clientes no período</div></div>
        <div><div className="kl"><Smile size={14} />Satisfação (NPS)</div><div className="kv">{calc.nps ? calc.nps.nps : "—"}</div><div className="kh">{calc.nps ? `nota média ${String(calc.nps.media).replace(".", ",")} · ${calc.nps.respostas} respostas` : "sem respostas ainda"}</div></div>
      </div>

      <div className="grid g2" style={{ gap: 16, alignItems: "start" }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Destinos que mais dão lucro</h3>
          {!ranking.length ? <p className="muted">Sem destinos no período.</p> : ranking.slice(0, 8).map((x, i) => (
            <div key={x.destino} className="hbar hbar-rank">
              <div className="row between" style={{ fontSize: 13.5, gap: 8 }}>
                <span style={{ minWidth: 0 }}><b>{i + 1}. {x.destino}</b> <span className="muted">· {x.excursoes} {x.excursoes === 1 ? "excursão" : "excursões"} · {x.passageiros} pass.</span></span>
                <b style={{ color: cor(x.lucro), whiteSpace: "nowrap" }}>{brl(x.lucro)}</b>
              </div>
              <div className="hbar-t"><div style={{ width: `${(Math.abs(x.lucro) / maxLucro) * 100}%`, background: x.lucro < 0 ? "var(--red)" : undefined }} /></div>
              <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>margem {pctTxt(x.margem)} · {brl(x.lucroPorPassageiro)} por passageiro{x.ocupacao != null ? ` · ocupação ${pctTxt(x.ocupacao)}` : ""}</div>
            </div>
          ))}
          <p className="note" style={{ marginBottom: 0 }}><Info size={14} />Lucro projetado = vendido − custos das cotações escolhidas. Excursões sem cotação escolhida contam só a receita.</p>
        </div>

        <div className="card">
          <h3 style={{ marginTop: 0 }}>Ocupação por excursão</h3>
          {ocupacao.map((l) => {
            const p = Math.min(100, (l.vendidos / l.e.capacidade_max) * 100);
            const n = calc.npsPorExc[l.e.id];
            return (
              <button key={l.e.id} className="hbar linkbar" onClick={() => abrirExcursao(l.e.id)}>
                <div className="row between" style={{ fontSize: 13.5, gap: 8 }}>
                  <span style={{ minWidth: 0, textAlign: "left" }}><b>{l.e.titulo}</b> <span className="muted">· {fdate(l.e.data_ida)}</span></span>
                  <span style={{ whiteSpace: "nowrap" }}>{l.vendidos}/{l.e.capacidade_max} <ArrowRight size={13} style={{ verticalAlign: -2 }} /></span>
                </div>
                <div className="hbar-t"><div style={{ width: `${p}%`, background: p >= 90 ? "var(--green)" : p < 50 ? "#E8A23A" : undefined }} /></div>
                <div className="muted" style={{ fontSize: 12, marginTop: 3, textAlign: "left" }}><StatusBadge s={l.e.status} /> {Math.round(p)}% ocupada{n ? ` · NPS ${n.nps} (${n.respostas})` : ""}</div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid g2" style={{ gap: 16, alignItems: "start" }}>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>Clientes que mais viajam com você</h3>
          {!recorrentes.length ? <Empty icon={Users} title="Nenhum cliente com 2+ viagens" text="Quem viajar de novo com a agência aparece aqui. É a melhor lista para divulgar a próxima excursão." /> : (
            <table className="tbl compact"><thead><tr><th>Cliente</th><th className="r">Viagens</th><th className="r">Gasto</th><th /></tr></thead><tbody>
              {recorrentes.map((c) => {
                const url = linkWhats(c.viajante.telefone, `Olá, ${String(c.viajante.nome_completo).split(" ")[0]}! Tudo bem? Aqui é da ${ag.nome}.`);
                return <tr key={c.viajante.id}><td>{c.viajante.nome_completo}{c.viajante.aceita_novidades && <span className="badge b-green" style={{ marginLeft: 6 }}>aceita novidades</span>}</td><td className="r">{c.viagens}</td><td className="r">{brl(c.gasto)}</td>
                  <td className="r" style={{ width: 34 }}>{url && <a className="ib" href={url} target="_blank" rel="noreferrer" aria-label={`Mandar mensagem para ${c.viajante.nome_completo}`}><MessageCircle size={14} /></a>}</td></tr>;
              })}
            </tbody></table>
          )}
        </div>
        <div className="card">
          <h3 style={{ marginTop: 0 }}>O que os viajantes disseram</h3>
          {!comentarios.length ? <Empty icon={Star} title="Sem comentários ainda" text="Depois da viagem, mande a pesquisa pelo WhatsApp (no detalhe da venda). A resposta é feita no portal do viajante." /> : (
            <ul className="comentarios">{comentarios.map((c) => (
              <li key={c.id}><span className={`nota ${c.nota >= 9 ? "pro" : c.nota <= 6 ? "det" : ""}`}>{c.nota}</span>
                <div><p>{c.comentario}</p><small className="muted">{c.v?.nome_completo?.split(" ")[0] || "Viajante"} · {c.e?.titulo} · {fdate(String(c.respondida_em).slice(0, 10))}</small></div></li>
            ))}</ul>
          )}
          <p className="note" style={{ marginBottom: 0 }}><Info size={14} />NPS: % de notas 9–10 menos % de notas 0–6. Acima de 50 é muito bom.</p>
        </div>
      </div>
    </div>
  );
}
