// Aba Day use de Cotações e comparativo: cadastro com fotos, estrutura e cardápio,
// e o ranking dos melhores lugares para os dias de day use planejados.
import React, { useMemo, useRef, useState } from "react";
import {
  Plus, Sun, Pencil, Trash2, Copy, Eye, Heart, Camera, X, Info, AlertTriangle, Check, Utensils, BadgePercent, Sparkles, MapPin, ExternalLink, Wallet, CalendarDays,
} from "lucide-react";
import { Fld, Inp, Sel, Ta, Money, Modal, Empty } from "./ui";
import { brl, uid, num, todayISO } from "../lib/format";
import { ESTRUTURA, CONSUMO, CRITERIOS_DAYUSE, rankingDayUse, sugestaoDias, resumoConsumo, comprimirFoto, custoDayUse } from "../lib/dayuse";
import { tabelasFaltando } from "../lib/storage";

const NOTAS = [["", "Sem avaliação"], ["1", "1 — fraco"], ["2", "2"], ["3", "3 — razoável"], ["4", "4"], ["5", "5 — excelente"]];
const TRI = [["", "Não informado"], ["sim", "Sim"], ["nao", "Não"]];

export default function DayUsePage({ s, trip, update, withLog, toast, ask, canPlan }) {
  const [edit, setEdit] = useState(null);
  const [ver, setVer] = useState(null);
  const lista = useMemo(() => (s.dayuses || []).filter((d) => d.tripId === trip.id), [s.dayuses, trip.id]);
  const programas = s.programs || [];
  const ranking = useMemo(() => rankingDayUse(lista, trip, programas), [lista, trip, programas]);
  const dias = Math.max(0, Number(trip.dayUseDays) || 0);
  const sug = sugestaoDias(ranking, dias);
  const naSugestao = new Set(sug.escolhidos.map((r) => r.d.id));
  const pos = Object.fromEntries(ranking.map((r, i) => [r.d.id, i + 1]));
  const faltaTabela = tabelasFaltando.has("dayuses");

  const setDias = (n) => update((st) => ({ ...st, trips: st.trips.map((t) => (t.id === trip.id ? { ...t, dayUseDays: Math.max(0, Math.min(30, Number(n) || 0)) } : t)) }));
  const salvar = (f) => {
    if (f.id) update((st) => withLog({ ...st, dayuses: (st.dayuses || []).map((x) => (x.id === f.id ? { ...x, ...f } : x)) }, trip.id, `Day use editado: ${f.name}`));
    else update((st) => withLog({ ...st, dayuses: [...(st.dayuses || []), { ...f, id: uid(), tripId: trip.id, createdAt: new Date().toISOString() }] }, trip.id, `Day use cadastrado: ${f.name}`));
    toast(f.id ? "Day use atualizado" : "Day use cadastrado"); setEdit(null);
  };
  const excluir = (d) => ask({ title: "Excluir day use", danger: true, cta: "Excluir", message: `Excluir ${d.name}? O ranking será recalculado.`,
    onConfirm: () => { update((st) => withLog({ ...st, dayuses: (st.dayuses || []).filter((x) => x.id !== d.id) }, trip.id, `Day use excluído: ${d.name}`)); toast("Day use excluído"); } });
  const duplicar = (d) => { update((st) => ({ ...st, dayuses: [...(st.dayuses || []), { ...d, id: uid(), name: `${d.name} (cópia)`, favorite: false, demo: false, createdAt: new Date().toISOString() }] })); toast("Day use duplicado"); };
  const favoritar = (d) => update((st) => ({ ...st, dayuses: (st.dayuses || []).map((x) => (x.id === d.id ? { ...x, favorite: !x.favorite } : x)) }));
  const levarAoPlanejamento = () => {
    const desc = `Day use (${sug.escolhidos.length} ${sug.escolhidos.length === 1 ? "dia" : "dias"})`;
    const notas = `Sugestão do ranking: ${sug.escolhidos.map((r) => `${r.d.name} (${brl(r.c.gastoDia)})`).join(", ")}.${sug.incluiComida ? " Inclui a comida estimada pelo cardápio." : ""}`;
    update((st) => {
      const atual = st.items.find((i) => i.tripId === trip.id && i.dayUse);
      const items = atual ? st.items.map((i) => (i.id === atual.id ? { ...i, description: desc, estimated: sug.total, notes: notas } : i))
        : [...st.items, { id: uid(), tripId: trip.id, description: desc, category: "Passeios e excursões", estimated: sug.total, contracted: "", dueDate: "", method: "", responsible: "", notes: notas, dayUse: true, createdAt: new Date().toISOString() }];
      return withLog({ ...st, items }, trip.id, `Day use no planejamento: ${brl(sug.total)}`);
    });
    toast("Valor do day use levado ao Planejamento");
  };

  return (
    <div className="grid" style={{ gap: 16 }}>
      {faltaTabela && <div className="alert orange"><AlertTriangle size={16} /><span>Os day uses ainda não estão sendo salvos na nuvem. Peça a quem administra o app para executar o script <b>supabase/010_day_use.sql</b> no Supabase; até lá, o que for cadastrado aqui some ao recarregar.</span></div>}

      <div className="card du-plano">
        <div className="du-dias">
          <span className="du-ic"><CalendarDays size={20} /></span>
          <div><b>Quantos dias de day use vocês planejam?</b><p className="muted">O ranking indica os melhores lugares, um para cada dia, sem repetir.</p></div>
          <div className="du-chips" role="group" aria-label="Dias de day use">
            {[1, 2, 3, 4, 5].map((n) => <button key={n} className={`chip ${dias === n ? "on" : ""}`} aria-pressed={dias === n} disabled={!canPlan} onClick={() => setDias(dias === n ? 0 : n)}>{n}</button>)}
            <Inp type="number" min="0" max="30" value={dias > 5 ? dias : ""} onChange={(v) => setDias(v)} placeholder="6+" aria-label="Outro número de dias" style={{ width: 70 }} disabled={!canPlan} />
          </div>
        </div>
        {dias > 0 && <div className="du-sug">
          {!sug.escolhidos.length ? <p className="muted" style={{ margin: 0 }}>Cadastre os day uses com o valor por pessoa para ver a sugestão.</p> : <>
            <div className="du-sug-l">{sug.escolhidos.map((r, i) => <span key={r.d.id} className="du-pill"><b>Dia {i + 1}</b>{r.d.name}<em>{brl(r.c.gastoDia)}</em></span>)}</div>
            <div className="du-sug-t"><small>Total previsto para o grupo ({trip.adults || 0} adulto(s){Number(trip.children) ? `, ${trip.children} criança(s)` : ""})</small><b>{brl(sug.total)}</b>
              <small>{sug.incluiComida ? "entradas + comida estimada pelo cardápio, já descontada a consumação" : "entradas do grupo"}</small></div>
            {canPlan && <button className="btn sm" onClick={levarAoPlanejamento}><Wallet size={14} />Levar ao Planejamento</button>}
          </>}
          {sug.faltam > 0 && sug.escolhidos.length > 0 && <p className="note" style={{ margin: "8px 0 0" }}><Info size={14} />Faltam {sug.faltam} day use(s) com valor informado para completar {dias} dias.</p>}
        </div>}
      </div>

      <div className="row between">
        <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>Nota de 0 a 100: custo do grupo (35%), estrutura (25%), cardápio (15%), clubes (10%) e sua avaliação (15%). Sem a informação, o critério sai da conta.</p>
        {canPlan && <button className="btn pri" onClick={() => setEdit({})}><Plus size={16} />Novo day use</button>}
      </div>

      {!lista.length ? <div className="card"><Empty icon={Sun} title="Nenhum day use ainda" text="Cadastre os day uses que vocês estão pensando em visitar: valor por pessoa, se vira consumação, estrutura, cardápio, clubes aceitos e fotos.">
        {canPlan && <button className="btn pri" onClick={() => setEdit({})}><Plus size={16} />Cadastrar day use</button>}</Empty></div> : (
        <div className="du-grid">{ranking.map((r) => {
          const d = r.d;
          return (
            <article key={d.id} className={`du-card ${naSugestao.has(d.id) ? "sug" : ""}`}>
              <div className="du-foto" onClick={() => setVer(r)} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && setVer(r)} aria-label={`Ver ${d.name}`}>
                {d.photos?.[0] ? <img src={d.photos[0]} alt={d.name} /> : <span><Sun size={30} /></span>}
                <div className="du-nota">{r.nota != null ? <><b>{Math.round(r.nota)}</b><small>{pos[d.id]}º</small></> : <small>sem nota</small>}</div>
                {naSugestao.has(d.id) && <div className="du-tag"><Sparkles size={12} />Sugerido</div>}
              </div>
              <div className="du-body">
                <div className="row between" style={{ flexWrap: "nowrap", gap: 6 }}>
                  <h4>{d.name}</h4>
                  <button className="ib" style={{ width: 26, height: 26, flex: "none" }} disabled={!canPlan} onClick={() => favoritar(d)} aria-label={d.favorite ? "Remover dos favoritos" : "Favoritar"}><Heart size={14} color={d.favorite ? "#D9534F" : "#9DB3BB"} fill={d.favorite ? "#D9534F" : "none"} /></button>
                </div>
                {d.city && <div className="muted du-cid"><MapPin size={12} />{d.city}</div>}
                <div className="du-preco"><b>{num(d.adultPrice) != null ? brl(num(d.adultPrice)) : "—"}</b><span> por adulto</span>
                  {num(d.childPrice) != null && <span className="muted"> · criança {brl(num(d.childPrice))}</span>}</div>
                <div className="du-badges">
                  {d.consumo && <span className={`badge ${d.consumo === "nao" ? "" : "b-green"}`}>{resumoConsumo(d)}</span>}
                  {d.acceptsClubs === "sim" && <span className="badge b-blue"><BadgePercent size={11} /> {clubesNomes(d, s.programs) || "Aceita clubes"}</span>}
                  {d.acceptsClubs === "nao" && <span className="badge">Não aceita clubes</span>}
                </div>
                {(d.features || []).length > 0 && <div className="du-feat">{d.features.slice(0, 5).join(" · ")}{d.features.length > 5 ? ` +${d.features.length - 5}` : ""}</div>}
                <div className="du-custo"><span>Grupo no dia</span><b>{brl(r.c.gastoDia)}</b></div>
                <div className="du-acoes">
                  <button className="btn sm" onClick={() => setVer(r)}><Eye size={14} />Detalhes</button>
                  {canPlan && <><button className="ib" aria-label="Editar" onClick={() => setEdit(d)}><Pencil size={15} /></button>
                    <button className="ib" aria-label="Duplicar" onClick={() => duplicar(d)}><Copy size={15} /></button>
                    <button className="ib dng" aria-label="Excluir" onClick={() => excluir(d)}><Trash2 size={15} /></button></>}
                </div>
              </div>
            </article>
          );
        })}</div>
      )}
      {edit && <DayUseForm initial={edit} trip={trip} programas={programas} onSave={salvar} onClose={() => setEdit(null)} toast={toast} />}
      {ver && <DayUseDetalhe r={ver} trip={trip} programas={programas} onClose={() => setVer(null)} />}
    </div>
  );
}

const clubesNomes = (d, programas = []) => (d.clubs || []).map((id) => programas.find((p) => p.id === id)?.name).filter(Boolean).join(", ");

function DayUseForm({ initial, trip, programas, onSave, onClose, toast }) {
  const [f, setF] = useState(() => ({ name: "", city: "", contact: "", site: "", date: todayISO(), hours: "", adultPrice: "", childPrice: "", childPriceUntil: "", childFreeUntil: "", consumo: "", consumoValor: "", consumoNotes: "", features: [], featuresOther: "", menu: [], acceptsClubs: "", clubs: [], clubNotes: "", photos: [], rating: "", notes: "", favorite: false, ...initial }));
  const [aba, setAba] = useState("local");
  const [e, setE] = useState({});
  const arquivo = useRef(null);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (k, v) => setF((p) => ({ ...p, [k]: (p[k] || []).includes(v) ? p[k].filter((x) => x !== v) : [...(p[k] || []), v] }));
  const prato = (i, k, v) => setF((p) => ({ ...p, menu: p.menu.map((m, j) => (j === i ? { ...m, [k]: v } : m)) }));
  const previa = custoDayUse(f, trip);
  const enviarFoto = async (ev) => {
    const files = [...(ev.target.files || [])].slice(0, 2 - (f.photos || []).length);
    ev.target.value = "";
    for (const file of files) {
      try { const url = await comprimirFoto(file); setF((p) => ({ ...p, photos: [...(p.photos || []), url].slice(0, 2) })); }
      catch (err) { toast(err.message, "err"); }
    }
  };
  const submit = () => {
    const x = {};
    if (!String(f.name).trim()) x.name = "Informe o nome do lugar.";
    if (!(num(f.adultPrice) >= 0) || f.adultPrice === "") x.adultPrice = "Informe o valor por adulto (pode ser zero).";
    if (f.consumo === "parcial" && !(num(f.consumoValor) > 0)) x.consumoValor = "Informe quanto vira consumação por pessoa.";
    setE(x);
    if (Object.keys(x).length) { setAba("local"); return; }
    onSave({ ...f, name: f.name.trim(), menu: (f.menu || []).filter((m) => String(m.dish || "").trim() || num(m.price)) });
  };
  const ABAS = [["local", "Local e valores"], ["estrutura", "Estrutura e clubes"], ["cardapio", `Cardápio${f.menu?.length ? ` (${f.menu.length})` : ""}`], ["fotos", "Fotos e avaliação"]];
  return (
    <Modal wide title={initial?.id ? "Editar day use" : "Novo day use"} onClose={onClose} footer={<>
      <span className="muted" style={{ marginRight: "auto", fontSize: 12.5, alignSelf: "center" }}>Grupo no dia: <b>{brl(previa.gastoDia)}</b>{previa.credito ? ` (${brl(previa.credito)} voltam em consumação)` : ""}</span>
      <button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" onClick={submit}><Check size={16} />Salvar day use</button></>}>
      <div className="tabs" style={{ marginBottom: 18 }}>{ABAS.map(([k, l]) => <button key={k} className={aba === k ? "on" : ""} onClick={() => setAba(k)}>{l}</button>)}</div>
      {aba === "local" && <div className="form form3">
        <Fld label="Nome do lugar" err={e.name}><Inp value={f.name} onChange={(v) => set("name", v)} placeholder="Ex.: Hotel Praia Azul" autoFocus /></Fld>
        <Fld label="Cidade ou praia"><Inp value={f.city} onChange={(v) => set("city", v)} placeholder="Ex.: Maragogi" /></Fld>
        <Fld label="Horário"><Inp value={f.hours} onChange={(v) => set("hours", v)} placeholder="Ex.: 9h às 17h" /></Fld>
        <Fld label="WhatsApp ou telefone"><Inp value={f.contact} onChange={(v) => set("contact", v)} /></Fld>
        <Fld label="Site ou Instagram"><Inp value={f.site} onChange={(v) => set("site", v)} placeholder="https://" /></Fld>
        <Fld label="Data da cotação"><Inp type="date" value={f.date} onChange={(v) => set("date", v)} /></Fld>
        <div className="sec">Valor por pessoa</div>
        <Fld label="Adulto" err={e.adultPrice}><Money value={f.adultPrice} onChange={(v) => set("adultPrice", v)} /></Fld>
        <Fld label="Criança" hint="Deixe vazio se paga como adulto"><Money value={f.childPrice} onChange={(v) => set("childPrice", v)} /></Fld>
        <Fld label="Preço de criança até" hint="Idade; padrão 12 anos"><Inp type="number" min="0" max="17" value={f.childPriceUntil} onChange={(v) => set("childPriceUntil", v)} placeholder="12" /></Fld>
        <Fld label="Crianças não pagam até" hint="Idade; vazio = todas pagam"><Inp type="number" min="0" max="17" value={f.childFreeUntil} onChange={(v) => set("childFreeUntil", v)} placeholder="Ex.: 5" /></Fld>
        <div className="sec">Consumação</div>
        <Fld label="O valor vira consumação?"><Sel value={f.consumo} onChange={(v) => set("consumo", v)} opts={CONSUMO} /></Fld>
        {f.consumo === "parcial" && <Fld label="Quanto vira consumação" err={e.consumoValor} hint="Por pessoa pagante"><Money value={f.consumoValor} onChange={(v) => set("consumoValor", v)} /></Fld>}
        <Fld label="Regras da consumação" full><Inp value={f.consumoNotes} onChange={(v) => set("consumoNotes", v)} placeholder="Ex.: vale em comida e bebida, não acumula para o dia seguinte" /></Fld>
        <div className="note full"><Info size={14} />Para o seu grupo ({previa.pessoas} pessoa(s), {previa.pagantes} pagante(s)): entrada de {brl(previa.entrada)}{previa.credito ? `, com ${brl(previa.credito)} em consumação` : ""}.</div>
      </div>}
      {aba === "estrutura" && <div className="form">
        <Fld label="O que o day use oferece" full><div className="row" style={{ gap: 6 }}>{ESTRUTURA.map((x) => { const on = (f.features || []).includes(x); return <button type="button" key={x} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggle("features", x)}>{x}</button>; })}</div></Fld>
        <Fld label="Outras características" full><Inp value={f.featuresOther} onChange={(v) => set("featuresOther", v)} placeholder="Ex.: caiaque, quadra de areia, passeio de buggy incluso" /></Fld>
        <div className="sec">Clubes de benefícios</div>
        <Fld label="Aceita clubes de benefícios?"><Sel value={f.acceptsClubs} onChange={(v) => set("acceptsClubs", v)} opts={TRI} /></Fld>
        {f.acceptsClubs === "sim" && <Fld label="Quais dos seus clubes são aceitos" full hint={programas.length ? "A nota sobe quando o lugar aceita um clube que você tem" : "Cadastre seus clubes em Benefícios e fidelidade"}>
          <div className="row" style={{ gap: 6 }}>{programas.length ? programas.map((p) => { const on = (f.clubs || []).includes(p.id); return <button type="button" key={p.id} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => toggle("clubs", p.id)}>{p.name}</button>; }) : <span className="muted" style={{ fontSize: 13 }}>Nenhum clube cadastrado.</span>}</div></Fld>}
        {f.acceptsClubs === "sim" && <Fld label="Como funciona o benefício" full><Inp value={f.clubNotes} onChange={(v) => set("clubNotes", v)} placeholder="Ex.: 2x1 no prato principal de segunda a sexta" /></Fld>}
      </div>}
      {aba === "cardapio" && <div>
        <p className="muted" style={{ marginTop: 0, fontSize: 13.5 }}>Anote alguns pratos e valores. A média por pessoa entra no ranking e na estimativa de quanto o grupo gasta no dia.</p>
        <div className="du-menu">
          <div className="du-menu-h"><span>Prato ou bebida</span><span>Valor</span><span>Serve</span><span /></div>
          {(f.menu || []).map((m, i) => <div key={i} className="du-menu-l">
            <Inp value={m.dish} onChange={(v) => prato(i, "dish", v)} placeholder="Ex.: Peixe com pirão" aria-label="Prato" />
            <Money value={m.price} onChange={(v) => prato(i, "price", v)} aria-label="Valor" />
            <Sel value={String(m.serves || 1)} onChange={(v) => prato(i, "serves", Number(v))} opts={[["1", "1 pessoa"], ["2", "2 pessoas"], ["3", "3 pessoas"], ["4", "4 pessoas"]]} aria-label="Serve quantas pessoas" />
            <button className="ib dng" aria-label="Remover prato" onClick={() => set("menu", f.menu.filter((_, j) => j !== i))}><X size={15} /></button>
          </div>)}
        </div>
        <button className="btn sm" style={{ marginTop: 10 }} onClick={() => set("menu", [...(f.menu || []), { dish: "", price: "", serves: 1 }])}><Plus size={14} />Adicionar prato</button>
        {previa.media != null && <p className="note"><Utensils size={14} />Média de {brl(previa.media)} por pessoa. Para o grupo, cerca de {brl(previa.comida)} no dia (crianças até 10 anos contam meia porção).</p>}
      </div>}
      {aba === "fotos" && <div className="form">
        <Fld label="Fotos (até 2)" full hint="As fotos são reduzidas para caber na cotação.">
          <div className="du-fotos">
            {(f.photos || []).map((p, i) => <div key={i} className="du-fotos-i"><img src={p} alt={`Foto ${i + 1}`} /><button className="ib" aria-label="Remover foto" onClick={() => set("photos", f.photos.filter((_, j) => j !== i))}><X size={14} /></button></div>)}
            {(f.photos || []).length < 2 && <button type="button" className="du-fotos-add" onClick={() => arquivo.current?.click()}><Camera size={22} /><span>Adicionar foto</span></button>}
            <input ref={arquivo} type="file" accept="image/*" multiple hidden onChange={enviarFoto} />
          </div>
        </Fld>
        <Fld label="Sua avaliação"><Sel value={String(f.rating ?? "")} onChange={(v) => set("rating", v === "" ? "" : Number(v))} opts={NOTAS} /></Fld>
        <Fld label="Observações" full><Ta value={f.notes} onChange={(v) => set("notes", v)} placeholder="Ex.: precisa reservar com 2 dias de antecedência" /></Fld>
      </div>}
    </Modal>
  );
}

function DayUseDetalhe({ r, trip, programas, onClose }) {
  const { d, c } = r;
  const Linha = ({ l, v }) => (v === "" || v == null ? null : <div className="du-lin"><span className="muted">{l}</span><span>{v}</span></div>);
  return (
    <Modal wide title={d.name} onClose={onClose}>
      {(d.photos || []).length > 0 && <div className="du-galeria">{d.photos.map((p, i) => <img key={i} src={p} alt={`${d.name}, foto ${i + 1}`} />)}</div>}
      <div className="grid g2" style={{ gap: 20 }}>
        <div>
          <h3 className="du-h">Valores para o seu grupo</h3>
          <Linha l="Adulto" v={num(d.adultPrice) != null ? brl(num(d.adultPrice)) : ""} />
          <Linha l="Criança" v={num(d.childPrice) != null ? `${brl(num(d.childPrice))} até ${d.childPriceUntil || 12} anos` : ""} />
          <Linha l="Não pagam" v={d.childFreeUntil !== "" && d.childFreeUntil != null ? `crianças até ${d.childFreeUntil} anos` : ""} />
          <Linha l={`Entrada do grupo (${c.pagantes} pagante(s))`} v={brl(c.entrada)} />
          <Linha l="Consumação" v={d.consumo ? `${resumoConsumo(d)}${c.credito ? ` (${brl(c.credito)})` : ""}` : ""} />
          <Linha l="Comida estimada" v={c.comida != null ? brl(c.comida) : ""} />
          <Linha l="Grupo no dia" v={<b>{brl(c.gastoDia)}</b>} />
          {d.consumoNotes && <p className="muted" style={{ fontSize: 13 }}>{d.consumoNotes}</p>}
          <h3 className="du-h">Contato</h3>
          <Linha l="Cidade" v={d.city} /><Linha l="Horário" v={d.hours} /><Linha l="Contato" v={d.contact} />
          <Linha l="Site" v={d.site ? <a href={d.site} target="_blank" rel="noreferrer" style={{ color: "var(--ocean)" }}>Abrir <ExternalLink size={12} /></a> : ""} />
          {d.notes && <p className="muted" style={{ fontSize: 13 }}>{d.notes}</p>}
        </div>
        <div>
          <h3 className="du-h">Estrutura</h3>
          <div className="du-feat" style={{ fontSize: 13.5 }}>{[...(d.features || []), d.featuresOther].filter(Boolean).join(" · ") || "Não informada"}</div>
          <h3 className="du-h">Clubes de benefícios</h3>
          <div style={{ fontSize: 13.5 }}>{d.acceptsClubs === "sim" ? `Aceita${clubesNomes(d, programas) ? `: ${clubesNomes(d, programas)}` : ""}${d.clubNotes ? `. ${d.clubNotes}` : ""}` : d.acceptsClubs === "nao" ? "Não aceita" : "Não informado"}</div>
          {(d.menu || []).length > 0 && <><h3 className="du-h">Cardápio</h3>
            <table className="tbl"><tbody>{d.menu.map((m, i) => <tr key={i}><td>{m.dish}{Number(m.serves) > 1 ? <span className="muted"> · serve {m.serves}</span> : ""}</td><td className="r">{num(m.price) ? brl(num(m.price)) : "—"}</td></tr>)}</tbody></table></>}
          <h3 className="du-h">Como a nota foi calculada</h3>
          <table className="tbl"><tbody>{CRITERIOS_DAYUSE.map(([k, l]) => <tr key={k}><td>{l}</td><td className="r">{r.p[k] != null ? Math.round(r.p[k]) : <span className="muted">sem dado</span>}</td><td className="muted" style={{ fontSize: 12 }}>{r.det[k]}</td></tr>)}</tbody></table>
        </div>
      </div>
    </Modal>
  );
}
