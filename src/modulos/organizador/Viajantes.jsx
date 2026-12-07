// CRM de viajantes da agência: cadastro (com consentimento LGPD), busca, histórico de viagens
// e pendências de cadastro para o seguro. O formulário também é usado na venda.
import React, { useEffect, useMemo, useState } from "react";
import { Users, Plus, Search, Pencil, Trash2, ShieldCheck, AlertTriangle, Info, Repeat, Phone, Mail, UserX, X, Megaphone, Download, MessageCircle } from "lucide-react";
import { Fld, Inp, Ta, Sel, Modal, Empty, Toggle } from "../../components/ui";
import { linkWhats, mensagemDivulgacao } from "./lib/mensagens";
import { brl, fdate } from "../../lib/format";
import * as db from "./lib/dados";
import { cpfValido, formatarCpf, mascaraCpf, soDigitos, idade, menorDeIdade, pendenciasCadastro, STATUS_VENDA, STATUS_VENDA_COR, ATIVA } from "./lib/vendas";

const STATUS_LABEL = Object.fromEntries(STATUS_VENDA);
export const TEXTO_LGPD = "O viajante (ou o responsável, se menor) autorizou o uso destes dados para organizar a viagem, contratar o seguro e emitir a lista de passageiros, conforme a LGPD.";
const normal = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const casaBusca = (v, q) => { const t = normal(q).trim(); if (!t) return true; const d = soDigitos(q); return normal(v.nome_completo).includes(t) || (d.length >= 3 && (String(v.cpf || "").includes(d) || soDigitos(v.telefone).includes(d))) || normal(v.email).includes(t); };

/** Campo de busca de viajante com lista de resultados. */
export function BuscaViajante({ viajantes, onPick, excluir = [], placeholder = "Buscar por nome, CPF ou telefone", autoFocus }) {
  const [q, setQ] = useState("");
  const res = useMemo(() => (q.trim().length < 2 ? [] : viajantes.filter((v) => !excluir.includes(v.id) && !v.anonimizado_em && casaBusca(v, q)).slice(0, 8)), [q, viajantes, excluir]);
  return (
    <div className="busca">
      <div className="search" style={{ minWidth: 0, width: "100%" }}><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} autoFocus={autoFocus} aria-label="Buscar viajante" /></div>
      {q.trim().length >= 2 && (
        <div className="busca-res">
          {!res.length ? <div className="muted" style={{ padding: "10px 12px", fontSize: 13 }}>Nenhum viajante encontrado.</div> : res.map((v) => (
            <button key={v.id} onClick={() => { onPick(v); setQ(""); }}>
              <b>{v.nome_completo}</b>
              <span className="muted">{[v.cpf && formatarCpf(v.cpf), v.telefone, v.data_nascimento && `${idade(v.data_nascimento)} anos`].filter(Boolean).join(" · ")}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Formulário do viajante. `onSave(row)` recebe os dados prontos para gravar (CPF só com dígitos). */
export function ViajanteForm({ initial, viajantes = [], dataViagem, onSave, onClose, titulo }) {
  const [f, setF] = useState({ nome_completo: "", data_nascimento: "", telefone: "", email: "", rg: "", contato_emergencia_nome: "", contato_emergencia_tel: "", restricao_alimentar: "", acessibilidade: "", observacoes: "", responsavel_id: null, ...initial, cpf: initial?.cpf ? formatarCpf(initial.cpf) : "" });
  const [lgpd, setLgpd] = useState(!!initial?.id);
  const [err, setErr] = useState({});
  const [erro, setErro] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const resp = viajantes.find((v) => v.id === f.responsavel_id);
  const menor = menorDeIdade(f, dataViagem);
  const ok = async () => {
    const e = {};
    if (String(f.nome_completo || "").trim().length < 3) e.nome_completo = "Informe o nome completo";
    if (f.cpf && !cpfValido(f.cpf)) e.cpf = "CPF inválido: confira os números";
    if (f.email && !/^\S+@\S+\.\S+$/.test(f.email)) e.email = "E-mail inválido";
    if (!initial?.id && !lgpd) e.lgpd = "Marque o consentimento para cadastrar";
    setErr(e); if (Object.keys(e).length) return;
    setBusy(true); setErro("");
    const row = { ...f, nome_completo: f.nome_completo.trim(), cpf: soDigitos(f.cpf) || null, responsavel_id: menor ? f.responsavel_id || null : f.responsavel_id || null };
    if (!initial?.id) Object.assign(row, { lgpd_consentido_em: new Date().toISOString(), lgpd_versao: "2026-12" });
    try { await onSave(row); } catch (x) { setErro(db.msgErro(x)); setBusy(false); }
  };
  const corpo = (
    <>
      {erro && <div className="alert red" style={{ marginBottom: 14 }}><AlertTriangle size={16} />{erro}</div>}
      <div className="form form3">
        <div className="sec">Dados para o seguro</div>
        <Fld label="Nome completo" err={err.nome_completo} full><Inp value={f.nome_completo} onChange={set("nome_completo")} placeholder="Como está no documento" autoFocus /></Fld>
        <Fld label="CPF" err={err.cpf}><Inp value={f.cpf} onChange={(v) => set("cpf")(mascaraCpf(v))} inputMode="numeric" placeholder="000.000.000-00" /></Fld>
        <Fld label="Data de nascimento" hint={f.data_nascimento ? `${idade(f.data_nascimento, dataViagem)} anos${dataViagem ? " na viagem" : ""}` : ""}><Inp type="date" value={f.data_nascimento || ""} onChange={set("data_nascimento")} /></Fld>
        <Fld label="Telefone / WhatsApp"><Inp value={f.telefone} onChange={set("telefone")} inputMode="tel" placeholder="(00) 00000-0000" /></Fld>
        <Fld label="E-mail" err={err.email}><Inp value={f.email} onChange={set("email")} type="email" /></Fld>
        <Fld label="RG / documento" hint="Opcional"><Inp value={f.rg} onChange={set("rg")} /></Fld>
        {menor && (
          <div className="full">
            <div className="lb" style={{ fontSize: 12.5, fontWeight: 600, color: "#2F5566", marginBottom: 6 }}>Responsável (menor de idade)</div>
            {resp ? (
              <div className="chip-resp"><b>{resp.nome_completo}</b>{resp.telefone && <span className="muted"> · {resp.telefone}</span>}<button className="ib" aria-label="Trocar responsável" onClick={() => set("responsavel_id")(null)}><X size={14} /></button></div>
            ) : (
              <BuscaViajante viajantes={viajantes.filter((v) => !menorDeIdade(v, dataViagem))} excluir={[initial?.id]} onPick={(v) => set("responsavel_id")(v.id)} placeholder="Busque o pai, mãe ou responsável já cadastrado" />
            )}
            <p className="note" style={{ margin: "6px 0 0" }}><Info size={14} />Na Fase 4, o checklist cobra a autorização de viagem para menores.</p>
          </div>
        )}
        <div className="sec">Emergência e cuidados (opcional)</div>
        <Fld label="Contato de emergência"><Inp value={f.contato_emergencia_nome} onChange={set("contato_emergencia_nome")} placeholder="Nome" /></Fld>
        <Fld label="Telefone de emergência"><Inp value={f.contato_emergencia_tel} onChange={set("contato_emergencia_tel")} inputMode="tel" /></Fld>
        <Fld label="Restrição alimentar"><Inp value={f.restricao_alimentar} onChange={set("restricao_alimentar")} placeholder="Ex.: vegetariano, sem glúten" /></Fld>
        <Fld label="Acessibilidade" full><Inp value={f.acessibilidade} onChange={set("acessibilidade")} placeholder="Ex.: cadeirante, precisa de poltrona na frente" /></Fld>
        <Fld label="Observações" full><Ta value={f.observacoes} onChange={set("observacoes")} /></Fld>
        <div className="full">
          {initial?.id ? (
            <p className="note" style={{ margin: 0 }}><ShieldCheck size={14} />Consentimento LGPD registrado em {fdate(String(initial.lgpd_consentido_em || "").slice(0, 10))}.</p>
          ) : (
            <label className={`lgpd ${err.lgpd ? "err" : ""}`}><input type="checkbox" checked={lgpd} onChange={(e) => setLgpd(e.target.checked)} /><span>{TEXTO_LGPD}</span></label>
          )}
          {err.lgpd && <div style={{ fontSize: 12, color: "#B33A36", marginTop: 4 }}>{err.lgpd}</div>}
        </div>
      </div>
    </>
  );
  return <Modal title={titulo || (initial?.id ? "Editar viajante" : "Novo viajante")} wide onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy} onClick={ok}>{busy ? "Salvando…" : "Salvar"}</button></>}>{corpo}</Modal>;
}

// ---------- Aba Viajantes ----------
export default function Viajantes({ ag, dono, toast, ask }) {
  const [lista, setLista] = useState(null);
  const [hist, setHist] = useState([]);
  const [excursoes, setExcursoes] = useState([]);
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState("todos");
  const [edit, setEdit] = useState(null);
  const [ver, setVer] = useState(null);
  const [divulgar, setDivulgar] = useState(false);
  const pode = ["dono", "vendedor"].includes(ag.papel);
  const carregar = async () => {
    try {
      const [v, h, e] = await Promise.all([db.listarViajantes(ag.id), db.historicoVendas(ag.id), db.listarExcursoes(ag.id)]);
      setLista(v); setHist(h); setExcursoes(e);
    } catch (x) { toast(db.msgErro(x), "err"); setLista([]); }
  };
  useEffect(() => { carregar(); }, [ag.id]); // eslint-disable-line

  const viagens = useMemo(() => {
    const m = {};
    for (const s of hist) if (ATIVA(s)) (m[s.viajante_id] ||= []).push(s);
    return m;
  }, [hist]);
  if (lista === null) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando viajantes…</p></div>;
  const E = Object.fromEntries(excursoes.map((e) => [e.id, e]));
  const ativos = lista.filter((v) => !v.anonimizado_em);
  const vis = ativos.filter((v) => casaBusca(v, q)).filter((v) =>
    filtro === "recorrentes" ? (viagens[v.id]?.length || 0) >= 2 : filtro === "pendentes" ? pendenciasCadastro(v).length > 0 : filtro === "novidades" ? v.aceita_novidades : true);
  const recorrentes = ativos.filter((v) => (viagens[v.id]?.length || 0) >= 2).length;
  const pendentes = ativos.filter((v) => pendenciasCadastro(v).length > 0).length;
  const novidades = ativos.filter((v) => v.aceita_novidades);

  return (
    <>
      <div className="strip kpis3">
        <div><div className="kl"><Users size={14} />Viajantes</div><div className="kv">{ativos.length}</div><div className="kh">na base da agência</div></div>
        <div><div className="kl"><Repeat size={14} />Clientes recorrentes</div><div className="kv">{recorrentes}</div><div className="kh">2 viagens ou mais</div></div>
        <div><div className="kl"><AlertTriangle size={14} />Cadastro incompleto</div><div className="kv" style={{ color: pendentes ? "var(--orange, #C77A12)" : undefined }}>{pendentes}</div><div className="kh">faltam dados para o seguro</div></div>
      </div>
      <div className="row between toolbar">
        <div className="row" style={{ flex: 1, minWidth: 0 }}>
          <div className="search" style={{ flex: 1, minWidth: 200, maxWidth: 420 }}><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome, CPF, telefone ou e-mail" aria-label="Buscar viajante" /></div>
          <div className="tabs">{[["todos", "Todos"], ["recorrentes", "Recorrentes"], ["novidades", `Aceitam novidades (${novidades.length})`], ["pendentes", "Cadastro incompleto"]].map(([k, l]) => <button key={k} className={filtro === k ? "on" : ""} onClick={() => setFiltro(k)}>{l}</button>)}</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {pode && novidades.length > 0 && <button className="btn" onClick={() => setDivulgar(true)}><Megaphone size={15} />Divulgar excursão</button>}
          {pode && <button className="btn pri" onClick={() => setEdit({ agencia_id: ag.id })}><Plus size={16} />Novo viajante</button>}
        </div>
      </div>
      {!vis.length ? (
        <div className="card"><Empty icon={Users} title={ativos.length ? "Ninguém encontrado" : "Nenhum viajante ainda"} text={ativos.length ? "Tente outro nome, CPF ou telefone." : "Os viajantes cadastrados nas vendas aparecem aqui, com o histórico de viagens de cada um."} /></div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="vlist">
            {vis.map((v) => {
              const pend = pendenciasCadastro(v); const n = viagens[v.id]?.length || 0;
              return (
                <button key={v.id} className="vitem" onClick={() => setVer(v)}>
                  <div className="avatar">{v.nome_completo.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase()}</div>
                  <div style={{ minWidth: 0 }}>
                    <b>{v.nome_completo}</b>
                    <div className="muted" style={{ fontSize: 12.5 }}>{[v.cpf ? formatarCpf(v.cpf) : null, v.telefone, v.data_nascimento ? `${idade(v.data_nascimento)} anos` : null].filter(Boolean).join(" · ") || "sem dados de contato"}</div>
                  </div>
                  <div className="vtags">
                    {n >= 2 && <span className="badge b-green"><Repeat size={11} /> {n} viagens</span>}
                    {n === 1 && <span className="badge">1 viagem</span>}
                    {pend.length > 0 && <span className="badge b-orange" title={`Falta: ${pend.join(", ")}`}>Falta {pend.length === 1 ? pend[0] : `${pend.length} dados`}</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {ver && <ViajanteDetalhe v={lista.find((x) => x.id === ver.id) || ver} lista={lista} vendas={(hist || []).filter((s) => s.viajante_id === ver.id)} E={E} pode={pode} dono={dono} ask={ask} toast={toast}
        onClose={() => setVer(null)} onEdit={() => { setEdit(lista.find((x) => x.id === ver.id)); setVer(null); }} recarregar={carregar} />}
      {divulgar && <Divulgar ag={ag} pessoas={novidades} excursoes={excursoes} toast={toast} onClose={() => setDivulgar(false)} />}
      {edit && <ViajanteForm initial={edit} viajantes={lista} onClose={() => setEdit(null)} onSave={async (row) => { await db.salvar("viajantes", row); setEdit(null); toast("Viajante salvo"); await carregar(); }} />}
    </>
  );
}

function ViajanteDetalhe({ v, lista, vendas, E, pode, dono, ask, toast, onClose, onEdit, recarregar }) {
  const pend = pendenciasCadastro(v);
  const resp = lista.find((x) => x.id === v.responsavel_id);
  const dependentes = lista.filter((x) => x.responsavel_id === v.id);
  const ordenadas = [...vendas].sort((a, b) => String(E[b.excursao_id]?.data_ida || "").localeCompare(String(E[a.excursao_id]?.data_ida || "")));
  const ativas = vendas.filter(ATIVA);
  const linha = (k, val) => (val ? <div className="dl"><span>{k}</span><b>{val}</b></div> : null);
  return (
    <Modal title={v.nome_completo} wide onClose={onClose} footer={<>
      {dono && <button className="btn danger" style={{ marginRight: "auto" }} onClick={() => ask({
        title: vendas.length ? "Apagar dados pessoais?" : "Excluir viajante?",
        message: vendas.length ? "O viajante tem vendas registradas. Os dados pessoais (nome, CPF, contatos) serão apagados e as vendas continuam no histórico financeiro como “Viajante removido”. Não dá para desfazer." : "O cadastro será excluído. Não dá para desfazer.",
        cta: vendas.length ? "Apagar dados" : "Excluir", danger: true,
        onConfirm: async () => { try { if (vendas.length) await db.anonimizarViajante(v.id); else await db.excluir("viajantes", v.id); toast(vendas.length ? "Dados pessoais apagados" : "Viajante excluído"); onClose(); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } },
      })}>{vendas.length ? <><UserX size={15} />Apagar dados pessoais (LGPD)</> : <><Trash2 size={15} />Excluir</>}</button>}
      <button className="btn" onClick={onClose}>Fechar</button>
      {pode && <button className="btn pri" onClick={onEdit}><Pencil size={15} />Editar</button>}
    </>}>
      {pend.length > 0 && <div className="alert orange" style={{ marginBottom: 14 }}><AlertTriangle size={16} /><span>Falta para o seguro: {pend.join(", ")}.</span></div>}
      <div className="grid g2" style={{ gap: 18, alignItems: "start" }}>
        <div>
          {linha("CPF", v.cpf && formatarCpf(v.cpf))}
          {linha("Nascimento", v.data_nascimento && `${fdate(v.data_nascimento)} (${idade(v.data_nascimento)} anos)`)}
          {linha("Telefone", v.telefone && <a href={`https://wa.me/55${soDigitos(v.telefone).replace(/^55/, "")}`} target="_blank" rel="noreferrer"><Phone size={12} /> {v.telefone}</a>)}
          {linha("E-mail", v.email && <a href={`mailto:${v.email}`}><Mail size={12} /> {v.email}</a>)}
          {linha("RG", v.rg)}
          {linha("Responsável", resp?.nome_completo)}
          {linha("Dependentes", dependentes.map((d) => d.nome_completo).join(", "))}
          {linha("Emergência", [v.contato_emergencia_nome, v.contato_emergencia_tel].filter(Boolean).join(" · "))}
          {linha("Restrição alimentar", v.restricao_alimentar)}
          {pode && !v.anonimizado_em && <div style={{ margin: "10px 0" }}><Toggle checked={v.aceita_novidades} onChange={async (x) => { try { await db.marcarNovidades(v.id, x); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } }} label="Autorizou receber novidades pelo WhatsApp" /></div>}
          {linha("Acessibilidade", v.acessibilidade)}
          {linha("Observações", v.observacoes)}
          <p className="note" style={{ marginTop: 10 }}><ShieldCheck size={14} />Consentimento LGPD em {fdate(String(v.lgpd_consentido_em || "").slice(0, 10))}{v.origem === "pagina_publica" ? " (pela página pública)" : ""}.</p>
        </div>
        <div>
          <div className="sec" style={{ marginTop: 0 }}>Histórico de viagens · {ativas.length} {ativas.length === 1 ? "viagem" : "viagens"}{ativas.length ? ` · ${brl(ativas.reduce((a, s) => a + Number(s.valor_final || 0), 0))}` : ""}</div>
          {!ordenadas.length ? <p className="muted" style={{ fontSize: 13 }}>Ainda não viajou com a agência.</p> : ordenadas.map((s) => (
            <div key={s.id} className="itin-row" style={{ gridTemplateColumns: "1fr auto" }}>
              <div><b>{E[s.excursao_id]?.titulo || "Excursão"}</b><div className="muted" style={{ fontSize: 12.5 }}>{E[s.excursao_id]?.data_ida ? fdate(E[s.excursao_id].data_ida) : "sem data"} · {brl(s.valor_final)}</div></div>
              <span className={`badge ${STATUS_VENDA_COR[s.status]}`}>{STATUS_LABEL[s.status]}</span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}

// ---------- Divulgação para quem aceitou receber novidades ----------
function Divulgar({ ag, pessoas, excursoes, toast, onClose }) {
  const abertas = excursoes.filter((e) => ["vendas_abertas", "confirmada"].includes(e.status) && (!e.data_ida || e.data_ida >= new Date().toISOString().slice(0, 10)));
  const [exId, setExId] = useState(abertas[0]?.id || "");
  const [enviados, setEnviados] = useState({});
  const e = abertas.find((x) => x.id === exId);
  const url = e?.publicada && ag.slug && e.slug ? db.urlPublica(ag.slug, e.slug) : null;
  const baixar = () => {
    const linhas = [["Nome", "Telefone", "E-mail"], ...pessoas.map((p) => [p.nome_completo, p.telefone || "", p.email || ""])];
    const csv = "\ufeff" + linhas.map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "clientes-aceitam-novidades.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <Modal title="Divulgar excursão" wide onClose={onClose} footer={<><button className="btn" style={{ marginRight: "auto" }} onClick={baixar}><Download size={15} />Baixar contatos (CSV)</button><button className="btn pri" onClick={onClose}>Concluir</button></>}>
      <p className="muted" style={{ marginTop: 0, fontSize: 13.5 }}>Só aparecem os {pessoas.length} clientes que autorizaram receber novidades (no portal, depois da viagem, ou registrado por você). Cada mensagem abre no WhatsApp para você enviar; a mensagem já traz a opção de responder SAIR.</p>
      {!abertas.length ? <div className="alert orange"><AlertTriangle size={16} />Nenhuma excursão com vendas abertas para divulgar.</div> : <>
        <Fld label="Excursão" full><Sel value={exId} onChange={setExId} opts={abertas.map((x) => [x.id, `${x.titulo}${x.data_ida ? ` · ${fdate(x.data_ida)}` : ""}`])} /></Fld>
        {!url && <p className="note" style={{ color: "#93600E" }}><AlertTriangle size={14} />Esta excursão não tem página pública no ar: a mensagem vai sem link de reserva.</p>}
        <div className="vlist" style={{ marginTop: 10, maxHeight: 360, overflow: "auto" }}>{pessoas.map((p) => {
          const link = e ? linkWhats(p.telefone, mensagemDivulgacao({ agencia: ag, excursao: e, nome: p.nome_completo, paginaUrl: url })) : null;
          return <div key={p.id} className="vitem static"><div className="avatar">{p.nome_completo.split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase()}</div>
            <div style={{ minWidth: 0 }}><b>{p.nome_completo}</b><div className="muted" style={{ fontSize: 12 }}>{p.telefone || "sem telefone"}</div></div>
            {link ? <a className={`btn sm ${enviados[p.id] ? "" : "pri"}`} href={link} target="_blank" rel="noreferrer" onClick={() => setEnviados((m) => ({ ...m, [p.id]: true }))}><MessageCircle size={14} />{enviados[p.id] ? "Aberto" : "Enviar"}</a> : <span className="muted" style={{ fontSize: 12 }}>sem WhatsApp</span>}</div>;
        })}</div>
      </>}
    </Modal>
  );
}
