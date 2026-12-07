// Aba Checklist da excursão: "pronta para viajar", com itens automáticos e modelos reutilizáveis.
import React, { useMemo, useState } from "react";
import { CheckCircle2, Circle, CircleMinus, Plus, Pencil, Trash2, Sparkles, Save, ClipboardCheck, CalendarClock, Info } from "lucide-react";
import { Fld, Inp, Sel, Ta, Modal, Empty, Toggle } from "../../components/ui";
import { fdate, todayISO, diffDays } from "../../lib/format";
import * as db from "./lib/dados";
import { MODELO_PADRAO, CATEGORIAS_CHECK, statusEfetivo, progresso } from "./lib/checklist";

const CAT = Object.fromEntries(CATEGORIAS_CHECK);

export default function Checklist({ exc, ag, itens, ctx, toast, ask, recarregar }) {
  const pode = ["dono", "vendedor"].includes(ag.papel);
  const dono = ag.papel === "dono";
  const [edit, setEdit] = useState(null);
  const [criar, setCriar] = useState(false);
  const [salvarMod, setSalvarMod] = useState(false);
  const pr = useMemo(() => progresso(itens, ctx), [itens, ctx]);
  const hoje = todayISO();
  const faltam = exc.data_ida ? diffDays(hoje, exc.data_ida) : null;

  const marcar = async (item, status) => { try { await db.salvar("checklist_itens", { id: item.id, status }); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } };

  if (!itens.length) return (
    <div className="card">
      <Empty icon={ClipboardCheck} title="Checklist “pronta para viajar”" text="Uma lista do que precisa estar resolvido antes do embarque: fretamento, licença de viagem, seguro, rooming list, cadastros, autorizações de menores e pagamentos. Alguns itens o app confere sozinho.">
        {pode && <button className="btn pri" onClick={() => setCriar(true)}><Sparkles size={16} />Criar checklist</button>}
      </Empty>
      {criar && <CriarChecklist exc={exc} ag={ag} toast={toast} onClose={() => setCriar(false)} onCriado={async () => { setCriar(false); await recarregar(); }} />}
    </div>
  );

  const grupos = CATEGORIAS_CHECK.map(([k, l]) => ({ k, l, itens: itens.filter((i) => (i.categoria || "geral") === k) })).filter((g) => g.itens.length);
  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="card">
        <div className="row between" style={{ alignItems: "flex-start" }}>
          <div>
            <h3 style={{ margin: 0 }}><ClipboardCheck size={17} color="#167D9A" />Pronta para viajar?</h3>
            <p className="muted" style={{ margin: "4px 0 0", fontSize: 13 }}>{pr.ok} de {pr.total} itens concluídos{faltam != null && faltam >= 0 ? ` · viagem em ${faltam} ${faltam === 1 ? "dia" : "dias"}` : ""}</p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {pode && <button className="btn sm" onClick={() => setEdit({ excursao_id: exc.id, agencia_id: exc.agencia_id, categoria: "geral", status: "pendente", ordem: itens.length })}><Plus size={14} />Item</button>}
            {dono && <button className="btn sm" onClick={() => setSalvarMod(true)}><Save size={14} />Salvar como modelo</button>}
          </div>
        </div>
        <div className="ckbar" role="progressbar" aria-valuenow={pr.pct} aria-valuemin={0} aria-valuemax={100} aria-label="Checklist concluído">
          <div style={{ width: `${pr.pct}%`, background: pr.pct === 100 ? "var(--green)" : "var(--ocean)" }} />
        </div>
        <div className="row between" style={{ fontSize: 12.5, marginTop: 6 }}><span className="muted">“Não se aplica” não conta no total</span><b style={{ color: pr.pct === 100 ? "var(--green)" : undefined }}>{pr.pct}%{pr.pct === 100 ? " · pronta para viajar!" : ""}</b></div>
      </div>

      {grupos.map((g) => (
        <div key={g.k} className="card" style={{ padding: "6px 0" }}>
          <div className="sec" style={{ padding: "8px 18px 2px", margin: 0 }}>{g.l}</div>
          {g.itens.map((i) => {
            const st = statusEfetivo(i, ctx);
            const atrasado = st.status === "pendente" && i.prazo && i.prazo < hoje;
            return (
              <div key={i.id} className={`ckitem ck-${st.status}`}>
                <div className="ckbtns" role="group" aria-label="Situação">
                  <button className={st.status === "ok" ? "on bok" : ""} disabled={!pode || (st.auto && st.status === "ok")} title="Concluído" aria-label="Concluído" onClick={() => marcar(i, "ok")}><CheckCircle2 size={19} /></button>
                  <button className={st.status === "pendente" ? "on bpend" : ""} disabled={!pode} title="Pendente" aria-label="Pendente" onClick={() => marcar(i, "pendente")}><Circle size={19} /></button>
                  <button className={st.status === "na" ? "on bna" : ""} disabled={!pode} title="Não se aplica" aria-label="Não se aplica" onClick={() => marcar(i, "na")}><CircleMinus size={19} /></button>
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="cktit">{i.titulo}</div>
                  <div className="muted" style={{ fontSize: 12.5 }}>
                    {i.chave_auto && <span className="badge b-blue" style={{ marginRight: 6 }}>{st.auto ? "conferido pelo app" : "automático"}</span>}
                    {st.info}
                    {i.prazo && <span style={{ color: atrasado ? "var(--red)" : undefined }}>{st.info ? " · " : ""}<CalendarClock size={12} style={{ verticalAlign: -2 }} /> até {fdate(i.prazo)}</span>}
                    {i.observacao && <div style={{ whiteSpace: "pre-wrap" }}>{i.observacao}</div>}
                  </div>
                </div>
                {pode && <div className="row" style={{ gap: 2, flexWrap: "nowrap" }}>
                  <button className="ib" aria-label="Editar item" onClick={() => setEdit(i)}><Pencil size={15} /></button>
                  <button className="ib dng" aria-label="Excluir item" onClick={() => ask({ title: "Excluir item?", message: i.titulo, cta: "Excluir", danger: true, onConfirm: async () => { try { await db.excluir("checklist_itens", i.id); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } } })}><Trash2 size={15} /></button>
                </div>}
              </div>
            );
          })}
        </div>
      ))}
      <p className="note"><Info size={14} />Itens “automáticos” são conferidos pelo app: veículo e hotel marcados como fechados nas cotações, cadastros completos para o seguro, presença de menores e pagamentos quitados. Você pode marcar “não se aplica” em qualquer item.</p>

      {edit && <ItemForm initial={edit} onClose={() => setEdit(null)} onSave={async (row) => { await db.salvar("checklist_itens", row); setEdit(null); await recarregar(); }} />}
      {salvarMod && <SalvarModelo ag={ag} itens={itens} toast={toast} onClose={() => setSalvarMod(false)} />}
    </div>
  );
}

function CriarChecklist({ exc, ag, toast, onClose, onCriado }) {
  const [modelos, setModelos] = useState(null);
  const [esc, setEsc] = useState("padrao");
  const [busy, setBusy] = useState(false);
  React.useEffect(() => { db.listarModelos(ag.id).then((m) => { setModelos(m); const p = m.find((x) => x.padrao); if (p) setEsc(p.id); }).catch(() => setModelos([])); }, [ag.id]);
  const itens = esc === "padrao" ? MODELO_PADRAO : modelos?.find((m) => m.id === esc)?.itens || [];
  const criar = async () => { setBusy(true); try { await db.criarChecklist(exc, itens); toast("Checklist criado"); await onCriado(); } catch (e) { toast(db.msgErro(e), "err"); setBusy(false); } };
  return (
    <Modal title="Criar checklist" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy || !itens.length} onClick={criar}>{busy ? "Criando…" : `Criar com ${itens.length} itens`}</button></>}>
      <Fld label="Modelo" full><Sel value={esc} onChange={setEsc} opts={[["padrao", "Modelo do Férias Planejadas (recomendado)"], ...(modelos || []).map((m) => [m.id, `${m.nome}${m.padrao ? " (padrão da agência)" : ""}`])]} /></Fld>
      <ul className="cklist-prev">{itens.map((i, n) => <li key={n}>{i.titulo}{i.chave_auto && <span className="badge b-blue" style={{ marginLeft: 6 }}>automático</span>}</li>)}</ul>
      <p className="note" style={{ marginBottom: 0 }}><Info size={14} />Depois de criar, você pode incluir, editar e excluir itens à vontade.</p>
    </Modal>
  );
}

function ItemForm({ initial, onSave, onClose }) {
  const [f, setF] = useState({ titulo: "", observacao: "", prazo: "", ...initial });
  const [erro, setErro] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const ok = async () => {
    if (String(f.titulo || "").trim().length < 2) { setErro("Descreva o item."); return; }
    setBusy(true); try { await onSave({ ...f, titulo: f.titulo.trim() }); } catch (e) { setErro(db.msgErro(e)); setBusy(false); }
  };
  return (
    <Modal title={initial.id ? "Editar item" : "Novo item"} onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy} onClick={ok}>{busy ? "Salvando…" : "Salvar"}</button></>}>
      {erro && <div className="alert red" style={{ marginBottom: 12 }}>{erro}</div>}
      <div className="form">
        <Fld label="Item" full><Inp value={f.titulo} onChange={set("titulo")} placeholder="Ex.: Comprar ingressos do parque" autoFocus /></Fld>
        <Fld label="Categoria"><Sel value={f.categoria} onChange={set("categoria")} opts={CATEGORIAS_CHECK} /></Fld>
        <Fld label="Prazo" hint="Opcional"><Inp type="date" value={f.prazo || ""} onChange={set("prazo")} /></Fld>
        <Fld label="Observação" full><Ta value={f.observacao || ""} onChange={set("observacao")} /></Fld>
      </div>
    </Modal>
  );
}

function SalvarModelo({ ag, itens, toast, onClose }) {
  const [nome, setNome] = useState("Meu checklist");
  const [padrao, setPadrao] = useState(true);
  const [busy, setBusy] = useState(false);
  const salvar = async () => { setBusy(true); try { await db.salvarModelo(ag.id, nome.trim(), itens, padrao); toast("Modelo salvo. Ele aparece ao criar o checklist das próximas excursões."); onClose(); } catch (e) { toast(db.msgErro(e), "err"); setBusy(false); } };
  return (
    <Modal title="Salvar como modelo" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy || nome.trim().length < 2} onClick={salvar}>{busy ? "Salvando…" : "Salvar modelo"}</button></>}>
      <div className="form">
        <Fld label="Nome do modelo" full><Inp value={nome} onChange={setNome} /></Fld>
        <div className="full"><Toggle checked={padrao} onChange={setPadrao} label="Usar como padrão da agência" /></div>
      </div>
      <p className="note" style={{ marginBottom: 0 }}><Info size={14} />O modelo guarda os {itens.length} itens (sem situação, prazos nem observações).</p>
    </Modal>
  );
}
