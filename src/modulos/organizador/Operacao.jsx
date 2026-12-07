// Operação da excursão (Fase 5): mapa de assentos, quartos / rooming list, embarque com check-in e lista de espera.
// Recebe as vendas já carregadas pela aba "Passageiros e vendas".
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Armchair, Shuffle, BedDouble, Plus, Trash2, Download, FileText, FileSpreadsheet, ScanLine, CheckCircle2, Circle, Camera, MessageCircle, UserPlus, Info, AlertTriangle, X, Search } from "lucide-react";
import { Fld, Inp, Sel, Modal, Empty, Toggle } from "../../components/ui";
import { brl, fdate } from "../../lib/format";
import * as db from "./lib/dados";
import { ATIVA } from "./lib/vendas";
import { LAYOUTS, gerarMapa, distribuirQuartos, sugerirQuartos, grupoDoViajante } from "./lib/assentos";
import { linkWhats, mensagemVaga } from "./lib/mensagens";
import { gerarRoomingPdf, gerarRoomingXlsx } from "./lib/documentos";

const nome2 = (s) => String(s || "").trim().split(/\s+/).slice(0, 2).join(" ");
const iniciais = (s) => String(s || "?").trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase();
const pl = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;

// =====================================================================
// Mapa de assentos
// =====================================================================
export function Assentos({ exc, ag, lista, pode, dono, toast, ask, recarregar, onMudouExc }) {
  const [sel, setSel] = useState(null);          // poltrona selecionada (ocupada)
  const [escolher, setEscolher] = useState(null); // poltrona livre clicada → escolher passageiro
  const [busy, setBusy] = useState(false);
  const cap = Number(exc.capacidade_max) || 0;
  const mapa = gerarMapa(cap, exc.layout_assentos);
  const porPoltrona = Object.fromEntries(lista.filter((p) => p.venda.poltrona).map((p) => [p.venda.poltrona, p]));
  const semPoltrona = lista.filter((p) => !p.venda.poltrona);
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast(ok); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } setBusy(false); setSel(null); };

  const clicar = (n) => {
    if (!pode || busy) return;
    const ocup = porPoltrona[n];
    if (sel == null) { if (ocup) setSel(n); else setEscolher(n); return; }
    if (sel === n) { setSel(null); return; }
    const a = porPoltrona[sel];
    if (!ocup) run(() => db.definirPoltrona(a.venda.id, n), `${nome2(a.viajante.nome_completo)} foi para a poltrona ${n}`);
    else run(() => db.trocarPoltronas(a.venda, ocup.venda), `Poltronas ${sel} e ${n} trocadas`);
  };

  const distribuir = () => {
    const ocupadas = new Set(Object.keys(porPoltrona).map(Number));
    const livres = Array.from({ length: cap }, (_, i) => i + 1).filter((n) => !ocupadas.has(n));
    // grupos (responsável + menores) ficam lado a lado na ordem de numeração
    const fila = [...semPoltrona].sort((a, b) => String(grupoDoViajante(a.viajante)).localeCompare(String(grupoDoViajante(b.viajante))));
    const pares = fila.slice(0, livres.length).map((p, i) => [p.venda.id, livres[i]]);
    if (!pares.length) { toast("Não há poltronas livres.", "err"); return; }
    ask({ title: "Distribuir poltronas?", message: `${pl(pares.length, "passageiro sem poltrona recebe", "passageiros sem poltrona recebem")} as poltronas livres em ordem, com famílias lado a lado. Quem já tem poltrona não muda.`, cta: "Distribuir",
      onConfirm: () => run(async () => { for (const [v, n] of pares) await db.definirPoltrona(v, n); }, "Poltronas distribuídas") });
  };

  if (!cap) return <div className="card"><Empty icon={Armchair} title="Defina a capacidade" text="Informe a capacidade da excursão (no Resumo) para montar o mapa de assentos." /></div>;
  return (
    <div className="op-grid">
      <div className="card">
        <div className="row between" style={{ marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>Mapa de assentos</h3>
            <p className="muted" style={{ margin: "2px 0 0", fontSize: 13 }}>{pode ? (sel ? `Poltrona ${sel} selecionada: toque numa livre para mover ou numa ocupada para trocar.` : "Toque numa poltrona ocupada para mover ou trocar; numa livre para colocar alguém.") : "Somente consulta."}</p>
          </div>
          {sel && <button className="btn sm" onClick={() => setSel(null)}><X size={14} />Cancelar seleção</button>}
        </div>
        <div className="onibus" style={{ gridTemplateColumns: `repeat(${mapa.colunas}, minmax(0, 52px))` }}>
          <div className="frente" style={{ gridColumn: "1 / -1" }}>Frente · motorista</div>
          {mapa.fileiras.flat().map((c, i) => {
            if (c === "c") return <span key={i} className="corr" />;
            if (c === null) return <span key={i} />;
            const p = porPoltrona[c];
            return (
              <button key={i} className={`pol ${p ? "oc" : "lv"} ${sel === c ? "sel" : ""} ${p?.venda.checkin_em ? "emb" : ""}`} disabled={!pode || busy} onClick={() => clicar(c)}
                title={p ? `${c} · ${p.viajante.nome_completo}` : `Poltrona ${c} livre`} aria-label={p ? `Poltrona ${c}: ${p.viajante.nome_completo}` : `Poltrona ${c} livre`}>
                <b>{c}</b>{p && <small>{iniciais(p.viajante.nome_completo)}</small>}
              </button>
            );
          })}
        </div>
        <div className="leg-mapa"><span><i className="l-lv" />Livre</span><span><i className="l-oc" />Ocupada</span><span><i className="l-emb" />Embarcou</span><span><i className="l-sel" />Selecionada</span></div>
      </div>

      <div className="grid" style={{ gap: 14, alignContent: "start" }}>
        {dono && <div className="card">
          <div className="sec" style={{ marginTop: 0 }}>Veículo</div>
          <Fld label="Disposição das poltronas"><Sel value={exc.layout_assentos || "2+2"} onChange={(x) => onMudouExc({ layout_assentos: x })} opts={LAYOUTS} /></Fld>
          <div style={{ marginTop: 12 }}><Toggle checked={exc.poltrona_portal} onChange={(x) => onMudouExc({ poltrona_portal: x })} label="Viajante escolhe a poltrona no portal" /></div>
          <p className="note" style={{ marginBottom: 0 }}><Info size={14} />Com a opção ligada, cada passageiro escolhe entre as livres pelo link do portal. Você continua podendo mudar aqui.</p>
        </div>}
        <div className="card">
          <div className="row between"><div className="sec" style={{ margin: 0 }}>Sem poltrona ({semPoltrona.length})</div>
            {pode && semPoltrona.length > 0 && <button className="btn sm" disabled={busy} onClick={distribuir}><Shuffle size={14} />Distribuir</button>}</div>
          {!semPoltrona.length ? <p className="muted" style={{ fontSize: 13, marginBottom: 0 }}>Todos os passageiros têm poltrona.</p> : (
            <ul className="mini-list">{semPoltrona.map((p) => <li key={p.venda.id}>{p.viajante.nome_completo}{p.idade != null && p.idade < 18 && <span className="badge" style={{ marginLeft: 6 }}>{p.idade} anos</span>}</li>)}</ul>
          )}
        </div>
      </div>

      {escolher && <Modal title={`Poltrona ${escolher}`} onClose={() => setEscolher(null)} footer={<button className="btn" onClick={() => setEscolher(null)}>Fechar</button>}>
        {!lista.length ? <p className="muted">Nenhum passageiro ativo.</p> : <>
          <p className="muted" style={{ marginTop: 0, fontSize: 13.5 }}>Quem vai sentar aqui?{semPoltrona.length ? "" : " Todos já têm poltrona: escolher alguém muda a poltrona dele."}</p>
          <div className="vlist pick">{[...semPoltrona, ...lista.filter((p) => p.venda.poltrona)].map((p) => (
            <button key={p.venda.id} className="vitem" onClick={() => { const n = escolher; setEscolher(null); run(() => db.definirPoltrona(p.venda.id, n), `${nome2(p.viajante.nome_completo)} na poltrona ${n}`); }}>
              <div className="avatar">{p.venda.poltrona || iniciais(p.viajante.nome_completo)}</div><div><b>{p.viajante.nome_completo}</b><div className="muted" style={{ fontSize: 12 }}>{p.venda.poltrona ? `hoje na poltrona ${p.venda.poltrona}` : "sem poltrona"}</div></div>
            </button>))}</div>
        </>}
      </Modal>}
    </div>
  );
}

// =====================================================================
// Quartos e rooming list
// =====================================================================
export function Quartos({ exc, ag, lista, hotel, pode, toast, ask, recarregar }) {
  const [quartos, setQuartos] = useState(null);
  const [novo, setNovo] = useState(null);
  const [busy, setBusy] = useState(false);
  const carregar = async () => { try { setQuartos(await db.listarQuartos(exc.id)); } catch (e) { toast(db.msgErro(e), "err"); setQuartos([]); } };
  useEffect(() => { carregar(); }, [exc.id]); // eslint-disable-line
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast(ok); await Promise.all([carregar(), recarregar()]); } catch (e) { toast(db.msgErro(e), "err"); await Promise.all([carregar(), recarregar()]); } setBusy(false); };
  if (!quartos) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando quartos…</p></div>;

  const tipos = hotel?.quartos?.length ? hotel.quartos : [{ tipo_quarto: "Duplo", capacidade: 2 }];
  const sugestao = sugerirQuartos(tipos, lista.length);
  const vagas = quartos.reduce((s, q) => s + q.capacidade, 0);
  const sem = lista.filter((p) => !p.venda.quarto_id);
  const distribuir = () => {
    const r = distribuirQuartos(lista.map((p) => ({ venda_id: p.venda.id, grupo: grupoDoViajante(p.viajante), quarto_id: p.venda.quarto_id })), quartos);
    const n = Object.keys(r.atribuicoes).length;
    if (!n) { toast(r.semQuarto.length ? "Não há vagas nos quartos. Crie mais quartos." : "Todos já estão em quartos."); return; }
    run(() => db.aplicarQuartos(r.atribuicoes), r.semQuarto.length ? `${pl(n, "pessoa distribuída", "pessoas distribuídas")}; ${r.semQuarto.length} ficaram sem quarto` : `${pl(n, "pessoa distribuída", "pessoas distribuídas")}`);
  };
  const exportar = async (tipo) => {
    if (!quartos.length) { toast("Crie os quartos primeiro.", "err"); return; }
    try { if (tipo === "pdf") await gerarRoomingPdf(ag, exc, hotel, quartos, lista); else await gerarRoomingXlsx(exc, quartos, lista); }
    catch (e) { toast("Não foi possível gerar o arquivo.", "err"); }
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="strip kpis3">
        <div><div className="kl"><BedDouble size={14} />Quartos</div><div className="kv">{quartos.length}</div><div className="kh">{vagas} camas</div></div>
        <div><div className="kl">Hospedados</div><div className="kv">{lista.length - sem.length}<small style={{ fontSize: 15, color: "var(--muted)" }}> / {lista.length}</small></div><div className="kh">{sem.length ? `${sem.length} sem quarto` : "todos com quarto"}</div></div>
        <div><div className="kl">Hotel</div><div className="kv" style={{ fontSize: 16 }}>{hotel?.fornecedor || "—"}</div><div className="kh">{hotel ? hotel.cidade || "cotação escolhida" : "escolha a hospedagem nas cotações"}</div></div>
      </div>

      <div className="row between toolbar">
        <div className="row">
          {pode && <button className="btn" onClick={() => setNovo({ nome: String(101 + quartos.length), tipo: tipos[0]?.tipo_quarto || "Duplo", capacidade: tipos[0]?.capacidade || 2 })}><Plus size={15} />Quarto</button>}
          {pode && quartos.length > 0 && <button className="btn" disabled={busy || !sem.length} onClick={distribuir}><Shuffle size={15} />Distribuir automaticamente</button>}
        </div>
        <div className="row">
          <button className="btn" onClick={() => exportar("pdf")}><FileText size={15} />Rooming list PDF</button>
          <button className="btn" onClick={() => exportar("xlsx")}><FileSpreadsheet size={15} />Excel</button>
        </div>
      </div>

      {!quartos.length ? (
        <div className="card"><Empty icon={BedDouble} title="Nenhum quarto ainda" text={lista.length ? `Para ${pl(lista.length, "passageiro", "passageiros")}, sugerimos ${sugestao.length} quartos ${String(sugestao[0]?.tipo || "").toLowerCase()}s. Depois é só distribuir: famílias ficam juntas.` : "Assim que houver passageiros, sugerimos os quartos."}>
          {pode && sugestao.length > 0 && <button className="btn pri" disabled={busy} onClick={() => run(() => db.criarQuartos(exc, sugestao), `${sugestao.length} quartos criados`)}><Plus size={16} />Criar {sugestao.length} quartos</button>}
        </Empty></div>
      ) : (
        <div className="quartos">
          {quartos.map((q) => {
            const hosp = lista.filter((p) => p.venda.quarto_id === q.id);
            return (
              <div key={q.id} className={`card quarto ${hosp.length >= q.capacidade ? "cheio" : ""}`}>
                <div className="row between"><b>Quarto {q.nome}</b><span className="muted" style={{ fontSize: 12 }}>{q.tipo} · {hosp.length}/{q.capacidade}</span></div>
                <ul className="mini-list">
                  {hosp.map((p) => <li key={p.venda.id}><span>{p.viajante.nome_completo}</span>{pode && <button className="ib" aria-label={`Tirar ${p.viajante.nome_completo} do quarto`} disabled={busy} onClick={() => run(() => db.definirQuarto(p.venda.id, null))}><X size={13} /></button>}</li>)}
                  {Array.from({ length: Math.max(0, q.capacidade - hosp.length) }, (_, i) => <li key={i} className="vago">vago</li>)}
                </ul>
                {pode && !hosp.length && <button className="btn sm ghost dng" style={{ marginTop: 6 }} onClick={() => run(() => db.excluir("quartos_excursao", q.id), "Quarto removido")}><Trash2 size={13} />Remover</button>}
              </div>
            );
          })}
        </div>
      )}

      {sem.length > 0 && quartos.length > 0 && <div className="card">
        <div className="sec" style={{ marginTop: 0 }}>Sem quarto ({sem.length})</div>
        <div className="vlist">{sem.map((p) => (
          <div key={p.venda.id} className="vitem static">
            <div className="avatar">{iniciais(p.viajante.nome_completo)}</div>
            <div style={{ minWidth: 0 }}><b>{p.viajante.nome_completo}</b><div className="muted" style={{ fontSize: 12 }}>{p.responsavel ? `com ${nome2(p.responsavel.nome_completo)}` : p.idade != null ? `${p.idade} anos` : ""}</div></div>
            {pode && <div style={{ width: 170 }}><Sel value="" onChange={(x) => x && run(() => db.definirQuarto(p.venda.id, x))} opts={[["", "Pôr no quarto…"], ...quartos.map((q) => [q.id, `${q.nome} (${lista.filter((x) => x.venda.quarto_id === q.id).length}/${q.capacidade})`])]} /></div>}
          </div>))}</div>
      </div>}

      {novo && <Modal title="Novo quarto" onClose={() => setNovo(null)} footer={<><button className="btn" onClick={() => setNovo(null)}>Cancelar</button>
        <button className="btn pri" disabled={busy || !String(novo.nome).trim() || !(Number(novo.capacidade) >= 1)} onClick={() => { const q = novo; setNovo(null); run(() => db.criarQuartos(exc, [{ ...q, capacidade: Number(q.capacidade), ordem: quartos.length }]), "Quarto criado"); }}>Criar quarto</button></>}>
        <div className="form form3">
          <Fld label="Número ou nome"><Inp value={novo.nome} onChange={(x) => setNovo((q) => ({ ...q, nome: x }))} /></Fld>
          <Fld label="Tipo"><Inp value={novo.tipo} onChange={(x) => setNovo((q) => ({ ...q, tipo: x }))} placeholder="Duplo, triplo…" /></Fld>
          <Fld label="Camas"><Inp type="number" value={novo.capacidade} onChange={(x) => setNovo((q) => ({ ...q, capacidade: x }))} /></Fld>
        </div>
      </Modal>}
    </div>
  );
}

// =====================================================================
// Embarque e check-in
// =====================================================================
const RESULTADO = { OK: ["ok", "Embarque confirmado"], JA_EMBARCOU: ["warn", "Já tinha embarcado"], NAO_ENCONTRADO: ["err", "Código não encontrado nesta excursão"], CANCELADA: ["err", "Passagem cancelada"] };

export function Embarque({ exc, lista, embarques, pode, toast, recarregar }) {
  const [codigo, setCodigo] = useState("");
  const [res, setRes] = useState(null);
  const [scan, setScan] = useState(false);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(null);
  const presentes = lista.filter((p) => p.venda.checkin_em).length;
  const podeScan = typeof window !== "undefined" && "BarcodeDetector" in window && navigator.mediaDevices?.getUserMedia;

  const confirmar = async (cod) => {
    const c = String(cod || "").trim();
    if (!c) return;
    try {
      const r = await db.checkinPorCodigo(exc.id, c);
      setRes(r); setCodigo("");
      if (navigator.vibrate) navigator.vibrate(r.status === "OK" ? 60 : [80, 60, 80]);
      if (r.status === "OK") await recarregar();
    } catch (e) { toast(db.msgErro(e), "err"); }
  };
  const marcar = async (p, presente) => {
    setBusy(p.venda.id);
    try { await db.fazerCheckin(p.venda.id, presente); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); }
    setBusy(null);
  };
  const grupos = [...embarques.map((e) => ({ e, ps: lista.filter((p) => p.venda.embarque_id === e.id) })), { e: { id: "", local: "Embarque a definir" }, ps: lista.filter((p) => !p.venda.embarque_id || !embarques.some((e) => e.id === p.venda.embarque_id)) }]
    .map((g) => ({ ...g, ps: g.ps.filter((p) => !q.trim() || String(p.viajante.nome_completo).toLowerCase().includes(q.trim().toLowerCase())) }))
    .filter((g) => g.ps.length);

  return (
    <div className="grid" style={{ gap: 14 }}>
      <div className="card checkin">
        <div className="contador"><b>{presentes}</b><span>de {lista.length} embarcados</span>
          <div className="prog" style={{ marginTop: 8 }}><div style={{ width: `${lista.length ? (presentes / lista.length) * 100 : 0}%`, background: "var(--green)" }} /></div></div>
        {pode && <form className="ler" onSubmit={(e) => { e.preventDefault(); confirmar(codigo); }}>
          <label className="fld"><span>Código do passageiro</span>
            <div className="row" style={{ gap: 8, flexWrap: "nowrap" }}>
              <input className="inp" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="Ex.: K7M2Q9XA" maxLength={12} autoCapitalize="characters" autoComplete="off" style={{ fontFamily: "ui-monospace,Menlo,monospace", letterSpacing: ".08em" }} />
              <button className="btn pri" type="submit">Confirmar</button>
            </div></label>
          {podeScan && <button type="button" className="btn" onClick={() => setScan(true)}><Camera size={15} />Ler QR code</button>}
        </form>}
        {res && <div className={`resultado ${RESULTADO[res.status]?.[0]}`} role="status">
          <b>{RESULTADO[res.status]?.[1]}</b>{res.nome && <span>{res.nome}{res.poltrona ? ` · poltrona ${res.poltrona}` : ""}</span>}
          {Number(res.saldo) >= 0.5 && <span className="saldo"><AlertTriangle size={13} />Saldo em aberto: {brl(res.saldo)}</span>}
        </div>}
      </div>

      <div className="search" style={{ maxWidth: 360 }}><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar passageiro" aria-label="Buscar passageiro" /></div>
      {!lista.length ? <div className="card"><Empty icon={ScanLine} title="Nenhum passageiro" text="Os passageiros aparecem aqui agrupados por ponto de embarque." /></div> : grupos.map(({ e, ps }) => (
        <div key={e.id || "x"} className="card" style={{ padding: 0 }}>
          <div className="emb-head"><b>{e.horario ? `${String(e.horario).slice(0, 5)} · ` : ""}{e.local}</b><span className="muted">{ps.filter((p) => p.venda.checkin_em).length}/{ps.length}</span></div>
          <div className="vlist">{ps.map((p) => {
            const deve = Number(p.venda.valor_final) - Number(p.venda.valor_pago);
            const ok = Boolean(p.venda.checkin_em);
            return (
              <div key={p.venda.id} className={`vitem static ${ok ? "embarcado" : ""}`}>
                <button className={`ck-emb ${ok ? "on" : ""}`} disabled={!pode || busy === p.venda.id} onClick={() => marcar(p, !ok)} aria-label={ok ? `Desfazer embarque de ${p.viajante.nome_completo}` : `Marcar embarque de ${p.viajante.nome_completo}`}>{ok ? <CheckCircle2 size={22} /> : <Circle size={22} />}</button>
                <div style={{ minWidth: 0 }}><b>{p.viajante.nome_completo}</b><div className="muted" style={{ fontSize: 12 }}>{[p.venda.poltrona && `poltrona ${p.venda.poltrona}`, ok && `às ${new Date(p.venda.checkin_em).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`, p.pendencias.length && `falta ${p.pendencias.join(", ")}`].filter(Boolean).join(" · ") || "—"}</div></div>
                {deve >= 0.5 && <span className="badge b-red">deve {brl(deve)}</span>}
              </div>
            );
          })}</div>
        </div>
      ))}
      {scan && <LeitorQR onLer={(c) => { setScan(false); confirmar(c); }} onClose={() => setScan(false)} />}
    </div>
  );
}

function LeitorQR({ onLer, onClose }) {
  const video = useRef(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let stream, parar = false;
    (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        video.current.srcObject = stream; await video.current.play();
        const det = new window.BarcodeDetector({ formats: ["qr_code"] });
        const loop = async () => {
          if (parar) return;
          try { const r = await det.detect(video.current); if (r[0]?.rawValue) { onLer(r[0].rawValue); return; } } catch (e) { /* quadro sem leitura */ }
          setTimeout(loop, 250);
        };
        loop();
      } catch (e) { setErro("Não foi possível abrir a câmera. Permita o acesso ou digite o código."); }
    })();
    return () => { parar = true; stream && stream.getTracks().forEach((t) => t.stop()); };
  }, []); // eslint-disable-line
  return (
    <Modal title="Ler QR code" onClose={onClose} footer={<button className="btn" onClick={onClose}>Fechar</button>}>
      {erro ? <div className="alert orange"><AlertTriangle size={16} />{erro}</div> : <>
        <video ref={video} playsInline muted className="leitor" />
        <p className="muted" style={{ fontSize: 13, textAlign: "center", marginBottom: 0 }}>Aponte para o QR code do portal do passageiro.</p>
      </>}
    </Modal>
  );
}

// =====================================================================
// Lista de espera
// =====================================================================
const STATUS_ESPERA = [["aguardando", "Aguardando"], ["avisado", "Avisado"], ["convertido", "Virou venda"], ["desistiu", "Desistiu"]];
const COR_ESPERA = { aguardando: "b-sand", avisado: "b-blue", convertido: "b-green", desistiu: "" };

export function useEspera(exc) {
  const [lista, setLista] = useState(null);
  const carregar = async () => { try { setLista(await db.listarEspera(exc.id)); } catch (e) { setLista([]); } };
  useEffect(() => { carregar(); }, [exc.id]); // eslint-disable-line
  return [lista, carregar];
}

export function Espera({ exc, ag, espera, recarregarEspera, vagas, pode, toast, ask, onVender }) {
  const [novo, setNovo] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!espera) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando…</p></div>;
  const pagina = exc.publicada && ag.slug && exc.slug ? db.urlPublica(ag.slug, exc.slug) : null;
  const ativos = espera.filter((x) => ["aguardando", "avisado"].includes(x.status));
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast(ok); await recarregarEspera(); } catch (e) { toast(db.msgErro(e), "err"); } setBusy(false); };
  const avisar = (x) => {
    const url = linkWhats(x.telefone, mensagemVaga({ excursao: exc, nome: x.nome, paginaUrl: pagina }));
    if (!url) { toast("Telefone inválido para WhatsApp.", "err"); return; }
    window.open(url, "_blank", "noopener");
    if (x.status === "aguardando") run(() => db.salvar("lista_espera", { id: x.id, status: "avisado" }));
  };

  return (
    <div className="grid" style={{ gap: 14 }}>
      {vagas > 0 && ativos.length > 0 && <div className="alert green"><CheckCircle2 size={16} /><span>Há {pl(vagas, "vaga livre", "vagas livres")} e {pl(ativos.length, "pessoa", "pessoas")} na lista. Avise pela ordem de chegada.</span></div>}
      <div className="row between toolbar">
        <p className="muted" style={{ margin: 0, fontSize: 13.5, maxWidth: 560 }}><Info size={14} style={{ verticalAlign: -2 }} /> Quando a excursão lota, a página pública troca o formulário de reserva por esta lista. Também dá para anotar aqui quem pediu pelo WhatsApp.</p>
        {pode && <button className="btn pri" onClick={() => setNovo({ nome: "", telefone: "", email: "", quantidade: 1 })}><Plus size={15} />Adicionar</button>}
      </div>
      {!espera.length ? <div className="card"><Empty icon={UserPlus} title="Ninguém na lista de espera" text="Quem entrar pela página pública ou for anotado aqui aparece em ordem de chegada." /></div> : (
        <div className="card" style={{ padding: 0 }}><div className="vlist">{espera.map((x, i) => (
          <div key={x.id} className={`vitem static ${["convertido", "desistiu"].includes(x.status) ? "off" : ""}`}>
            <div className="avatar">{i + 1}º</div>
            <div style={{ minWidth: 0 }}><b>{x.nome}</b>{x.quantidade > 1 && <span className="badge" style={{ marginLeft: 6 }}>{x.quantidade} vagas</span>}
              <div className="muted" style={{ fontSize: 12 }}>{[x.telefone, x.email, `desde ${fdate(String(x.created_at).slice(0, 10))}`, x.origem === "pagina_publica" && "pela página"].filter(Boolean).join(" · ")}</div></div>
            <div className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
              <span className={`badge ${COR_ESPERA[x.status]}`}>{Object.fromEntries(STATUS_ESPERA)[x.status]}</span>
              {pode && ["aguardando", "avisado"].includes(x.status) && <>
                <button className="btn sm" onClick={() => avisar(x)} title="Avisar pelo WhatsApp"><MessageCircle size={14} /><span className="hide-sm">Avisar</span></button>
                <button className="btn sm pri" disabled={vagas <= 0} title={vagas <= 0 ? "Não há vaga livre" : ""} onClick={() => onVender(x)}>Vender</button>
                <button className="ib dng" aria-label="Marcar desistência" onClick={() => run(() => db.salvar("lista_espera", { id: x.id, status: "desistiu" }), "Marcado como desistência")}><X size={14} /></button>
              </>}
              {pode && ["convertido", "desistiu"].includes(x.status) && <button className="ib dng" aria-label="Excluir da lista" onClick={() => ask({ title: "Excluir da lista?", message: x.nome, cta: "Excluir", danger: true, onConfirm: () => run(() => db.excluir("lista_espera", x.id)) })}><Trash2 size={14} /></button>}
            </div>
          </div>))}</div></div>
      )}
      {novo && <Modal title="Adicionar à lista de espera" onClose={() => setNovo(null)} footer={<><button className="btn" onClick={() => setNovo(null)}>Cancelar</button>
        <button className="btn pri" disabled={busy || String(novo.nome).trim().length < 2} onClick={() => { const r = novo; setNovo(null); run(() => db.salvar("lista_espera", { ...r, excursao_id: exc.id, agencia_id: ag.id, quantidade: Number(r.quantidade) || 1 }), "Adicionado à lista"); }}>Adicionar</button></>}>
        <div className="form">
          <Fld label="Nome"><Inp value={novo.nome} onChange={(x) => setNovo((r) => ({ ...r, nome: x }))} /></Fld>
          <Fld label="WhatsApp"><Inp value={novo.telefone} onChange={(x) => setNovo((r) => ({ ...r, telefone: x }))} placeholder="(00) 00000-0000" /></Fld>
          <Fld label="E-mail (opcional)"><Inp value={novo.email} onChange={(x) => setNovo((r) => ({ ...r, email: x }))} /></Fld>
          <Fld label="Quantas vagas"><Inp type="number" value={novo.quantidade} onChange={(x) => setNovo((r) => ({ ...r, quantidade: x }))} /></Fld>
        </div>
      </Modal>}
    </div>
  );
}
