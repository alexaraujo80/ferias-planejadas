// Tela de uma excursão: resumo e embarques, cotações (veículo, hospedagem, outros custos)
// e ponto de equilíbrio com gráfico, simulador e sugestão de veículo.
import React, { useEffect, useMemo, useState } from "react";
import { ComposedChart, Area, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine } from "recharts";
import {
  ArrowLeft, Pencil, Trash2, Plus, Star, Bus, BedDouble, Receipt, MapPin, CalendarDays, Target, TrendingUp, Info, AlertTriangle, BellOff, ChevronDown, ChevronUp, OctagonAlert,
  CheckCircle2, RotateCcw, Lightbulb, Clock, Users, Minus, CopyPlus,
} from "lucide-react";
import { Fld, Inp, Sel, Ta, Money, Modal, Empty, Toggle, tipStyle } from "../../components/ui";
import { brl, fdate, fpct, todayISO, diffDays } from "../../lib/format";
import * as db from "./lib/dados";
import Vendas from "./Vendas";
import Checklist from "./Checklist";
import PaginaPublica from "./PaginaPublica";
import { gerarAlertas, filtrarDispensados } from "./lib/alertas";
import { contextoChecklist, progresso } from "./lib/checklist";
import {
  TIPOS_VEICULO, CATEGORIAS_CUSTO, STATUS_EXCURSAO, hospedagemPorPessoa, custos, equilibrio, lotacao, serieLucro,
  compararVeiculos, viradaVeiculo, pctSobrePreco, r2,
} from "./lib/calculos";

const TIPO_LABEL = Object.fromEntries(TIPOS_VEICULO);
const TIPO_ART = { van: "a van", micro: "o micro-ônibus", onibus: "o ônibus", outro: "o veículo" };
const CAT_LABEL = Object.fromEntries(CATEGORIAS_CUSTO);
const STATUS_LABEL = Object.fromEntries(STATUS_EXCURSAO);
const STATUS_COR = { planejamento: "b-sand", vendas_abertas: "b-blue", confirmada: "b-green", em_andamento: "b-green", concluida: "", cancelada: "b-red" };
const COT_STATUS = [["aberta", "Em aberto"], ["fechada", "Fechada (contratada)"], ["descartada", "Descartada"]];
const n = (v) => (v === "" || v == null || isNaN(Number(v)) ? null : Number(v));
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const pl = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;

// Marcas do eixo de passageiros: múltiplos de 5 ou 10 e a lotação, sem rótulos encavalados.
const ticksX = (max) => { const p = max <= 30 ? 5 : max <= 80 ? 10 : max <= 200 ? 25 : 50; const t = []; for (let i = 0; i <= max; i += p) t.push(i); if (max - t[t.length - 1] >= p * 0.7) t.push(max); else t[t.length - 1] = max; return t; };

export const StatusBadge = ({ s }) => <span className={`badge ${STATUS_COR[s] || ""}`}>{STATUS_LABEL[s] || s}</span>;

function Validade({ data, aviso = 5 }) {
  if (!data) return <span className="na">sem validade</span>;
  const d = diffDays(todayISO(), data);
  if (d < 0) return <span className="badge b-red">Vencida em {fdate(data)}</span>;
  if (d <= aviso) return <span className="badge b-orange">{d === 0 ? "Vence hoje" : `Vence em ${pl(d, "dia", "dias")}`}</span>;
  return <span>{fdate(data)}</span>;
}

// Formulário com erro exibido no próprio modal (o banco pode recusar por limite ou permissão).
function useEnvio(onSave) {
  const [busy, setBusy] = useState(false); const [erro, setErro] = useState("");
  const enviar = async (row) => { setBusy(true); setErro(""); try { await onSave(row); } catch (e) { setErro(db.msgErro(e)); setBusy(false); } };
  return { busy, erro, enviar };
}
const Rodape = ({ onClose, busy, onOk, label = "Salvar" }) => <><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy} onClick={onOk}>{busy ? "Salvando…" : label}</button></>;

// ---------- Cadastro da excursão ----------
export function ExcursaoForm({ initial, podeVender, onSave, onClose }) {
  const [f, setF] = useState({ titulo: "", destino: "", data_ida: "", data_volta: "", preco_passageiro: "", capacidade_max: "", roteiro_resumo: "", taxa_pagamento_pct: 0, impostos_pct: 0, comissao_pct: 0, ...initial });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const { busy, erro, enviar } = useEnvio(onSave);
  const [err, setErr] = useState({});
  const ok = () => {
    const e = {};
    if (String(f.titulo || "").trim().length < 2) e.titulo = "Dê um nome para a excursão";
    if (f.data_ida && f.data_volta && f.data_volta < f.data_ida) e.data_volta = "A volta não pode ser antes da ida";
    if (f.capacidade_max !== "" && f.capacidade_max != null && !(Number(f.capacidade_max) > 0)) e.capacidade_max = "Informe um número maior que zero";
    setErr(e); if (Object.keys(e).length) return;
    enviar({ ...f, titulo: f.titulo.trim(), capacidade_max: n(f.capacidade_max), taxa_pagamento_pct: n(f.taxa_pagamento_pct) || 0, impostos_pct: n(f.impostos_pct) || 0, comissao_pct: n(f.comissao_pct) || 0 });
  };
  const statusOpts = podeVender ? STATUS_EXCURSAO : STATUS_EXCURSAO.filter(([k]) => ["planejamento", "cancelada"].includes(k) || k === initial.status);
  return (
    <Modal title={initial.id ? "Editar excursão" : "Nova excursão"} wide onClose={onClose} footer={<Rodape onClose={onClose} busy={busy} onOk={ok} />}>
      {erro && <div className="alert red" style={{ marginBottom: 14 }}><AlertTriangle size={16} />{erro}</div>}
      <div className="form form3">
        <div className="sec">A excursão</div>
        <Fld label="Nome da excursão" err={err.titulo} full><Inp value={f.titulo} onChange={set("titulo")} placeholder="Ex.: Gramado e Canela — Natal Luz" autoFocus /></Fld>
        <Fld label="Destino"><Inp value={f.destino} onChange={set("destino")} placeholder="Cidade/UF" /></Fld>
        <Fld label="Ida"><Inp type="date" value={f.data_ida} onChange={set("data_ida")} /></Fld>
        <Fld label="Volta" err={err.data_volta}><Inp type="date" value={f.data_volta} onChange={set("data_volta")} /></Fld>
        <Fld label="Preço por passageiro"><Money value={f.preco_passageiro} onChange={set("preco_passageiro")} /></Fld>
        <Fld label="Capacidade máxima" hint="Vagas à venda" err={err.capacidade_max}><Inp type="number" min="1" value={f.capacidade_max} onChange={set("capacidade_max")} /></Fld>
        <Fld label="Status" hint={podeVender ? "" : "Vendas: planos Organizador e Agência"}><Sel value={f.status} onChange={set("status")} opts={statusOpts} /></Fld>
        <Fld label="Roteiro resumido" full><Ta value={f.roteiro_resumo} onChange={set("roteiro_resumo")} placeholder="Dia 1: saída às 22h… Dia 2: city tour…" /></Fld>
        <div className="sec">Percentuais sobre o preço (entram no custo por passageiro)</div>
        <Fld label="Taxa de pagamento (%)" hint="Maquininha, Pix, cartão"><Inp type="number" min="0" step="0.1" value={f.taxa_pagamento_pct} onChange={set("taxa_pagamento_pct")} /></Fld>
        <Fld label="Impostos (%)" hint="Ex.: alíquota do Simples"><Inp type="number" min="0" step="0.1" value={f.impostos_pct} onChange={set("impostos_pct")} /></Fld>
        <Fld label="Comissão de venda (%)"><Inp type="number" min="0" step="0.1" value={f.comissao_pct} onChange={set("comissao_pct")} /></Fld>
      </div>
    </Modal>
  );
}

// ---------- Tela da excursão ----------
export default function Excursao({ id, ag, dono, lim, toast, ask, voltar, abaInicial, abrirOutra }) {
  const [d, setD] = useState(null);
  const [aba, setAba] = useState(abaInicial || (dono ? "equilibrio" : "vendas"));
  const [editar, setEditar] = useState(false);
  const [cx, setCx] = useState(null);
  const [duplicar, setDuplicar] = useState(null);
  const carregar = async () => {
    try { const r = await db.carregarExcursao(id, dono); setD(r); setCx(await db.carregarContexto(r.excursao)); }
    catch (e) { toast(db.msgErro(e), "err"); voltar(); }
  };
  useEffect(() => { carregar(); }, [id]); // eslint-disable-line
  const ctxCheck = useMemo(() => (d && cx ? contextoChecklist({ excursao: d.excursao, veiculos: d.veiculos, hospedagens: d.hospedagens, vendas: cx.vendas, viajantes: cx.viajantes }) : {}), [d, cx]);
  const alertas = useMemo(() => {
    if (!d || !cx) return [];
    const q = d.hospedagens.flatMap((h) => h.quartos || []);
    return filtrarDispensados(gerarAlertas({ excursao: d.excursao, regras: ag.regras_decisao, veiculos: d.veiculos, hospedagens: d.hospedagens, quartos: q, extras: d.custos, vendas: cx.vendas, parcelas: cx.parcelas, checklist: cx.checklist, contextoChecklist: ctxCheck, dono }), cx.dispensados);
  }, [d, cx, ctxCheck, ag.regras_decisao, dono]);
  if (!d) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando excursão…</p></div>;
  const exc = d.excursao;
  const prCk = cx?.checklist?.length ? progresso(cx.checklist, ctxCheck) : null;
  const props = { d, exc, ag, dono, lim, toast, ask, recarregar: carregar };

  return (
    <>
      <div className="card exchead">
        <button className="btn ghost sm" onClick={voltar} style={{ marginLeft: -8 }}><ArrowLeft size={15} />Voltar</button>
        <div className="row between" style={{ marginTop: 6, alignItems: "flex-start" }}>
          <div style={{ minWidth: 0 }}>
            <div className="row" style={{ gap: 8 }}><h2 className="serif" style={{ margin: 0, fontSize: 24 }}>{exc.titulo}</h2><StatusBadge s={exc.status} /></div>
            <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>
              {exc.destino && <><MapPin size={13} style={{ verticalAlign: -2 }} /> {exc.destino} · </>}
              <CalendarDays size={13} style={{ verticalAlign: -2 }} /> {exc.data_ida ? `${fdate(exc.data_ida)}${exc.data_volta ? ` a ${fdate(exc.data_volta)}` : ""}` : "datas a definir"}
              {exc.preco_passageiro != null && <> · {brl(exc.preco_passageiro)} por passageiro</>}
            </div>
          </div>
          {dono && <div className="row" style={{ gap: 6 }}>
            <button className="btn sm" onClick={() => setEditar(true)}><Pencil size={14} />Editar</button>
            <button className="btn sm" onClick={() => setDuplicar({ titulo: `${exc.titulo} (cópia)`, data_ida: "" })} title="Criar uma nova excursão a partir desta"><CopyPlus size={14} />Duplicar</button>
            <button className="ib dng" aria-label="Excluir excursão" onClick={() => ask({ title: "Excluir excursão?", message: `“${exc.titulo}” e todas as cotações, custos e embarques serão apagados. Para guardar o histórico, prefira mudar o status para Concluída ou Cancelada.`, cta: "Excluir", danger: true, onConfirm: async () => { try { await db.excluir("excursoes", exc.id); toast("Excursão excluída"); voltar(); } catch (e) { toast(db.msgErro(e), "err"); } } })}><Trash2 size={16} /></button>
          </div>}
        </div>
        <div className="tabs" style={{ marginTop: 14 }}>
          {dono && <button className={aba === "equilibrio" ? "on" : ""} onClick={() => setAba("equilibrio")}>Ponto de equilíbrio</button>}
          {dono && <button className={aba === "cotacoes" ? "on" : ""} onClick={() => setAba("cotacoes")}>Cotações e custos</button>}
          <button className={aba === "vendas" ? "on" : ""} onClick={() => setAba("vendas")}>Passageiros e vendas <span className="tabn">{exc.vendidos || 0}</span></button>
          <button className={aba === "checklist" ? "on" : ""} onClick={() => setAba("checklist")}>Checklist{prCk && <span className="tabn">{prCk.pct}%</span>}</button>
          <button className={aba === "resumo" ? "on" : ""} onClick={() => setAba("resumo")}>Resumo e embarques</button>
          {dono && <button className={aba === "publica" ? "on" : ""} onClick={() => setAba("publica")}>Página pública{exc.publicada && <span className="tabn" style={{ background: "#DCF1E5", color: "#1A6E4A" }}>no ar</span>}</button>}
        </div>
      </div>
      {alertas.length > 0 && <Alertas alertas={alertas} exc={exc} irPara={setAba} toast={toast} recarregar={carregar} />}
      {aba === "resumo" && <Resumo {...props} />}
      {aba === "vendas" && <Vendas exc={exc} ag={ag} embarques={d.embarques} hotel={d.hospedagens.find((h) => h.escolhida) || null} toast={toast} ask={ask} onMudou={carregar}
        onMudouExc={async (patch) => { try { await db.salvar("excursoes", { id: exc.id, ...patch }); await carregar(); } catch (e) { toast(db.msgErro(e), "err"); } }} />}
      {duplicar && <Modal title="Duplicar excursão" onClose={() => setDuplicar(null)} footer={<><button className="btn" onClick={() => setDuplicar(null)}>Cancelar</button>
        <button className="btn pri" disabled={duplicar.busy || String(duplicar.titulo).trim().length < 3} onClick={async () => {
          setDuplicar((x) => ({ ...x, busy: true }));
          try { const novo = await db.duplicarExcursao(exc.id, duplicar.titulo.trim(), duplicar.data_ida || null); toast("Excursão duplicada"); setDuplicar(null); abrirOutra && abrirOutra(novo); }
          catch (e) { toast(db.msgErro(e), "err"); setDuplicar((x) => ({ ...x, busy: false })); }
        }}>{duplicar.busy ? "Duplicando…" : "Criar cópia"}</button></>}>
        <p className="muted" style={{ marginTop: 0, fontSize: 13.5 }}>A cópia leva roteiro, textos, preço, embarques, cotações em aberto, quartos do hotel, custos, checklist (zerado) e fotos. Não leva vendas nem passageiros. Ela começa em planejamento; as datas dos embarques e as validades das cotações precisam ser revistas.</p>
        <div className="form">
          <Fld label="Nome da nova excursão" full><Inp value={duplicar.titulo} onChange={(x) => setDuplicar((d) => ({ ...d, titulo: x }))} /></Fld>
          <Fld label="Nova data de ida" hint="A volta acompanha a mesma duração"><Inp type="date" value={duplicar.data_ida} onChange={(x) => setDuplicar((d) => ({ ...d, data_ida: x }))} /></Fld>
        </div>
      </Modal>}
      {aba === "checklist" && (cx ? <Checklist exc={exc} ag={ag} itens={cx.checklist} ctx={ctxCheck} toast={toast} ask={ask} recarregar={carregar} /> : <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando…</p></div>)}
      {aba === "publica" && dono && <PaginaPublica exc={exc} ag={ag} toast={toast} recarregar={carregar} />}
      {aba === "cotacoes" && dono && <Cotacoes {...props} />}
      {aba === "equilibrio" && dono && <Equilibrio {...props} irCotacoes={() => setAba("cotacoes")} />}
      {editar && <ExcursaoForm initial={exc} podeVender={!!lim.pode_vender} onClose={() => setEditar(false)} onSave={async (row) => { await db.salvar("excursoes", row); setEditar(false); toast("Excursão atualizada"); await carregar(); }} />}
    </>
  );
}

// ---------- Resumo e embarques ----------
function Resumo({ d, exc, dono, toast, ask, recarregar }) {
  const [emb, setEmb] = useState(null);
  const vend = exc.vendidos || 0;
  const cap = exc.capacidade_max;
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3><Users size={17} color="#167D9A" />Vagas</h3>
        <div className="minis" style={{ marginTop: 0 }}>
          <div><span>Capacidade</span><b>{cap || "—"}</b></div>
          <div><span>Vendidos</span><b>{vend}</b></div>
          <div><span>Vagas restantes</span><b>{cap ? Math.max(0, cap - vend) : "—"}</b></div>
        </div>
        <p className="note" style={{ marginTop: 12, marginBottom: 0 }}><Info size={14} />Vendidos = passagens ativas na aba Passageiros e vendas (canceladas não contam).</p>
        {exc.roteiro_resumo && <><div className="sec" style={{ marginTop: 16 }}>Roteiro</div><p style={{ whiteSpace: "pre-wrap", margin: "8px 0 0" }}>{exc.roteiro_resumo}</p></>}
      </div>
      <div className="card">
        <h3><MapPin size={17} color="#167D9A" />Pontos de embarque {dono && <button className="btn sm" style={{ marginLeft: "auto" }} onClick={() => setEmb({ excursao_id: exc.id, agencia_id: exc.agencia_id, ordem: d.embarques.length })}><Plus size={14} />Adicionar</button>}</h3>
        {!d.embarques.length ? <p className="muted" style={{ margin: 0 }}>Nenhum ponto de embarque cadastrado.</p> : d.embarques.map((e) => (
          <div key={e.id} className="itin-row">
            <div className="typeic"><Clock size={16} /></div>
            <div><b>{e.horario ? String(e.horario).slice(0, 5) : "--:--"} · {e.local}</b>{e.endereco && <div className="muted" style={{ fontSize: 12.5 }}>{e.endereco}</div>}</div>
            {dono && <div className="row" style={{ gap: 2 }}>
              <button className="ib" aria-label="Editar" onClick={() => setEmb(e)}><Pencil size={15} /></button>
              <button className="ib dng" aria-label="Excluir" onClick={() => ask({ title: "Excluir ponto de embarque?", message: e.local, cta: "Excluir", danger: true, onConfirm: async () => { try { await db.excluir("excursao_embarques", e.id); await recarregar(); } catch (er) { toast(db.msgErro(er), "err"); } } })}><Trash2 size={15} /></button>
            </div>}
          </div>
        ))}
      </div>
      {emb && <EmbarqueForm initial={emb} onClose={() => setEmb(null)} onSave={async (row) => { await db.salvar("excursao_embarques", row); setEmb(null); await recarregar(); }} />}
    </div>
  );
}

function EmbarqueForm({ initial, onSave, onClose }) {
  const [f, setF] = useState({ local: "", endereco: "", ...initial, horario: initial.horario ? String(initial.horario).slice(0, 5) : "" });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const { busy, erro, enviar } = useEnvio(onSave);
  return (
    <Modal title={initial.id ? "Editar embarque" : "Novo ponto de embarque"} onClose={onClose} footer={<Rodape onClose={onClose} busy={busy} onOk={() => (f.local.trim() ? enviar(f) : null)} />}>
      {erro && <div className="alert red" style={{ marginBottom: 14 }}>{erro}</div>}
      <div className="form">
        <Fld label="Local" full><Inp value={f.local} onChange={set("local")} placeholder="Ex.: Rodoviária, Praça da Matriz" autoFocus /></Fld>
        <Fld label="Endereço" full><Inp value={f.endereco} onChange={set("endereco")} /></Fld>
        <Fld label="Horário"><Inp type="time" value={f.horario} onChange={set("horario")} /></Fld>
      </div>
    </Modal>
  );
}

// ---------- Cotações e custos ----------
function Cotacoes({ d, exc, ag, toast, ask, recarregar }) {
  const [veic, setVeic] = useState(null), [hosp, setHosp] = useState(null), [custo, setCusto] = useState(null);
  const aviso = Number(ag.regras_decisao?.aviso_validade_cotacao_dias) || 5;
  const base = { excursao_id: exc.id, agencia_id: exc.agencia_id };
  const escolher = async (tipo, c) => { try { await db.escolherCotacao(tipo, c.id, !c.escolhida); await recarregar(); toast(c.escolhida ? "Escolha desmarcada" : "Cotação marcada como escolhida"); } catch (e) { toast(db.msgErro(e), "err"); } };
  const del = (tabela, rotulo, id) => ask({ title: `Excluir ${rotulo}?`, message: "Esta ação não pode ser desfeita.", cta: "Excluir", danger: true, onConfirm: async () => { try { await db.excluir(tabela, id); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } } });

  const vAtivos = d.veiculos.filter((v) => v.status !== "descartada");
  const melhorAssento = vAtivos.length > 1 ? Math.min(...vAtivos.map((v) => v.valor_total / v.capacidade)) : null;
  const hPP = d.hospedagens.map((h) => ({ h, x: hospedagemPorPessoa(h, h.quartos) }));
  const hAtivos = hPP.filter(({ h, x }) => h.status !== "descartada" && x.porPessoa > 0);
  const melhorPP = hAtivos.length > 1 ? Math.min(...hAtivos.map(({ x }) => x.porPessoa)) : null;
  const fixos = r2(d.custos.filter((c) => c.ativo && c.base === "total").reduce((a, c) => a + Number(c.valor), 0));
  const porPax = r2(d.custos.filter((c) => c.ativo && c.base === "por_passageiro").reduce((a, c) => a + Number(c.valor), 0));
  const EscolhaBtn = ({ c, tipo }) => <button className={`ib star ${c.escolhida ? "on" : ""}`} aria-label={c.escolhida ? "Escolhida" : "Marcar como escolhida"} title={c.escolhida ? "Escolhida — clique para desmarcar" : "Marcar como escolhida"} onClick={() => escolher(tipo, c)}><Star size={16} fill={c.escolhida ? "currentColor" : "none"} /></button>;

  return (
    <div className="grid" style={{ gap: 18 }}>
      <div className="card">
        <h3><Bus size={17} color="#167D9A" />Veículo <small>{pl(d.veiculos.length, "cotação", "cotações")}</small><button className="btn sm pri" style={{ marginLeft: 12 }} onClick={() => setVeic({ ...base, tipo: "onibus", status: "aberta" })}><Plus size={14} />Cotação</button></h3>
        {!d.veiculos.length ? <p className="muted" style={{ margin: 0 }}>Cadastre as cotações de van, micro-ônibus e ônibus para comparar o custo por assento.</p> : (
          <div className="tblwrap"><table className="tbl"><thead><tr><th></th><th>Veículo</th><th className="r">Lugares</th><th className="r">Valor total</th><th className="r">Por assento</th><th>Fornecedor</th><th>Validade</th><th>Sinal</th><th></th></tr></thead><tbody>
            {d.veiculos.map((v) => { const pa = v.valor_total / v.capacidade; return (
              <tr key={v.id} className={v.status === "descartada" ? "off" : ""}>
                <td style={{ width: 40 }}><EscolhaBtn c={v} tipo="veiculo" /></td>
                <td><b>{TIPO_LABEL[v.tipo]}</b>{v.descricao && <div className="muted" style={{ fontSize: 12 }}>{v.descricao}</div>}{v.status !== "aberta" && <div><span className={`badge ${v.status === "fechada" ? "b-green" : ""}`}>{v.status === "fechada" ? "Contratado" : "Descartado"}</span></div>}</td>
                <td className="r">{v.capacidade}</td>
                <td className="r">{brl(v.valor_total)}</td>
                <td className={`r ${melhorAssento != null && v.status !== "descartada" && Math.abs(pa - melhorAssento) < 0.005 ? "cmpcell-best" : ""}`}>{brl(pa)}</td>
                <td>{v.fornecedor || <span className="na">não informado</span>}{v.contato && <div className="muted" style={{ fontSize: 12 }}>{v.contato}</div>}</td>
                <td><Validade data={v.validade} aviso={aviso} /></td>
                <td>{v.sinal_valor ? <>{brl(v.sinal_valor)}{v.sinal_prazo && <div className="muted" style={{ fontSize: 12 }}>até {fdate(v.sinal_prazo)}</div>}</> : "—"}</td>
                <td className="r" style={{ whiteSpace: "nowrap" }}><button className="ib" aria-label="Editar" onClick={() => setVeic(v)}><Pencil size={15} /></button><button className="ib dng" aria-label="Excluir" onClick={() => del("cotacoes_veiculo", "esta cotação de veículo", v.id)}><Trash2 size={15} /></button></td>
              </tr>); })}
          </tbody></table></div>
        )}
      </div>

      <div className="card">
        <h3><BedDouble size={17} color="#167D9A" />Hospedagem <small>{pl(d.hospedagens.length, "cotação", "cotações")}</small><button className="btn sm pri" style={{ marginLeft: 12 }} onClick={() => setHosp({ ...base, diarias: exc.data_ida && exc.data_volta ? Math.max(1, diffDays(exc.data_ida, exc.data_volta)) : 1, status: "aberta", quartos: [{ tipo_quarto: "Duplo", capacidade: 2, modo_preco: "por_quarto", valor_diaria: "", quantidade_disponivel: "" }] })}><Plus size={14} />Cotação</button></h3>
        {!d.hospedagens.length ? <p className="muted" style={{ margin: 0 }}>Cadastre os hotéis com os tipos de quarto. O app calcula o custo por pessoa de cada um.</p> : (
          <div className="tblwrap"><table className="tbl"><thead><tr><th></th><th>Hotel</th><th className="r">Diárias</th><th>Quartos</th><th className="r">Por pessoa</th><th className="r">Vagas</th><th>Validade</th><th>Cancelamento</th><th></th></tr></thead><tbody>
            {hPP.map(({ h, x }) => (
              <tr key={h.id} className={h.status === "descartada" ? "off" : ""}>
                <td style={{ width: 40 }}><EscolhaBtn c={h} tipo="hospedagem" /></td>
                <td><b>{h.fornecedor}</b>{h.cidade && <div className="muted" style={{ fontSize: 12 }}>{h.cidade}</div>}{h.status !== "aberta" && <div><span className={`badge ${h.status === "fechada" ? "b-green" : ""}`}>{h.status === "fechada" ? "Contratado" : "Descartado"}</span></div>}</td>
                <td className="r">{h.diarias}</td>
                <td style={{ fontSize: 12.5 }}>{x.tipos.map((t) => <div key={t.id || t.tipo}>{t.tipo}{h.quartos.find((q) => q.id === t.id)?.quantidade_disponivel != null ? ` ×${h.quartos.find((q) => q.id === t.id).quantidade_disponivel}` : ""}: {brl(t.porPessoa)}/pessoa</div>)}</td>
                <td className={`r ${melhorPP != null && h.status !== "descartada" && Math.abs(x.porPessoa - melhorPP) < 0.005 ? "cmpcell-best" : ""}`}><b>{brl(x.porPessoa)}</b>{x.tipos.length > 1 && <div className="muted" style={{ fontSize: 11 }}>{x.ponderado ? "média por vagas" : "média dos tipos"}</div>}</td>
                <td className="r">{x.vagas ?? "—"}</td>
                <td><Validade data={h.validade} aviso={aviso} /></td>
                <td style={{ maxWidth: 200, fontSize: 12.5 }}>{h.politica_cancelamento || "—"}</td>
                <td className="r" style={{ whiteSpace: "nowrap" }}><button className="ib" aria-label="Editar" onClick={() => setHosp(h)}><Pencil size={15} /></button><button className="ib dng" aria-label="Excluir" onClick={() => del("cotacoes_hospedagem", "esta cotação de hospedagem", h.id)}><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </div>

      <div className="card">
        <h3><Receipt size={17} color="#167D9A" />Outros custos <small>fixos {brl(fixos)} · por passageiro {brl(porPax)}</small><button className="btn sm pri" style={{ marginLeft: 12 }} onClick={() => setCusto({ ...base, categoria: "guia", base: "total", ativo: true, valor: "" })}><Plus size={14} />Custo</button></h3>
        {!d.custos.length ? <p className="muted" style={{ margin: 0 }}>Guia, ingressos, alimentação, seguro, taxas, brindes. Informe se o valor é total (custo fixo) ou por passageiro.</p> : (
          <div className="tblwrap"><table className="tbl"><thead><tr><th>Categoria</th><th>Descrição</th><th>Base</th><th className="r">Valor</th><th>Incluir</th><th></th></tr></thead><tbody>
            {d.custos.map((c) => (
              <tr key={c.id} className={c.ativo ? "" : "off"}>
                <td><b>{CAT_LABEL[c.categoria]}</b></td><td>{c.descricao || "—"}</td>
                <td><span className={`badge ${c.base === "total" ? "b-sand" : "b-blue"}`}>{c.base === "total" ? "Fixo (total)" : "Por passageiro"}</span></td>
                <td className="r">{brl(c.valor)}</td>
                <td><Toggle checked={c.ativo} onChange={async (v) => { try { await db.salvar("custos_extras", { id: c.id, ativo: v }); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } }} label="" /></td>
                <td className="r" style={{ whiteSpace: "nowrap" }}><button className="ib" aria-label="Editar" onClick={() => setCusto(c)}><Pencil size={15} /></button><button className="ib dng" aria-label="Excluir" onClick={() => del("custos_extras", "este custo", c.id)}><Trash2 size={15} /></button></td>
              </tr>
            ))}
          </tbody></table></div>
        )}
      </div>
      <p className="note"><Star size={14} />A estrela marca a cotação escolhida. O ponto de equilíbrio usa as escolhidas; no simulador você testa as outras.</p>

      {veic && <VeiculoForm initial={veic} onClose={() => setVeic(null)} onSave={async (row) => { await db.salvar("cotacoes_veiculo", row); setVeic(null); await recarregar(); toast("Cotação salva"); }} />}
      {hosp && <HospedagemForm initial={hosp} onClose={() => setHosp(null)} onSave={async (row, quartos) => { await db.salvarHospedagem(row, quartos); setHosp(null); await recarregar(); toast("Cotação salva"); }} />}
      {custo && <CustoForm initial={custo} onClose={() => setCusto(null)} onSave={async (row) => { await db.salvar("custos_extras", row); setCusto(null); await recarregar(); }} />}
    </div>
  );
}

function VeiculoForm({ initial, onSave, onClose }) {
  const [f, setF] = useState({ capacidade: "", valor_total: "", fornecedor: "", contato: "", validade: "", sinal_valor: "", sinal_prazo: "", descricao: "", observacoes: "", ...initial });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const { busy, erro, enviar } = useEnvio(onSave);
  const [err, setErr] = useState({});
  const ok = () => {
    const e = {};
    if (!(Number(f.capacidade) > 0)) e.capacidade = "Informe os lugares";
    if (f.valor_total === "" || f.valor_total == null) e.valor_total = "Informe o valor";
    setErr(e); if (!Object.keys(e).length) enviar({ ...f, capacidade: Number(f.capacidade) });
  };
  return (
    <Modal title={initial.id ? "Editar cotação de veículo" : "Nova cotação de veículo"} wide onClose={onClose} footer={<Rodape onClose={onClose} busy={busy} onOk={ok} />}>
      {erro && <div className="alert red" style={{ marginBottom: 14 }}>{erro}</div>}
      <div className="form form3">
        <Fld label="Tipo"><Sel value={f.tipo} onChange={set("tipo")} opts={TIPOS_VEICULO} /></Fld>
        <Fld label="Lugares para passageiros" err={err.capacidade}><Inp type="number" min="1" value={f.capacidade} onChange={set("capacidade")} /></Fld>
        <Fld label="Valor total do fretamento" err={err.valor_total}><Money value={f.valor_total} onChange={set("valor_total")} /></Fld>
        <Fld label="Fornecedor"><Inp value={f.fornecedor} onChange={set("fornecedor")} /></Fld>
        <Fld label="Contato"><Inp value={f.contato} onChange={set("contato")} placeholder="Telefone ou e-mail" /></Fld>
        <Fld label="Validade da cotação"><Inp type="date" value={f.validade} onChange={set("validade")} /></Fld>
        <Fld label="Sinal exigido"><Money value={f.sinal_valor} onChange={set("sinal_valor")} /></Fld>
        <Fld label="Prazo do sinal"><Inp type="date" value={f.sinal_prazo} onChange={set("sinal_prazo")} /></Fld>
        <Fld label="Situação"><Sel value={f.status} onChange={set("status")} opts={COT_STATUS} /></Fld>
        <Fld label="Descrição" hint="Ex.: leito, DD, com banheiro" full><Inp value={f.descricao} onChange={set("descricao")} /></Fld>
        <Fld label="Observações" full><Ta value={f.observacoes} onChange={set("observacoes")} /></Fld>
      </div>
    </Modal>
  );
}

function HospedagemForm({ initial, onSave, onClose }) {
  const [f, setF] = useState({ fornecedor: "", cidade: "", diarias: 1, validade: "", sinal_valor: "", sinal_prazo: "", politica_cancelamento: "", observacoes: "", ...initial });
  const [quartos, setQuartos] = useState((initial.quartos || []).map((q) => ({ ...q, quantidade_disponivel: q.quantidade_disponivel ?? "" })));
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const setQ = (i, k) => (v) => setQuartos((qs) => qs.map((q, j) => (j === i ? { ...q, [k]: v } : q)));
  const { busy, erro, enviar } = useEnvio((row) => onSave(row, quartos));
  const [err, setErr] = useState({});
  const prev = hospedagemPorPessoa(f, quartos.map((q) => ({ ...q, capacidade: n(q.capacidade), quantidade_disponivel: q.quantidade_disponivel === "" ? null : n(q.quantidade_disponivel) })));
  const ok = () => {
    const e = {};
    if (!String(f.fornecedor || "").trim()) e.fornecedor = "Informe o hotel";
    if (!(Number(f.diarias) > 0)) e.diarias = "Informe as diárias";
    if (!quartos.some((q) => String(q.tipo_quarto || "").trim() && Number(q.capacidade) > 0 && q.valor_diaria !== "")) e.quartos = "Inclua pelo menos um tipo de quarto com capacidade e valor";
    setErr(e); if (Object.keys(e).length) return;
    const { quartos: _q, ...row } = f;
    enviar({ ...row, fornecedor: f.fornecedor.trim(), diarias: Number(f.diarias) });
  };
  return (
    <Modal title={initial.id ? "Editar cotação de hospedagem" : "Nova cotação de hospedagem"} wide onClose={onClose} footer={<Rodape onClose={onClose} busy={busy} onOk={ok} />}>
      {erro && <div className="alert red" style={{ marginBottom: 14 }}>{erro}</div>}
      <div className="form form3">
        <Fld label="Hotel / pousada" err={err.fornecedor}><Inp value={f.fornecedor} onChange={set("fornecedor")} autoFocus /></Fld>
        <Fld label="Cidade"><Inp value={f.cidade} onChange={set("cidade")} /></Fld>
        <Fld label="Diárias" err={err.diarias}><Inp type="number" min="1" value={f.diarias} onChange={set("diarias")} /></Fld>
        <div className="sec">Tipos de quarto</div>
        <div className="full">
          <div className="qrow qhead hide-m"><span>Tipo</span><span>Pessoas</span><span>Qtd. disponível</span><span>Cobrança</span><span>Valor da diária</span><span></span></div>
          {quartos.map((q, i) => (
            <div key={i} className="qrow">
              <input className="inp" placeholder="Duplo, triplo…" value={q.tipo_quarto} onChange={(e) => setQ(i, "tipo_quarto")(e.target.value)} aria-label="Tipo de quarto" />
              <input className="inp" type="number" min="1" placeholder="Pessoas" value={q.capacidade ?? ""} onChange={(e) => setQ(i, "capacidade")(e.target.value)} aria-label="Pessoas por quarto" />
              <input className="inp" type="number" min="0" placeholder="Opcional" value={q.quantidade_disponivel} onChange={(e) => setQ(i, "quantidade_disponivel")(e.target.value)} aria-label="Quantidade de quartos" />
              <select className="sel" value={q.modo_preco} onChange={(e) => setQ(i, "modo_preco")(e.target.value)} aria-label="Cobrança"><option value="por_quarto">Por quarto</option><option value="por_pessoa">Por pessoa</option></select>
              <Money value={q.valor_diaria} onChange={setQ(i, "valor_diaria")} aria-label="Valor da diária" />
              <button className="ib dng" aria-label="Remover quarto" onClick={() => setQuartos((qs) => qs.filter((_, j) => j !== i))}><Trash2 size={15} /></button>
            </div>
          ))}
          {err.quartos && <div className="err" style={{ fontSize: 12, color: "#B33A36" }}>{err.quartos}</div>}
          <div className="row between" style={{ marginTop: 8 }}>
            <button className="btn sm" onClick={() => setQuartos((qs) => [...qs, { tipo_quarto: "", capacidade: 2, modo_preco: "por_quarto", valor_diaria: "", quantidade_disponivel: "" }])}><Plus size={14} />Tipo de quarto</button>
            <span style={{ fontSize: 13 }}>Custo por pessoa no período: <b>{brl(prev.porPessoa)}</b>{prev.tipos.length > 1 && <span className="muted"> ({prev.ponderado ? "média ponderada pelas vagas" : "média dos tipos; informe as quantidades para ponderar"})</span>}</span>
          </div>
        </div>
        <div className="sec">Condições</div>
        <Fld label="Validade da cotação"><Inp type="date" value={f.validade} onChange={set("validade")} /></Fld>
        <Fld label="Sinal exigido"><Money value={f.sinal_valor} onChange={set("sinal_valor")} /></Fld>
        <Fld label="Prazo do sinal"><Inp type="date" value={f.sinal_prazo} onChange={set("sinal_prazo")} /></Fld>
        <Fld label="Situação"><Sel value={f.status} onChange={set("status")} opts={COT_STATUS} /></Fld>
        <Fld label="Política de cancelamento" full><Ta value={f.politica_cancelamento} onChange={set("politica_cancelamento")} placeholder="Ex.: sem multa até 30 dias antes; 50% depois" /></Fld>
      </div>
    </Modal>
  );
}

function CustoForm({ initial, onSave, onClose }) {
  const [f, setF] = useState({ descricao: "", ...initial });
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const { busy, erro, enviar } = useEnvio(onSave);
  const sugestao = { guia: "total", ingresso: "por_passageiro", alimentacao: "por_passageiro", seguro: "por_passageiro", taxa: "total", brinde: "por_passageiro", fixo: "total", outro: "total" };
  return (
    <Modal title={initial.id ? "Editar custo" : "Novo custo"} onClose={onClose} footer={<Rodape onClose={onClose} busy={busy} onOk={() => (f.valor === "" || f.valor == null ? null : enviar(f))} />}>
      {erro && <div className="alert red" style={{ marginBottom: 14 }}>{erro}</div>}
      <div className="form">
        <Fld label="Categoria"><Sel value={f.categoria} onChange={(v) => setF((x) => ({ ...x, categoria: v, base: x.id ? x.base : sugestao[v] }))} opts={CATEGORIAS_CUSTO} /></Fld>
        <Fld label="Valor"><Money value={f.valor} onChange={set("valor")} /></Fld>
        <Fld label="Como o valor é cobrado" full>
          <div className="tabs"><button className={f.base === "total" ? "on" : ""} onClick={() => set("base")("total")}>Total da excursão (fixo)</button><button className={f.base === "por_passageiro" ? "on" : ""} onClick={() => set("base")("por_passageiro")}>Por passageiro</button></div>
        </Fld>
        <Fld label="Descrição" full><Inp value={f.descricao} onChange={set("descricao")} placeholder="Ex.: Guia credenciado 3 dias, ingresso do parque" /></Fld>
      </div>
    </Modal>
  );
}

// ---------- Ponto de equilíbrio ----------
function Equilibrio({ d, exc, ag, toast, recarregar, irCotacoes }) {
  const vEsc = d.veiculos.find((v) => v.escolhida), hEsc = d.hospedagens.find((h) => h.escolhida);
  const vAtivos = d.veiculos.filter((v) => v.status !== "descartada"), hAtivos = d.hospedagens.filter((h) => h.status !== "descartada");
  const salvo = { preco: exc.preco_passageiro ?? "", veiculoId: vEsc?.id || "", hospId: hEsc?.id || "", vendidos: exc.vendidos || 0 };
  const inicial = { ...salvo, veiculoId: salvo.veiculoId || vAtivos[0]?.id || "", hospId: salvo.hospId || hAtivos[0]?.id || "" };
  const [sim, setSim] = useState(inicial);
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setSim((x) => ({ ...x, [k]: v }));

  const veiculo = d.veiculos.find((v) => v.id === sim.veiculoId) || null;
  const hosp = d.hospedagens.find((h) => h.id === sim.hospId) || null;
  const c = useMemo(() => custos({ veiculo, hospedagem: hosp, quartos: hosp?.quartos, extras: d.custos }), [veiculo, hosp, d.custos]);
  const cap = lotacao(exc.capacidade_max, c.capacidadeVeiculo);
  const pct = pctSobrePreco(exc);
  const eq = useMemo(() => equilibrio({ preco: sim.preco, cf: c.cf, cvBase: c.cvBase, pct, capacidade: cap, vendidos: sim.vendidos }), [sim.preco, sim.vendidos, c, pct, cap]);
  const serie = useMemo(() => (eq.preco > 0 ? serieLucro(eq, cap || Math.max(eq.pe || 0, Number(sim.vendidos) || 0, 10) + 5) : []), [eq, cap, sim.vendidos]);
  const cmp = useMemo(() => compararVeiculos({ veiculos: d.veiculos, n: eq.vendidos, mc: eq.mc, fixosExtras: c.fixosExtras, capacidadeExcursao: exc.capacidade_max }), [d.veiculos, eq.vendidos, eq.mc, c.fixosExtras, exc.capacidade_max]);
  const viradas = useMemo(() => {
    if (!(eq.mc > 0)) return [];
    const vs = [...vAtivos].sort((a, b) => a.capacidade - b.capacidade || a.valor_total - b.valor_total);
    const out = [];
    for (let i = 0; i < vs.length - 1; i++) { const a = vs[i], b = vs.slice(i + 1).find((x) => x.capacidade > a.capacidade); if (!b) continue; const k = viradaVeiculo(a, b, eq.mc, c.fixosExtras, exc.capacidade_max); out.push({ a, b, k }); }
    return out.filter((x, i, arr) => arr.findIndex((y) => y.a.id === x.a.id && y.b.id === x.b.id) === i);
  }, [vAtivos, eq.mc, c.fixosExtras, exc.capacidade_max]);

  const alterado = String(sim.preco) !== String(inicial.preco) || sim.veiculoId !== inicial.veiculoId || sim.hospId !== inicial.hospId || Number(sim.vendidos) !== Number(inicial.vendidos);
  const pendente = alterado || (!!sim.veiculoId && sim.veiculoId !== salvo.veiculoId) || (!!sim.hospId && sim.hospId !== salvo.hospId);
  const aplicar = async () => {
    setBusy(true);
    try {
      await db.salvar("excursoes", { id: exc.id, preco_passageiro: sim.preco === "" ? null : sim.preco });
      if (sim.veiculoId && sim.veiculoId !== salvo.veiculoId) await db.escolherCotacao("veiculo", sim.veiculoId, true);
      if (sim.hospId && sim.hospId !== salvo.hospId) await db.escolherCotacao("hospedagem", sim.hospId, true);
      await recarregar(); toast("Simulação aplicada à excursão");
    } catch (e) { toast(db.msgErro(e), "err"); }
    setBusy(false);
  };

  if (!d.veiculos.length && !d.hospedagens.length && !d.custos.length) return (
    <div className="card"><Empty icon={Target} title="Cadastre os custos para ver o ponto de equilíbrio" text="Registre as cotações de veículo e hospedagem e os outros custos (guia, ingressos, seguro). O app calcula quantos passageiros cobrem os custos e o lucro em cada lotação.">
      <button className="btn pri" onClick={irCotacoes}><Plus size={16} />Cadastrar cotações</button>
    </Empty></div>
  );

  const regraPct = Number(ag.regras_decisao?.fechar_veiculo_pct_pe) || 0;
  const regraDias = Number(ag.regras_decisao?.fechar_veiculo_dias_antes) || 0;
  const alvo = eq.viavel && eq.pe > 0 && regraPct ? Math.ceil((eq.pe * regraPct) / 100) : null;
  const diasViagem = exc.data_ida ? diffDays(todayISO(), exc.data_ida) : null;
  const veicFechado = vEsc?.status === "fechada";
  const vLabel = (v) => `${TIPO_LABEL[v.tipo]} ${v.capacidade} lug. — ${brl(v.valor_total)}${v.fornecedor ? ` (${v.fornecedor})` : ""}${v.escolhida ? " ★" : ""}`;
  const hLabel = (h) => `${h.fornecedor} — ${brl(hospedagemPorPessoa(h, h.quartos).porPessoa)}/pessoa${h.escolhida ? " ★" : ""}`;
  const maxBar = cap || Math.max(eq.pe || 0, eq.vendidos, 1);

  return (
    <div className="eqgrid">
      <div className="grid" style={{ gap: 16, alignContent: "start" }}>
        <div className={`card sim ${alterado ? "changed" : ""}`}>
          <h3>Simulador {alterado && <span className="badge b-orange" style={{ marginLeft: "auto" }}>Simulação</span>}</h3>
          <div className="grid" style={{ gap: 12 }}>
            <Fld label="Preço por passageiro"><Money value={sim.preco} onChange={set("preco")} /></Fld>
            <Fld label="Veículo"><Sel value={sim.veiculoId} onChange={set("veiculoId")} opts={[["", "Sem veículo"], ...d.veiculos.map((v) => [v.id, vLabel(v)])]} /></Fld>
            <Fld label="Hospedagem"><Sel value={sim.hospId} onChange={set("hospId")} opts={[["", "Sem hospedagem"], ...d.hospedagens.map((h) => [h.id, hLabel(h)])]} /></Fld>
            <Fld label="Passagens vendidas" hint={`${exc.vendidos || 0} vendidas de verdade${cap ? ` · lotação ${cap}` : ""}`}>
              <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                <button className="ib" aria-label="Menos uma" onClick={() => set("vendidos")(Math.max(0, Number(sim.vendidos) - 1))}><Minus size={16} /></button>
                <input className="inp" type="number" min="0" value={sim.vendidos} onChange={(e) => set("vendidos")(e.target.value)} style={{ textAlign: "center" }} />
                <button className="ib" aria-label="Mais uma" onClick={() => set("vendidos")(Number(sim.vendidos) + 1)}><Plus size={16} /></button>
              </div>
            </Fld>
            {cap > 0 && <input type="range" min="0" max={cap} value={Math.min(cap, Number(sim.vendidos) || 0)} onChange={(e) => set("vendidos")(Number(e.target.value))} aria-label="Passagens vendidas" />}
          </div>
          {pendente && <div className="row" style={{ marginTop: 14 }}>
            {alterado && <button className="btn sm" onClick={() => setSim(inicial)}><RotateCcw size={14} />Desfazer</button>}
            <button className="btn sm pri" disabled={busy} onClick={aplicar}><CheckCircle2 size={14} />{busy ? "Aplicando…" : "Aplicar à excursão"}</button>
          </div>}
          {pendente && <p className="note" style={{ margin: "10px 0 0" }}><Info size={14} />Aplicar grava o preço e marca o veículo e a hospedagem selecionados como escolhidos. As passagens vendidas vêm das vendas; aqui você só simula.</p>}
          {pct > 0 && <p className="note" style={{ margin: "10px 0 0" }}><Info size={14} />Inclui {fpct(pct)} sobre o preço (taxa, impostos e comissão).</p>}
        </div>

        <div className="card">
          <h3>De onde vem o custo</h3>
          <table className="tbl compact"><tbody>
            <tr><td>Veículo</td><td className="r">{brl(c.veiculo)}</td></tr>
            <tr><td>Outros custos fixos</td><td className="r">{brl(c.fixosExtras)}</td></tr>
            <tr className="tot"><td><b>Custo fixo total</b></td><td className="r"><b>{brl(c.cf)}</b></td></tr>
            <tr><td>Hospedagem por pessoa</td><td className="r">{brl(c.hospedagemPessoa)}</td></tr>
            <tr><td>Extras por passageiro</td><td className="r">{brl(c.extrasPessoa)}</td></tr>
            {pct > 0 && <tr><td>{fpct(pct)} sobre o preço</td><td className="r">{brl(eq.cv - c.cvBase)}</td></tr>}
            <tr className="tot"><td><b>Custo por passageiro</b></td><td className="r"><b>{brl(eq.cv)}</b></td></tr>
          </tbody></table>
        </div>
      </div>

      <div className="grid" style={{ gap: 16, alignContent: "start", minWidth: 0 }}>
        {!(eq.preco > 0) && <div className="alert orange"><AlertTriangle size={16} /><span>Informe o preço por passageiro no simulador para calcular o ponto de equilíbrio.</span></div>}
        {eq.preco > 0 && !eq.viavel && <div className="alert red"><AlertTriangle size={16} /><span>O preço não cobre o custo por passageiro ({brl(eq.cv)}). Cada passagem vendida aumenta o prejuízo: suba o preço ou reduza os custos por passageiro.</span></div>}
        {eq.viavel && eq.cabeNaLotacao === false && <div className="alert red"><AlertTriangle size={16} /><span>O ponto de equilíbrio ({pl(eq.pe, "passageiro", "passageiros")}) passa da lotação ({cap}). Com esta combinação a excursão não se paga: teste outro veículo, outra hospedagem ou um preço maior.</span></div>}
        {!veiculo && vAtivos.length === 0 && <div className="alert"><Info size={16} /><span>Sem cotação de veículo: o cálculo considera só hospedagem e outros custos.</span></div>}
        {(!vEsc || !hEsc) && ((!vEsc && vAtivos.length > 0) || (!hEsc && hAtivos.length > 0)) && <div className="alert blue"><Star size={16} /><span>{!vEsc && !hEsc ? "Nenhuma cotação escolhida ainda" : !vEsc ? "Nenhum veículo escolhido ainda" : "Nenhuma hospedagem escolhida ainda"}: o simulador usa a primeira cotação cadastrada. Teste as opções e clique em “Aplicar à excursão” para marcar as escolhidas.</span></div>}

        <div className="strip kpis">
          <div><div className="kl"><Target size={14} />Ponto de equilíbrio</div><div className="kv">{eq.viavel ? pl(eq.pe, "passageiro", "passageiros") : "—"}</div><div className="kh">{eq.viavel ? (eq.cf > 0 ? `lucro a partir do ${eq.primeiroLucro}º passageiro` : "sem custo fixo: lucro desde o 1º") : "preço não cobre o custo"}</div></div>
          <div><div className="kl">Margem por passageiro</div><div className="kv" style={{ color: eq.mc < 0 ? "var(--red)" : undefined }}>{brl(eq.mc)}</div><div className="kh">{eq.preco > 0 ? `${fpct(eq.margemPct)} do preço` : "—"}</div></div>
          <div><div className="kl"><TrendingUp size={14} />Lucro com lotação</div><div className="kv" style={{ color: eq.lucroLotado < 0 ? "var(--red)" : "var(--green)" }}>{eq.lucroLotado != null ? brl(eq.lucroLotado) : "—"}</div><div className="kh">{cap ? `${cap} passageiros${eq.margemTotalPct != null ? ` · margem de ${fpct(eq.margemTotalPct)}` : ""}` : "informe a capacidade"}</div></div>
          <div><div className="kl">Resultado com as vendas atuais</div><div className="kv" style={{ color: eq.lucroAtual < 0 ? "var(--red)" : "var(--green)" }}>{brl(eq.lucroAtual)}</div><div className="kh">{eq.vendidos} vendidos{eq.viavel && eq.faltamParaPE > 0 ? ` · faltam ${eq.faltamParaPE} para o equilíbrio` : eq.viavel ? " · equilíbrio atingido" : ""}</div></div>
        </div>

        <div className="card">
          <h3>Vendas × ponto de equilíbrio × lotação</h3>
          <div className="pebar" role="img" aria-label={`${eq.vendidos} vendidos, ponto de equilíbrio ${eq.pe ?? "indefinido"}, lotação ${cap ?? "indefinida"}`}>
            <div className="pebar-fill" style={{ width: `${Math.min(100, (eq.vendidos / maxBar) * 100)}%`, background: eq.viavel && eq.vendidos >= eq.pe ? "var(--green)" : "var(--ocean)" }} />
            {eq.viavel && eq.pe <= maxBar && <div className="pebar-mark pe" style={{ left: `${(eq.pe / maxBar) * 100}%` }}><span>Equilíbrio: {eq.pe}</span></div>}
            {alvo != null && alvo < eq.pe && <div className="pebar-mark regra" style={{ left: `${(alvo / maxBar) * 100}%` }}><span>{regraPct}%: {alvo}</span></div>}
          </div>
          <div className="row between muted" style={{ fontSize: 12, marginTop: 30 }}><span>0</span><span><b style={{ color: "var(--ink)" }}>{eq.vendidos}</b> vendidos{cap ? ` de ${cap}` : ""}</span><span>{cap ? `Lotação: ${cap}` : ""}</span></div>
          {alvo != null && !veicFechado && vEsc && (
            <div className={`alert ${eq.vendidos >= alvo || (regraDias && diasViagem != null && diasViagem <= regraDias) ? "orange" : ""}`} style={{ marginTop: 14 }}>
              <Lightbulb size={16} />
              <span>{eq.vendidos >= alvo
                ? `Vendas atingiram ${fpct(eq.pctDoPE)} do ponto de equilíbrio. Pela sua regra (${regraPct}%), é o momento recomendado para fechar o veículo.`
                : regraDias && diasViagem != null && diasViagem <= regraDias && diasViagem >= 0
                  ? `Faltam ${pl(diasViagem, "dia", "dias")} para a viagem. Pela sua regra (${regraDias} dias), é hora de fechar o veículo mesmo com ${fpct(eq.pctDoPE || 0)} do equilíbrio.`
                  : `Pela sua regra, feche o veículo ao vender ${alvo} passagens (${regraPct}% do equilíbrio). Faltam ${alvo - eq.vendidos}.`}</span>
            </div>
          )}
        </div>

        {serie.length > 1 && (
          <div className="card">
            <h3>Lucro por número de passageiros <small>com o preço e as cotações do simulador</small></h3>
            <div style={{ height: 260 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={serie} margin={{ top: 22, right: 16, bottom: 4, left: 4 }}>
                  <defs><linearGradient id="lucroFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#167D9A" stopOpacity={0.18} /><stop offset="100%" stopColor="#167D9A" stopOpacity={0.02} /></linearGradient></defs>
                  <CartesianGrid stroke="#EEF3F5" vertical={false} />
                  <XAxis dataKey="n" type="number" domain={[0, "dataMax"]} ticks={ticksX(serie[serie.length - 1].n)} tick={{ fontSize: 11.5, fill: "#5C7884" }} tickLine={false} axisLine={{ stroke: "#E3EBEE" }} allowDecimals={false} label={{ value: "passageiros", position: "insideBottomRight", offset: -2, fontSize: 11, fill: "#5C7884" }} />
                  <YAxis tick={{ fontSize: 11.5, fill: "#5C7884" }} tickLine={false} axisLine={false} width={64} tickFormatter={(v) => (Math.abs(v) >= 1000 ? `${(v / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : v)} />
                  <Tooltip contentStyle={tipStyle} labelFormatter={(v) => `${pl(v, "passageiro", "passageiros")}`} formatter={(v, k) => [brl(v), { lucro: "Lucro", receita: "Receita", custo: "Custo total" }[k] || k]} />
                  <ReferenceLine y={0} stroke="#9DB3BB" />
                  {eq.viavel && eq.pe > 0 && <ReferenceLine x={eq.pe} stroke="#21865B" strokeDasharray="4 3" label={{ value: `Equilíbrio: ${eq.pe}`, position: "top", fontSize: 11.5, fill: "#1A6E4A" }} />}
                  {eq.vendidos > 0 && eq.vendidos !== eq.pe && <ReferenceLine x={eq.vendidos} stroke="#E8A23A" strokeDasharray="4 3" label={{ value: `Vendidos: ${eq.vendidos}`, position: "insideTopLeft", fontSize: 11.5, fill: "#93600E" }} />}
                  <Area type="linear" dataKey="lucro" stroke="#167D9A" strokeWidth={2} fill="url(#lucroFill)" dot={false} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
                  <Line type="linear" dataKey="receita" stroke="none" dot={false} activeDot={false} legendType="none" isAnimationActive={false} />
                  <Line type="linear" dataKey="custo" stroke="none" dot={false} activeDot={false} legendType="none" isAnimationActive={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {eq.preco > 0 && cap > 0 && (
          <div className="card">
            <h3>Cenários de lotação</h3>
            <div className="tblwrap"><table className="tbl"><thead><tr><th>Cenário</th><th className="r">Passageiros</th><th className="r">Receita</th><th className="r">Custo total</th><th className="r">Lucro</th><th className="r">Margem</th></tr></thead><tbody>
              {[{ rot: "Vendas atuais", n: eq.vendidos }, ...eq.cenarios.map((x) => ({ rot: `${x.pct}% da lotação`, n: x.n }))].map((x) => {
                const rec = r2(x.n * eq.preco), lu = eq.lucro(x.n);
                return <tr key={x.rot} className={x.rot === "Vendas atuais" ? "hl" : ""}><td><b>{x.rot}</b></td><td className="r">{x.n}</td><td className="r">{brl(rec)}</td><td className="r">{brl(r2(eq.cf + x.n * eq.cv))}</td><td className="r" style={{ color: lu < 0 ? "var(--red)" : "var(--green)", fontWeight: 700 }}>{brl(lu)}</td><td className="r">{rec > 0 ? fpct((lu / rec) * 100) : "—"}</td></tr>;
              })}
            </tbody></table></div>
          </div>
        )}

        {cmp.linhas.length > 0 && eq.viavel && (
          <div className="card">
            <h3><Bus size={17} color="#167D9A" />Qual veículo compensa <small>com {pl(eq.vendidos, "passagem vendida", "passagens vendidas")}</small></h3>
            {cmp.melhor && <div className="alert blue" style={{ marginBottom: 12 }}><Lightbulb size={16} /><span>Com as vendas atuais, o mais vantajoso é <b>{TIPO_LABEL[cmp.melhor.tipo]} de {cmp.melhor.capacidade} lugares</b>{cmp.melhor.fornecedor ? ` (${cmp.melhor.fornecedor})` : ""}: resultado de {brl(cmp.melhor.lucroAtual)}.{veiculo && cmp.melhor.id !== veiculo.id ? " " : ""}{veiculo && cmp.melhor.id !== veiculo.id && <button className="pixlink" style={{ margin: 0, display: "inline" }} onClick={() => set("veiculoId")(cmp.melhor.id)}>Usar no simulador</button>}</span></div>}
            {!cmp.melhor && <div className="alert orange" style={{ marginBottom: 12 }}><AlertTriangle size={16} /><span>Nenhuma cotação comporta {eq.vendidos} passageiros. Cadastre um veículo maior.</span></div>}
            <div className="tblwrap"><table className="tbl"><thead><tr><th>Veículo</th><th className="r">Lugares</th><th className="r">Por assento</th><th className="r">Equilíbrio</th><th className="r">Resultado agora</th><th className="r">Resultado lotado</th></tr></thead><tbody>
              {cmp.linhas.map((l) => (
                <tr key={l.id} className={cmp.melhor?.id === l.id ? "hl" : ""}>
                  <td><b>{TIPO_LABEL[l.tipo]}</b>{l.fornecedor && <span className="muted"> · {l.fornecedor}</span>}{cmp.melhor?.id === l.id && <span className="badge b-green" style={{ marginLeft: 6 }}>Melhor agora</span>}</td>
                  <td className="r">{l.capacidade}{l.lotacao < l.capacidade ? <span className="muted"> ({l.lotacao} à venda)</span> : ""}</td>
                  <td className="r">{brl(l.custoAssento)}</td>
                  <td className="r">{l.pe == null ? "—" : l.peCabe ? l.pe : <span className="badge b-red">{l.pe}: não cabe</span>}</td>
                  <td className="r" style={{ color: l.lucroAtual == null ? undefined : l.lucroAtual < 0 ? "var(--red)" : "var(--green)" }}>{l.lucroAtual == null ? <span className="muted">não comporta</span> : brl(l.lucroAtual)}</td>
                  <td className="r">{brl(l.lucroLotado)}</td>
                </tr>
              ))}
            </tbody></table></div>
            {viradas.map(({ a, b, k }) => <p key={a.id + b.id} className="note" style={{ marginTop: 10, marginBottom: 0 }}><Info size={14} />{k ? `${cap1(TIPO_ART[b.tipo])} de ${b.capacidade} lugares passa a dar mais lucro que ${TIPO_ART[a.tipo]} de ${a.capacidade} lotad${a.tipo === "van" ? "a" : "o"} a partir de ${k} vendidos.` : `Com este preço, ${TIPO_ART[b.tipo]} de ${b.capacidade} lugares nunca supera ${TIPO_ART[a.tipo]} de ${a.capacidade} lotad${a.tipo === "van" ? "a" : "o"}.`}</p>)}
          </div>
        )}
      </div>
    </div>
  );
}

// ---------- Alertas de decisão ----------
const ACAO_ROTULO = { cotacoes: "Ver cotações", equilibrio: "Ver ponto de equilíbrio", vendas: "Ver vendas", checklist: "Ver checklist" };
function Alertas({ alertas, exc, irPara, toast, recarregar }) {
  const [todos, setTodos] = useState(false);
  const vis = todos ? alertas : alertas.slice(0, 3);
  const dispensar = async (a) => { try { await db.dispensarAlerta(exc, a.chave, 3); toast("Alerta oculto por 3 dias"); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } };
  return (
    <div className="card alertas">
      {vis.map((a) => (
        <div key={a.chave} className={`alerta ${a.nivel}`}>
          {a.nivel === "alta" ? <OctagonAlert size={18} /> : a.nivel === "media" ? <AlertTriangle size={18} /> : <Info size={18} />}
          <div style={{ minWidth: 0, flex: 1 }}><b>{a.titulo}</b><div>{a.texto}</div></div>
          <div className="row" style={{ gap: 4, flexWrap: "nowrap" }}>
            {a.acao && <button className="btn sm" onClick={() => irPara(a.acao)}>{ACAO_ROTULO[a.acao]}</button>}
            <button className="ib" title="Ocultar por 3 dias" aria-label="Ocultar por 3 dias" onClick={() => dispensar(a)}><BellOff size={15} /></button>
          </div>
        </div>
      ))}
      {alertas.length > 3 && <button className="btn ghost sm" style={{ alignSelf: "flex-start" }} onClick={() => setTodos((x) => !x)}>{todos ? <><ChevronUp size={14} />Mostrar menos</> : <><ChevronDown size={14} />Mais {alertas.length - 3} {alertas.length - 3 === 1 ? "alerta" : "alertas"}</>}</button>}
    </div>
  );
}
