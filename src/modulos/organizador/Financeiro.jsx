// Painel financeiro da agência: vendido, recebido, a receber, em atraso e, para o titular,
// custo total e lucro realizado × projetado por excursão. Também lista quem está devendo.
import React, { useEffect, useMemo, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Wallet, Receipt, AlertTriangle, TrendingUp, PiggyBank, CalendarClock, MessageCircle, Info, BarChart3, ArrowRight } from "lucide-react";
import { Empty, tipStyle } from "../../components/ui";
import { brl, fdate, todayISO, diffDays } from "../../lib/format";
import * as db from "./lib/dados";
import { custos, equilibrio, lotacao, pctSobrePreco } from "./lib/calculos";
import { ATIVA, resumoVendas, situacaoVenda, devidoPorParcela, financeiroExcursao, recebidoPorMes, soDigitos, FORMAS } from "./lib/vendas";
import { StatusBadge } from "./Excursao";

const FORMA_LABEL = Object.fromEntries(FORMAS);
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const cor = (v) => (v < 0 ? "var(--red)" : v > 0 ? "var(--green)" : undefined);
const wa = (tel, texto) => { const d = soDigitos(tel).replace(/^55(?=\d{10,11}$)/, ""); return d.length >= 10 ? `https://wa.me/55${d}?text=${encodeURIComponent(texto)}` : null; };

/** Números por excursão (vendas; e, para o titular, custo e lucro com as cotações escolhidas). Usado também no Painel. */
export function linhasFinanceiras(d, exs, vendas, parcelas, dono, hoje) {
  return exs.map((e) => {
    const vs = vendas.filter((v) => v.excursao_id === e.id);
    const r = resumoVendas(vs, parcelas, hoje);
    if (!dono) return { e, ...r };
    const veic = d.veiculos.find((x) => x.excursao_id === e.id && x.escolhida), hosp = d.hospedagens.find((x) => x.excursao_id === e.id && x.escolhida);
    const c = custos({ veiculo: veic, hospedagem: hosp, quartos: d.quartos.filter((q) => q.cotacao_id === hosp?.id), extras: d.custos.filter((x) => x.excursao_id === e.id) });
    const pct = pctSobrePreco(e);
    const eq = e.preco_passageiro ? equilibrio({ preco: e.preco_passageiro, cf: c.cf, cvBase: c.cvBase, pct, capacidade: lotacao(e.capacidade_max, c.capacidadeVeiculo), vendidos: r.vendidos }) : null;
    return { e, semVeiculo: !veic, ...financeiroExcursao({ resumo: r, cf: c.cf, cvBase: c.cvBase, pct, lucroLotado: eq?.lucroLotado ?? null }), pe: eq?.viavel ? eq.pe : null };
  });
}

export default function Financeiro({ ag, dono, toast, abrirExcursao }) {
  const [d, setD] = useState(null);
  const [filtro, setFiltro] = useState("ativas");
  useEffect(() => { (async () => { try { setD(await db.carregarFinanceiro(ag.id, dono)); } catch (e) { toast(db.msgErro(e), "err"); setD({ excursoes: [], vendas: [], parcelas: [], pagamentos: [], viajantes: [] }); } })(); }, [ag.id, dono]); // eslint-disable-line
  const hoje = todayISO();

  const calc = useMemo(() => {
    if (!d) return null;
    const V = Object.fromEntries(d.viajantes.map((v) => [v.id, v]));
    const exs = d.excursoes.filter((e) => (filtro === "ativas" ? !["concluida", "cancelada"].includes(e.status) : true))
      .sort((a, b) => String(a.data_ida || "9999").localeCompare(String(b.data_ida || "9999")));
    const ids = new Set(exs.map((e) => e.id));
    const vendas = d.vendas.filter((v) => ids.has(v.excursao_id));
    const vIds = new Set(vendas.map((v) => v.id));
    const parcelas = d.parcelas.filter((p) => vIds.has(p.venda_id));
    const pagamentos = d.pagamentos.filter((p) => vIds.has(p.venda_id));
    const linhas = linhasFinanceiras(d, exs, vendas, parcelas, dono, hoje);
    const tot = linhas.reduce((a, l) => { for (const k of ["vendidos", "totalVendido", "recebido", "aReceber", "emAtraso", "custoTotal", "lucroProjetado", "emCaixa"]) a[k] = (a[k] || 0) + (l[k] || 0); return a; }, {});
    const devedores = vendas.filter(ATIVA).map((s) => ({ s, sit: situacaoVenda(s, parcelas, hoje), v: V[s.viajante_id] || {}, e: exs.find((x) => x.id === s.excursao_id) }))
      .filter((x) => x.sit.emAtraso > 0)
      .map((x) => { const venc = devidoPorParcela(x.s, parcelas).filter((p) => p.devido > 0 && p.vencimento < hoje); return { ...x, desde: venc[0]?.vencimento, dias: venc[0] ? diffDays(venc[0].vencimento, hoje) : 0 }; })
      .sort((a, b) => b.dias - a.dias);
    const proximos = vendas.filter(ATIVA).flatMap((s) => devidoPorParcela(s, parcelas).filter((p) => p.devido > 0 && p.vencimento >= hoje && diffDays(hoje, p.vencimento) <= 30).map((p) => ({ ...p, s, v: V[s.viajante_id] || {}, e: exs.find((x) => x.id === s.excursao_id) })))
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento));
    const porForma = {};
    for (const p of pagamentos) { const k = p.origem === "stripe" ? `${FORMA_LABEL[p.forma]} (link)` : FORMA_LABEL[p.forma]; porForma[k] = (porForma[k] || 0) + (p.tipo === "reembolso" ? -1 : 1) * Number(p.valor); }
    return { linhas, tot, devedores, proximos, porForma, meses: recebidoPorMes(pagamentos, 6, hoje), V };
  }, [d, filtro, dono, hoje]);

  if (!calc) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando financeiro…</p></div>;
  const { linhas, tot, devedores, proximos, porForma, meses, V } = calc;
  const somaProx = proximos.reduce((a, p) => a + p.devido, 0);
  const formasOrd = Object.entries(porForma).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const maxForma = Math.max(1, ...formasOrd.map(([, v]) => v));

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="row between">
        <div className="tabs"><button className={filtro === "ativas" ? "on" : ""} onClick={() => setFiltro("ativas")}>Excursões ativas</button><button className={filtro === "todas" ? "on" : ""} onClick={() => setFiltro("todas")}>Todas</button></div>
        {!dono && <span className="muted" style={{ fontSize: 12.5 }}>Custos e lucro aparecem só para o titular.</span>}
      </div>

      <div className="strip kpis">
        <div><div className="kl"><Receipt size={14} />Total vendido</div><div className="kv">{brl(tot.totalVendido || 0)}</div><div className="kh">{tot.vendidos || 0} passagens</div></div>
        <div><div className="kl"><Wallet size={14} />Recebido</div><div className="kv" style={{ color: "var(--green)" }}>{brl(tot.recebido || 0)}</div><div className="kh">a receber {brl(tot.aReceber || 0)}</div></div>
        <div><div className="kl"><AlertTriangle size={14} />Em atraso</div><div className="kv" style={{ color: tot.emAtraso > 0 ? "var(--red)" : undefined }}>{brl(tot.emAtraso || 0)}</div><div className="kh">{devedores.length} {devedores.length === 1 ? "passageiro" : "passageiros"}</div></div>
        <div><div className="kl"><CalendarClock size={14} />Próximos 30 dias</div><div className="kv">{brl(somaProx)}</div><div className="kh">{proximos.length} {proximos.length === 1 ? "parcela" : "parcelas"} a vencer</div></div>
      </div>

      {dono && (
        <div className="strip kpis3">
          <div><div className="kl">Custo total</div><div className="kv">{brl(tot.custoTotal || 0)}</div><div className="kh">cotações escolhidas + custos</div></div>
          <div><div className="kl"><TrendingUp size={14} />Lucro projetado</div><div className="kv" style={{ color: cor(tot.lucroProjetado || 0) }}>{brl(tot.lucroProjetado || 0)}</div><div className="kh">vendido − custo total</div></div>
          <div><div className="kl"><PiggyBank size={14} />Resultado em caixa</div><div className="kv" style={{ color: cor(tot.emCaixa || 0) }}>{brl(tot.emCaixa || 0)}</div><div className="kh">recebido − custo total</div></div>
        </div>
      )}

      {!linhas.length ? <div className="card"><Empty icon={BarChart3} title="Nenhuma excursão neste filtro" text="Os números aparecem assim que houver excursões com vendas." /></div> : (
        <div className="card">
          <h3>Por excursão</h3>
          <div className="tblwrap"><table className="tbl"><thead><tr>
            <th>Excursão</th><th className="r">Vendidos</th><th className="r">Vendido</th><th className="r">Recebido</th><th className="r">A receber</th><th className="r">Em atraso</th>
            {dono && <><th className="r">Custo total</th><th className="r">Lucro projetado</th><th className="r">Em caixa</th><th className="r">Lucro lotado</th></>}
          </tr></thead><tbody>
            {linhas.map((l) => (
              <tr key={l.e.id} style={{ cursor: "pointer" }} onClick={() => abrirExcursao(l.e.id)}>
                <td><b>{l.e.titulo}</b><div className="muted" style={{ fontSize: 12 }}>{l.e.data_ida ? fdate(l.e.data_ida) : "sem data"} · <StatusBadge s={l.e.status} />{dono && l.semVeiculo && <span className="badge b-orange" style={{ marginLeft: 4 }}>sem veículo escolhido</span>}</div></td>
                <td className="r">{l.vendidos}{l.e.capacidade_max ? <span className="muted">/{l.e.capacidade_max}</span> : ""}{dono && l.pe > 0 && <div className="muted" style={{ fontSize: 11.5 }}>equilíbrio {l.pe}</div>}</td>
                <td className="r">{brl(l.totalVendido)}</td>
                <td className="r" style={{ color: l.recebido > 0 ? "var(--green)" : undefined }}>{brl(l.recebido)}</td>
                <td className="r">{brl(l.aReceber)}</td>
                <td className="r" style={{ color: l.emAtraso > 0 ? "var(--red)" : undefined }}>{brl(l.emAtraso)}</td>
                {dono && <>
                  <td className="r">{brl(l.custoTotal)}</td>
                  <td className="r" style={{ color: cor(l.lucroProjetado), fontWeight: 700 }}>{brl(l.lucroProjetado)}</td>
                  <td className="r" style={{ color: cor(l.emCaixa) }}>{brl(l.emCaixa)}</td>
                  <td className="r">{l.lucroLotado != null ? brl(l.lucroLotado) : "—"}</td>
                </>}
              </tr>
            ))}
          </tbody></table></div>
          {dono && <p className="note" style={{ marginTop: 10, marginBottom: 0 }}><Info size={14} />Lucro projetado considera as passagens vendidas até agora. Resultado em caixa compara o que já entrou com o custo total da excursão (pago ou a pagar). Lucro lotado é o cenário com 100% de ocupação.</p>}
        </div>
      )}

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card">
          <h3><AlertTriangle size={17} color="#C0473F" />Quem está devendo</h3>
          {!devedores.length ? <p className="muted" style={{ margin: 0 }}>Ninguém em atraso. 🎉</p> : devedores.map(({ s, sit, v, e, desde, dias }) => {
            const resp = v.responsavel_id ? V[v.responsavel_id] : null; const fone = v.telefone || resp?.telefone;
            const link = fone && wa(fone, `Olá, ${String(v.nome_completo || "").split(" ")[0]}! Tudo bem? Passando para lembrar que há ${brl(sit.emAtraso)} em atraso na sua passagem para ${e?.titulo}, desde ${fdate(desde)}. Posso te enviar o link de pagamento? ${ag.nome}`);
            return (
              <div key={s.id} className="itin-row" style={{ gridTemplateColumns: "1fr auto" }}>
                <div style={{ minWidth: 0 }}><b>{v.nome_completo}</b><div className="muted" style={{ fontSize: 12.5 }}>{e?.titulo} · {dias} {dias === 1 ? "dia" : "dias"} de atraso</div></div>
                <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                  <b style={{ color: "var(--red)", whiteSpace: "nowrap" }}>{brl(sit.emAtraso)}</b>
                  {link && <a className="ib" href={link} target="_blank" rel="noreferrer" aria-label="Cobrar pelo WhatsApp"><MessageCircle size={15} /></a>}
                  <button className="ib" aria-label="Abrir excursão" onClick={() => abrirExcursao(s.excursao_id, "vendas")}><ArrowRight size={15} /></button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="card">
          <h3><CalendarClock size={17} color="#167D9A" />A receber nos próximos 30 dias</h3>
          {!proximos.length ? <p className="muted" style={{ margin: 0 }}>Nenhuma parcela vencendo nos próximos 30 dias.</p> : proximos.slice(0, 12).map((p) => (
            <div key={p.id} className="itin-row" style={{ gridTemplateColumns: "54px 1fr auto" }}>
              <div className="muted" style={{ fontSize: 12.5, fontWeight: 700 }}>{fdate(p.vencimento).slice(0, 5)}</div>
              <div style={{ minWidth: 0 }}><b>{p.v.nome_completo}</b><div className="muted" style={{ fontSize: 12.5 }}>{p.e?.titulo} · parcela {p.numero}</div></div>
              <b>{brl(p.devido)}</b>
            </div>
          ))}
          {proximos.length > 12 && <p className="muted" style={{ fontSize: 12.5, marginBottom: 0 }}>e mais {proximos.length - 12}…</p>}
        </div>
      </div>

      <div className="grid g2" style={{ alignItems: "start" }}>
        <div className="card">
          <h3>Recebido por mês <small>pagamentos − reembolsos</small></h3>
          <div style={{ height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={meses.map((m) => ({ ...m, rot: `${MES[Number(m.mes.slice(5)) - 1]}/${m.mes.slice(2, 4)}` }))} margin={{ top: 10, right: 8, bottom: 0, left: 4 }}>
                <CartesianGrid stroke="#EEF3F5" vertical={false} />
                <XAxis dataKey="rot" tick={{ fontSize: 11.5, fill: "#5C7884" }} tickLine={false} axisLine={{ stroke: "#E3EBEE" }} />
                <YAxis tick={{ fontSize: 11.5, fill: "#5C7884" }} tickLine={false} axisLine={false} width={58} tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : v)} />
                <Tooltip contentStyle={tipStyle} formatter={(v) => [brl(v), "Recebido"]} cursor={{ fill: "#F1F7F8" }} />
                <Bar dataKey="valor" fill="#167D9A" radius={[4, 4, 0, 0]} maxBarSize={42} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="card">
          <h3>Recebido por forma de pagamento</h3>
          {!formasOrd.length ? <p className="muted" style={{ margin: 0 }}>Nenhum pagamento registrado.</p> : formasOrd.map(([k, v]) => (
            <div key={k} className="hbar">
              <div className="row between" style={{ fontSize: 13 }}><span>{k}</span><b>{brl(v)}</b></div>
              <div className="hbar-t"><div style={{ width: `${(v / maxForma) * 100}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
