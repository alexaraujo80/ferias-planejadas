// Aba "Passageiros e vendas" da excursão: vendas, parcelas, pagamentos manuais,
// inadimplência e exportação da lista para a seguradora e para o embarque.
import React, { useEffect, useMemo, useState } from "react";
import {
  Plus, Search, Download, FileSpreadsheet, FileText, AlertTriangle, Info, Wallet, Ban, Undo2, Trash2, Pencil, CalendarClock,
  MessageCircle, UserPlus, CheckCircle2, Users, Receipt, Armchair, MapPin, X, Link2, Copy, QrCode,
  List, BedDouble, ScanLine, Hourglass, FileSignature, ReceiptText, ExternalLink, ChevronDown,
} from "lucide-react";
import { Fld, Inp, Sel, Ta, Money, Modal, Empty } from "../../components/ui";
import { brl, fdate, todayISO } from "../../lib/format";
import * as db from "./lib/dados";
import { STATUS_VENDA, STATUS_VENDA_COR, FORMAS, ATIVA, situacaoVenda, resumoVendas, previaParcelas, pendenciasCadastro, formatarCpf, idade, soDigitos, devidoPorParcela, credito } from "./lib/vendas";
import { passageiros, exportarCsv, exportarXlsx, exportarListaEmbarque } from "./lib/exportar";
import { BuscaViajante, ViajanteForm } from "./Viajantes";
import { Assentos, Quartos, Embarque, Espera, useEspera } from "./Operacao";
import { TIPOS_MENSAGEM, mensagem, linkWhats } from "./lib/mensagens";
import { gerarContrato, gerarRecibo } from "./lib/documentos";

const STATUS_LABEL = Object.fromEntries(STATUS_VENDA);
const FORMA_LABEL = Object.fromEntries(FORMAS);
const pl = (k, um, varios) => `${k} ${k === 1 ? um : varios}`;
const n = (v) => (v === "" || v == null || isNaN(Number(v)) ? 0 : Number(v));
const primeiroNome = (s) => String(s || "").trim().split(/\s+/)[0] || "";
const wa = (tel, texto) => { const d = soDigitos(tel).replace(/^55(?=\d{10,11}$)/, ""); return d.length >= 10 ? `https://wa.me/55${d}?text=${encodeURIComponent(texto)}` : null; };

export default function Vendas({ exc, ag, embarques, hotel, toast, ask, onMudou, onMudouExc }) {
  const [vista, setVista] = useState("lista");
  const [espera, recarregarEspera] = useEspera(exc);
  const [dados, setDados] = useState(null);
  const [viajantes, setViajantes] = useState([]);
  const [q, setQ] = useState("");
  const [filtro, setFiltro] = useState("ativas");
  const [nova, setNova] = useState(false);   // true ou { espera: item da lista de espera }
  const [aberta, setAberta] = useState(null);
  const [exp, setExp] = useState(false);
  const pode = ["dono", "vendedor"].includes(ag.papel);
  const dono = ag.papel === "dono";
  const hoje = todayISO();

  const carregar = async () => {
    try { await db.expirarReservas(ag.id); const [d, v] = await Promise.all([db.carregarVendas(exc.id), db.listarViajantes(ag.id)]); setDados(d); setViajantes(v); }
    catch (e) { toast(db.msgErro(e), "err"); setDados({ vendas: [], parcelas: [], pagamentos: [] }); }
  };
  useEffect(() => { carregar(); }, [exc.id]); // eslint-disable-line
  const recarregar = async () => { await carregar(); onMudou && onMudou(); };

  const V = useMemo(() => Object.fromEntries(viajantes.map((v) => [v.id, v])), [viajantes]);
  const E = useMemo(() => Object.fromEntries(embarques.map((e) => [e.id, e])), [embarques]);
  if (!dados) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando vendas…</p></div>;

  const { vendas, parcelas, pagamentos, links = [] } = dados;
  const r = resumoVendas(vendas, parcelas, hoje);
  const cap = exc.capacidade_max;
  const lista = passageiros({ excursao: exc, vendas, viajantes, embarques });
  const linhas = vendas.map((s) => ({ s, v: V[s.viajante_id] || {}, sit: situacaoVenda(s, parcelas, hoje), pend: pendenciasCadastro(V[s.viajante_id], exc.data_ida) }))
    .filter(({ s, v }) => (filtro === "canceladas" ? !ATIVA(s) : ATIVA(s)) && (!q.trim() || String(v.nome_completo || "").toLowerCase().includes(q.trim().toLowerCase()) || String(v.cpf || "").includes(soDigitos(q) || "§")))
    .filter(({ sit, pend }) => (filtro === "atraso" ? sit.emAtraso > 0 : filtro === "cadastro" ? pend.length > 0 : true))
    .sort((a, b) => String(a.v.nome_completo || "").localeCompare(String(b.v.nome_completo || ""), "pt-BR"));
  const semCadastro = lista.filter((p) => p.pendencias.length).length;
  const lotada = cap && r.vendidos >= cap;
  const podeVender = !!ag.limites?.pode_vender && !["concluida", "cancelada"].includes(exc.status);
  const vagas = cap ? Math.max(0, cap - r.vendidos) : 0;
  const naEspera = (espera || []).filter((x) => ["aguardando", "avisado"].includes(x.status));
  const VISTAS = [["lista", "Lista", List], ["assentos", "Assentos", Armchair], ["quartos", "Quartos", BedDouble], ["embarque", "Embarque", ScanLine], ["espera", `Espera${naEspera.length ? ` (${naEspera.length})` : ""}`, Hourglass]];

  const exportar = async (tipo) => {
    setExp(false);
    if (!lista.length) { toast("Nenhum passageiro ativo para exportar.", "err"); return; }
    try {
      if (tipo === "xlsx") await exportarXlsx(exc, lista, (s) => STATUS_LABEL[s] || s);
      if (tipo === "csv") exportarCsv(exc, lista);
      if (tipo === "pdf") await exportarListaEmbarque(exc, ag, lista);
      if (semCadastro) toast(`Exportado. Atenção: ${pl(semCadastro, "passageiro está", "passageiros estão")} com cadastro incompleto.`);
    } catch (e) { toast("Não foi possível gerar o arquivo. Tente de novo.", "err"); }
  };

  return (
    <div className="grid" style={{ gap: 16 }}>
      <div className="strip kpis">
        <div><div className="kl"><Users size={14} />Passagens vendidas</div><div className="kv">{r.vendidos}{cap ? <small style={{ fontSize: 15, color: "var(--muted)" }}> / {cap}</small> : null}</div><div className="kh">{cap ? (lotada ? "excursão lotada" : `${cap - r.vendidos} vagas restantes`) : "capacidade não definida"}</div></div>
        <div><div className="kl"><Receipt size={14} />Total vendido</div><div className="kv">{brl(r.totalVendido)}</div><div className="kh">{r.descontos > 0 ? `${brl(r.descontos)} em descontos` : `${r.quitados} quitadas`}</div></div>
        <div><div className="kl"><Wallet size={14} />Recebido</div><div className="kv" style={{ color: "var(--green)" }}>{brl(r.recebido)}</div><div className="kh">a receber {brl(r.aReceber)}</div></div>
        <div><div className="kl"><AlertTriangle size={14} />Em atraso</div><div className="kv" style={{ color: r.emAtraso > 0 ? "var(--red)" : undefined }}>{brl(r.emAtraso)}</div><div className="kh">{r.inadimplentes ? pl(r.inadimplentes, "passageiro devendo", "passageiros devendo") : "ninguém em atraso"}</div></div>
      </div>

      {!ag.limites?.pode_vender && <div className="alert orange"><AlertTriangle size={16} /><span>O plano Gratuito não registra vendas. Assine o Organizador ou o Agência para vender passagens.</span></div>}
      {vagas > 0 && naEspera.length > 0 && vista !== "espera" && <div className="alert green"><Hourglass size={16} /><span style={{ flex: 1 }}>Abriu vaga: {pl(vagas, "lugar livre", "lugares livres")} e {pl(naEspera.length, "pessoa", "pessoas")} na lista de espera.</span><button className="btn sm" onClick={() => setVista("espera")}>Ver lista</button></div>}

      <div className="tabs vistas" role="tablist">{VISTAS.map(([k, l, I]) => <button key={k} role="tab" aria-selected={vista === k} className={vista === k ? "on" : ""} onClick={() => setVista(k)}><I size={14} />{l}</button>)}</div>

      {vista === "assentos" && <Assentos exc={exc} ag={ag} lista={lista} pode={pode} dono={dono} toast={toast} ask={ask} recarregar={carregar} onMudouExc={onMudouExc} />}
      {vista === "quartos" && <Quartos exc={exc} ag={ag} lista={lista} hotel={hotel} pode={pode} toast={toast} ask={ask} recarregar={carregar} />}
      {vista === "embarque" && <Embarque exc={exc} lista={lista} embarques={embarques} pode={pode} toast={toast} recarregar={carregar} />}
      {vista === "espera" && <Espera exc={exc} ag={ag} espera={espera} recarregarEspera={recarregarEspera} vagas={vagas} pode={pode && podeVender} toast={toast} ask={ask} onVender={(x) => { setVista("lista"); setNova({ espera: x }); }} />}

      {vista === "lista" && <>

      <div className="row between toolbar">
        <div className="row" style={{ flex: 1, minWidth: 0 }}>
          <div className="search" style={{ flex: 1, minWidth: 180, maxWidth: 360 }}><Search size={15} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar passageiro" aria-label="Buscar passageiro" /></div>
          <div className="tabs">
            {[["ativas", `Ativas (${r.vendidos})`], ["atraso", `Em atraso (${r.inadimplentes})`], ["cadastro", `Cadastro incompleto (${semCadastro})`], ["canceladas", `Canceladas (${r.cancelados})`]].map(([k, l]) => <button key={k} className={filtro === k ? "on" : ""} onClick={() => setFiltro(k)}>{l}</button>)}
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <div className="drop">
            <button className="btn" onClick={() => setExp((x) => !x)} aria-expanded={exp}><Download size={15} />Exportar</button>
            {exp && <div className="drop-menu" onMouseLeave={() => setExp(false)}>
              <button onClick={() => exportar("xlsx")}><FileSpreadsheet size={15} /><span><b>Excel para a seguradora</b><small>Aba “Seguradora” + lista completa</small></span></button>
              <button onClick={() => exportar("csv")}><FileText size={15} /><span><b>CSV para a seguradora</b><small>Abre no Excel e em sistemas de seguro</small></span></button>
              <button onClick={() => exportar("pdf")}><FileText size={15} /><span><b>Lista de embarque (PDF)</b><small>Por ponto de embarque, para imprimir</small></span></button>
            </div>}
          </div>
          {pode && <button className="btn pri" disabled={!podeVender || lotada} title={lotada ? "Excursão lotada" : ""} onClick={() => setNova(true)}><Plus size={16} />Nova venda</button>}
        </div>
      </div>

      {!linhas.length ? (
        <div className="card"><Empty icon={Users} title={vendas.length ? "Nada neste filtro" : "Nenhuma passagem vendida"} text={vendas.length ? "Troque o filtro ou a busca." : "Registre a primeira venda: escolha ou cadastre o viajante, defina valor, parcelas e, se quiser, o sinal recebido."}>
          {!vendas.length && pode && podeVender && <button className="btn pri" onClick={() => setNova(true)}><Plus size={16} />Registrar a primeira venda</button>}
        </Empty></div>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          <div className="vlist">
            {linhas.map(({ s, v, sit, pend }) => (
              <button key={s.id} className="vitem venda" onClick={() => setAberta(s.id)}>
                <div className="avatar">{s.poltrona ? <><Armchair size={11} />{s.poltrona}</> : (v.nome_completo || "?").split(/\s+/).map((x) => x[0]).slice(0, 2).join("").toUpperCase()}</div>
                <div style={{ minWidth: 0 }}>
                  <b>{v.nome_completo || "Viajante"}</b>
                  <div className="muted" style={{ fontSize: 12.5 }}>{[E[s.embarque_id]?.local, v.data_nascimento && `${idade(v.data_nascimento, exc.data_ida)} anos`, sit.proximo && `próx. ${fdate(sit.proximo.vencimento)}`].filter(Boolean).join(" · ") || "—"}</div>
                </div>
                <div className="vval">
                  <b>{brl(s.valor_final)}</b>
                  <span className="muted">{ATIVA(s) ? (sit.saldo > 0 ? `falta ${brl(sit.saldo)}` : "pago") : `pago ${brl(s.valor_pago)}`}</span>
                </div>
                <div className="vtags">
                  <span className={`badge ${STATUS_VENDA_COR[s.status]}`}>{STATUS_LABEL[s.status]}</span>
                  {sit.emAtraso > 0 && <span className="badge b-red">{brl(sit.emAtraso)} em atraso</span>}
                  {ATIVA(s) && pend.length > 0 && <span className="badge b-orange" title={`Falta: ${pend.join(", ")}`}>Cadastro incompleto</span>}
                  {s.origem === "pagina_publica" && <span className="badge b-blue" title="Reserva feita pela página pública">Pela página{s.status === "reservado" && s.reserva_expira_em ? ` · vence ${new Date(s.reserva_expira_em).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : ""}</span>}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
      </>}

      {nova && <NovaVenda exc={exc} ag={ag} embarques={embarques} viajantes={viajantes} vendas={vendas} espera={nova.espera} toast={toast} onClose={() => setNova(false)}
        onCriada={async (id) => {
          if (nova.espera) { try { await db.salvar("lista_espera", { id: nova.espera.id, status: "convertido" }); } catch (e) { /* segue */ } recarregarEspera(); }
          setNova(false); await recarregar(); setAberta(id);
        }} onViajanteCriado={(v) => setViajantes((l) => [...l, v])} />}
      {aberta && vendas.find((x) => x.id === aberta) && <VendaDetalhe s={vendas.find((x) => x.id === aberta)} v={V[vendas.find((x) => x.id === aberta).viajante_id] || {}} V={V} exc={exc} ag={ag}
        embarques={embarques} vendas={vendas} parcelas={parcelas.filter((p) => p.venda_id === aberta)} pagamentos={pagamentos.filter((p) => p.venda_id === aberta)} links={links.filter((l) => l.venda_id === aberta)} viajantes={viajantes}
        pode={pode} dono={dono} toast={toast} ask={ask} onClose={() => setAberta(null)} recarregar={recarregar} />}
    </div>
  );
}

// ---------- Plano de parcelas (usado na venda nova e no detalhe) ----------
function PlanoParcelas({ total, valor, onChange }) {
  const prev = previaParcelas(total, valor.qtd, valor.primeiro, valor.entrada);
  const set = (k) => (x) => onChange({ ...valor, [k]: x });
  return (
    <>
      <div className="form form3">
        <Fld label="Parcelas" hint="Carnê da agência"><Sel value={String(valor.qtd)} onChange={(x) => set("qtd")(Number(x))} opts={Array.from({ length: 12 }, (_, i) => [String(i + 1), i === 0 ? "À vista (1x)" : `${i + 1}x`])} /></Fld>
        <Fld label={valor.qtd > 1 ? "1º vencimento (entrada)" : "Vencimento"}><Inp type="date" value={valor.primeiro} onChange={set("primeiro")} /></Fld>
        {valor.qtd > 1 && <Fld label="Entrada" hint="Opcional; vazio divide igual"><Money value={valor.entrada} onChange={set("entrada")} /></Fld>}
      </div>
      {prev.length > 0 && <div className="parc-prev">{prev.map((p) => <span key={p.numero}><b>{p.numero}ª</b> {brl(p.valor)} <span className="muted">{fdate(p.vencimento)}</span></span>)}</div>}
    </>
  );
}

// ---------- Nova venda ----------
function NovaVenda({ exc, ag, embarques, viajantes, vendas, espera, toast, onClose, onCriada, onViajanteCriado }) {
  const doTel = espera ? viajantes.find((v) => soDigitos(v.telefone) && soDigitos(v.telefone).slice(-9) === soDigitos(espera.telefone).slice(-9)) : null;
  const [viaj, setViaj] = useState(doTel || null);
  const [novoViaj, setNovoViaj] = useState(Boolean(espera && !doTel));
  const [f, setF] = useState({ valor_bruto: exc.preco_passageiro ?? "", desconto: "", embarque_id: embarques[0]?.id || "", poltrona: "", forma_prevista: "pix", observacoes: "" });
  const prazo = exc.data_ida ? new Date(new Date(exc.data_ida).getTime() - (Number(ag.regras_decisao?.quitacao_dias_antes) || 15) * 86400000).toISOString().slice(0, 10) : null;
  const [plano, setPlano] = useState({ qtd: 1, primeiro: todayISO(), entrada: "" });
  const [sinal, setSinal] = useState({ valor: "", forma: "pix" });
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState("");
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const total = Math.max(0, n(f.valor_bruto) - n(f.desconto));
  const ocupadas = new Set(vendas.filter(ATIVA).map((s) => s.poltrona).filter(Boolean));
  const livres = exc.capacidade_max ? Array.from({ length: exc.capacidade_max }, (_, i) => i + 1).filter((p) => !ocupadas.has(p)) : [];
  const jaTem = viaj && vendas.some((s) => ATIVA(s) && s.viajante_id === viaj.id);
  const prev = previaParcelas(total, plano.qtd, plano.primeiro, plano.entrada);
  const ultimaParcela = prev[prev.length - 1]?.vencimento;

  const salvar = async () => {
    if (!viaj) { setErro("Escolha ou cadastre o viajante."); return; }
    if (jaTem) { setErro("Este viajante já tem passagem ativa nesta excursão."); return; }
    if (f.valor_bruto === "" || n(f.valor_bruto) < 0) { setErro("Informe o valor da passagem."); return; }
    if (n(f.desconto) > n(f.valor_bruto)) { setErro("O desconto não pode ser maior que o valor."); return; }
    if (n(sinal.valor) > total) { setErro("O valor recebido agora é maior que o total da venda."); return; }
    setBusy(true); setErro("");
    try {
      const s = await db.salvar("vendas", { ...f, excursao_id: exc.id, agencia_id: ag.id, viajante_id: viaj.id, desconto: n(f.desconto), poltrona: f.poltrona ? Number(f.poltrona) : null, embarque_id: f.embarque_id || null });
      if (total > 0) await db.gerarParcelas(s.id, plano.qtd, plano.primeiro, plano.qtd > 1 ? n(plano.entrada) : null);
      if (n(sinal.valor) > 0) await db.salvar("pagamentos", { venda_id: s.id, agencia_id: ag.id, valor: n(sinal.valor), forma: sinal.forma, pago_em: todayISO(), tipo: "pagamento" });
      toast("Venda registrada"); await onCriada(s.id);
    } catch (e) { setErro(db.msgErro(e)); setBusy(false); }
  };

  return (
    <>
      <Modal title="Nova venda" wide onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy} onClick={salvar}>{busy ? "Registrando…" : "Registrar venda"}</button></>}>
        {erro && <div className="alert red" style={{ marginBottom: 14 }}><AlertTriangle size={16} />{erro}</div>}
        {espera && <div className="alert blue" style={{ marginBottom: 12 }}><Hourglass size={16} /><span>Venda para {espera.nome}, da lista de espera{espera.quantidade > 1 ? ` (pediu ${espera.quantidade} vagas: registre uma venda por pessoa)` : ""}.</span></div>}
        <div className="sec" style={{ marginTop: 0 }}>Viajante</div>
        {viaj ? (
          <div className="chip-resp" style={{ marginBottom: 6 }}>
            <b>{viaj.nome_completo}</b><span className="muted">{[viaj.cpf && formatarCpf(viaj.cpf), viaj.telefone].filter(Boolean).join(" · ")}</span>
            <button className="ib" aria-label="Trocar viajante" onClick={() => setViaj(null)}><X size={14} /></button>
          </div>
        ) : (
          <div className="row" style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 240 }}><BuscaViajante viajantes={viajantes} onPick={setViaj} autoFocus /></div>
            <button className="btn" onClick={() => setNovoViaj(true)}><UserPlus size={15} />Cadastrar novo</button>
          </div>
        )}
        {viaj && pendenciasCadastro(viaj, exc.data_ida).length > 0 && <p className="note" style={{ color: "#93600E" }}><AlertTriangle size={14} />Falta para o seguro: {pendenciasCadastro(viaj, exc.data_ida).join(", ")}. Dá para vender agora e completar depois.</p>}
        {jaTem && <div className="alert orange" style={{ marginTop: 8 }}><AlertTriangle size={16} />Este viajante já tem passagem ativa nesta excursão.</div>}

        <div className="sec">Passagem</div>
        <div className="form form3">
          <Fld label="Valor"><Money value={f.valor_bruto} onChange={set("valor_bruto")} /></Fld>
          <Fld label="Desconto"><Money value={f.desconto} onChange={set("desconto")} /></Fld>
          <Fld label="Total"><div className="inp" style={{ background: "#F4F8F9", fontWeight: 700 }}>{brl(total)}</div></Fld>
          <Fld label="Embarque"><Sel value={f.embarque_id} onChange={set("embarque_id")} opts={[["", embarques.length ? "A definir" : "Cadastre na aba Resumo"], ...embarques.map((e) => [e.id, `${e.horario ? String(e.horario).slice(0, 5) + " · " : ""}${e.local}`])]} /></Fld>
          <Fld label="Poltrona" hint={exc.capacidade_max ? `${livres.length} livres` : "Defina a capacidade"}><Sel value={String(f.poltrona)} onChange={set("poltrona")} opts={[["", "A definir"], ...livres.map((p) => [String(p), `Poltrona ${p}`])]} /></Fld>
          <Fld label="Forma de pagamento prevista"><Sel value={f.forma_prevista} onChange={set("forma_prevista")} opts={FORMAS} /></Fld>
        </div>

        {total > 0 && <>
          <div className="sec">Parcelas</div>
          <PlanoParcelas total={total} valor={plano} onChange={setPlano} />
          {prazo && ultimaParcela && ultimaParcela > prazo && <p className="note" style={{ color: "#93600E" }}><CalendarClock size={14} />A última parcela vence depois de {fdate(prazo)}, o prazo de quitação da sua regra ({ag.regras_decisao?.quitacao_dias_antes || 15} dias antes da viagem).</p>}
          <div className="sec">Recebido agora (opcional)</div>
          <div className="form form3">
            <Fld label="Valor recebido" hint="Sinal ou pagamento à vista"><Money value={sinal.valor} onChange={(x) => setSinal((s) => ({ ...s, valor: x }))} /></Fld>
            <Fld label="Forma"><Sel value={sinal.forma} onChange={(x) => setSinal((s) => ({ ...s, forma: x }))} opts={FORMAS} /></Fld>
          </div>
        </>}
        <Fld label="Observações" full><Ta value={f.observacoes} onChange={set("observacoes")} /></Fld>
      </Modal>
      {novoViaj && <ViajanteForm initial={{ agencia_id: ag.id, ...(espera ? { nome_completo: espera.nome, telefone: espera.telefone || "", email: espera.email || "" } : {}) }} viajantes={viajantes} dataViagem={exc.data_ida} titulo="Cadastrar viajante" onClose={() => setNovoViaj(false)}
        onSave={async (row) => { const v = await db.salvar("viajantes", row); onViajanteCriado(v); setViaj(v); setNovoViaj(false); toast("Viajante cadastrado"); }} />}
    </>
  );
}

// ---------- Detalhe da venda ----------
function VendaDetalhe({ s, v, V, exc, ag, embarques, vendas, parcelas, pagamentos, links = [], viajantes, pode, dono, toast, ask, onClose, recarregar }) {
  const hoje = todayISO();
  const sit = situacaoVenda(s, parcelas, hoje);
  const ativa = ATIVA(s);
  const [pag, setPag] = useState(null);
  const [plano, setPlano] = useState(null);
  const [edit, setEdit] = useState(false);
  const [editViaj, setEditViaj] = useState(false);
  const [novoLink, setNovoLink] = useState(false);
  const cred = credito(s);
  const [busy, setBusy] = useState(false);
  const resp = v.responsavel_id ? V[v.responsavel_id] : null;
  const fone = v.telefone || resp?.telefone;
  const [menuMsg, setMenuMsg] = useState(false);
  const portal = s.portal_token ? db.urlPortal(s.portal_token) : null;
  const emb = embarques.find((e) => e.id === s.embarque_id) || null;
  const abrirMsg = (tipo) => {
    setMenuMsg(false);
    const texto = mensagem({ tipo, agencia: ag, excursao: exc, viajante: v, venda: s, embarque: emb, saldo: sit.saldo, emAtraso: sit.emAtraso, proximo: sit.proximo, portalUrl: portal });
    const url = linkWhats(fone, texto);
    if (url) window.open(url, "_blank", "noopener");
    else { navigator.clipboard?.writeText(texto).catch(() => {}); toast("Sem WhatsApp válido no cadastro: a mensagem foi copiada."); }
  };
  const docCtx = async () => ({ agencia: { ...ag, contrato_clausulas: await db.clausulasAgencia(ag.id).catch(() => "") }, excursao: exc, viajante: v, responsavel: resp, venda: s, parcelas, embarque: emb });
  const contrato = async () => { try { await gerarContrato(await docCtx()); } catch (e) { toast("Não foi possível gerar o contrato.", "err"); } };
  const recibo = async (p) => { try { await gerarRecibo({ ...(await docCtx()), pagamento: p }); } catch (e) { toast("Não foi possível gerar o recibo.", "err"); } };
  const run = async (fn, ok) => { setBusy(true); try { await fn(); if (ok) toast(ok); await recarregar(); } catch (e) { toast(db.msgErro(e), "err"); } setBusy(false); };

  return (
    <>
      <Modal title={v.nome_completo || "Venda"} wide onClose={onClose} footer={<>
        {dono && <button className="btn danger" style={{ marginRight: "auto" }} onClick={() => ask({ title: "Excluir esta venda?", message: "A venda, as parcelas e os pagamentos lançados serão apagados. Para desistências, prefira “Cancelar venda”, que mantém o histórico.", cta: "Excluir venda", danger: true, onConfirm: () => run(async () => { await db.excluir("vendas", s.id); onClose(); }, "Venda excluída") })}><Trash2 size={15} />Excluir</button>}
        {pode && ativa && <button className="btn" onClick={() => ask({ title: "Cancelar esta venda?", message: `A vaga${s.poltrona ? ` e a poltrona ${s.poltrona}` : ""} ficam livres e as parcelas em aberto são canceladas. O que já foi pago (${brl(s.valor_pago)}) continua registrado; se houver devolução, lance depois como reembolso.`, cta: "Cancelar venda", danger: true, onConfirm: () => run(() => db.cancelarVenda(s.id, "Cancelada pelo organizador"), "Venda cancelada") })}><Ban size={15} />Cancelar venda</button>}
        <button className="btn pri" onClick={onClose}>Fechar</button>
      </>}>
        <div className="row" style={{ gap: 8, marginBottom: 14 }}>
          <span className={`badge ${STATUS_VENDA_COR[s.status]}`}>{STATUS_LABEL[s.status]}</span>
          {sit.emAtraso > 0 && <span className="badge b-red">{brl(sit.emAtraso)} em atraso</span>}
          {s.poltrona && <span className="badge"><Armchair size={11} /> Poltrona {s.poltrona}</span>}
          {s.embarque_id && embarques.find((e) => e.id === s.embarque_id) && <span className="badge"><MapPin size={11} /> {embarques.find((e) => e.id === s.embarque_id).local}</span>}
          {s.codigo_embarque && ativa && <span className="badge" title="Código de embarque (também está no QR do portal)"><QrCode size={11} /> {s.codigo_embarque}</span>}
          {s.checkin_em && <span className="badge b-green"><CheckCircle2 size={11} /> Embarcou</span>}
          {s.cancelada_em && <span className="muted" style={{ fontSize: 12.5 }}>cancelada em {fdate(String(s.cancelada_em).slice(0, 10))}</span>}
        </div>

        <div className="minis" style={{ marginTop: 0 }}>
          <div><span>Valor</span><b>{brl(s.valor_final)}</b>{n(s.desconto) > 0 && <small className="muted" style={{ display: "block", fontSize: 11 }}>desconto {brl(s.desconto)}</small>}</div>
          <div><span>Pago</span><b style={{ color: "var(--green)" }}>{brl(s.valor_pago)}</b></div>
          <div><span>Saldo</span><b style={{ color: sit.saldo > 0 ? "var(--red)" : undefined }}>{brl(sit.saldo)}</b></div>
        </div>

        <div className="row" style={{ marginTop: 14 }}>
          {pode && ativa && sit.saldo > 0 && <button className="btn sm pri" onClick={() => setPag({ tipo: "pagamento", valor: sit.emAtraso > 0 ? sit.emAtraso : (sit.proximo ? Math.min(sit.saldo, n(sit.proximo.valor)) : sit.saldo), forma: s.forma_prevista || "pix", pago_em: hoje })}><Wallet size={14} />Registrar pagamento</button>}
          {pode && !ativa && n(s.valor_pago) > 0 && <button className="btn sm" onClick={() => setPag({ tipo: "reembolso", valor: n(s.valor_pago), forma: "pix", pago_em: hoje })}><Undo2 size={14} />Registrar reembolso</button>}
          {pode && ativa && sit.saldo >= 0.5 && <button className="btn sm" onClick={() => setNovoLink(true)}><Link2 size={14} />Link de pagamento</button>}
          <div className="drop">
            <button className="btn sm" onClick={() => setMenuMsg((x) => !x)} aria-expanded={menuMsg}><MessageCircle size={14} />WhatsApp<ChevronDown size={13} /></button>
            {menuMsg && <div className="drop-menu" onMouseLeave={() => setMenuMsg(false)}>
              {TIPOS_MENSAGEM.filter(([k]) => (k !== "cobranca" || sit.saldo >= 0.5) && (ativa || k === "pesquisa")).map(([k, l]) => <button key={k} onClick={() => abrirMsg(k)}><MessageCircle size={15} /><span><b>{l}</b>{k === "cobranca" && sit.emAtraso > 0 && <small>{brl(sit.emAtraso)} em atraso</small>}</span></button>)}
            </div>}
          </div>
          {portal && ativa && <button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(portal); toast("Link do portal copiado"); } catch (e) { toast(portal); } }} title="Página pessoal do viajante: embarque, QR code, pagamentos e dados"><Copy size={14} />Link do portal</button>}
          {portal && <a className="btn sm ghost" href={portal} target="_blank" rel="noreferrer" title="Ver como o viajante vê"><ExternalLink size={14} /></a>}
          <button className="btn sm" onClick={contrato}><FileSignature size={14} />Contrato</button>
          {pode && ativa && <button className="btn sm" onClick={() => setEdit(true)}><Pencil size={14} />Editar venda</button>}
          {pode && <button className="btn sm" onClick={() => setEditViaj(true)}><Pencil size={14} />Dados do viajante</button>}
        </div>

        {cred > 0 && <div className="alert orange" style={{ marginTop: 14 }}><AlertTriangle size={16} /><span>Pago {brl(cred)} a mais que o valor da passagem (dois links pagos ao mesmo tempo, por exemplo). Devolva pelo painel do Stripe: o reembolso é registrado aqui automaticamente.</span></div>}
        {pag && (
          <div className="benefit" style={{ marginTop: 14 }}>
            <b style={{ fontSize: 13.5 }}>{pag.tipo === "reembolso" ? "Reembolso ao viajante" : "Pagamento recebido"}</b>
            <div className="form form3" style={{ marginTop: 10 }}>
              <Fld label="Valor"><Money value={pag.valor} onChange={(x) => setPag((p) => ({ ...p, valor: x }))} /></Fld>
              <Fld label="Forma"><Sel value={pag.forma} onChange={(x) => setPag((p) => ({ ...p, forma: x }))} opts={FORMAS} /></Fld>
              <Fld label="Data"><Inp type="date" value={pag.pago_em} onChange={(x) => setPag((p) => ({ ...p, pago_em: x }))} /></Fld>
              <Fld label="Observação" full><Inp value={pag.observacao || ""} onChange={(x) => setPag((p) => ({ ...p, observacao: x }))} placeholder="Ex.: comprovante no WhatsApp" /></Fld>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn sm" onClick={() => setPag(null)}>Cancelar</button>
              <button className="btn sm pri" disabled={busy || !(n(pag.valor) > 0)} onClick={() => run(async () => { await db.salvar("pagamentos", { ...pag, venda_id: s.id, agencia_id: ag.id, valor: n(pag.valor) }); setPag(null); }, pag.tipo === "reembolso" ? "Reembolso registrado" : "Pagamento registrado")}><CheckCircle2 size={14} />Confirmar</button>
            </div>
          </div>
        )}

        <div className="grid g2" style={{ gap: 18, marginTop: 6, alignItems: "start" }}>
          <div>
            <div className="sec">Parcelas {pode && ativa && n(s.valor_final) > 0 && !plano && <button className="btn sm ghost" style={{ marginLeft: "auto", padding: "2px 6px" }} onClick={() => setPlano({ qtd: Math.max(1, parcelas.filter((p) => p.status !== "cancelada").length || 1), primeiro: parcelas[0]?.vencimento || hoje, entrada: "" })}><CalendarClock size={13} />{parcelas.length ? "Refazer" : "Definir"}</button>}</div>
            {plano ? (
              <div style={{ marginTop: 8 }}>
                <PlanoParcelas total={n(s.valor_final)} valor={plano} onChange={setPlano} />
                <p className="note" style={{ marginTop: 6 }}><Info size={14} />Os pagamentos já lançados continuam valendo e quitam as primeiras parcelas.</p>
                <div className="row" style={{ marginTop: 8 }}><button className="btn sm" onClick={() => setPlano(null)}>Cancelar</button><button className="btn sm pri" disabled={busy} onClick={() => run(async () => { await db.gerarParcelas(s.id, plano.qtd, plano.primeiro, plano.qtd > 1 ? n(plano.entrada) : null); setPlano(null); }, "Parcelas atualizadas")}>Salvar parcelas</button></div>
              </div>
            ) : !parcelas.length ? <p className="muted" style={{ fontSize: 13 }}>Sem parcelas definidas.</p> : (
              <table className="tbl compact"><tbody>
                {parcelas.map((p) => {
                  const atr = p.status === "pendente" && p.vencimento < hoje;
                  return <tr key={p.id} className={p.status === "cancelada" ? "off" : ""}><td><b>{p.numero}ª</b></td><td>{fdate(p.vencimento)}</td><td className="r">{brl(p.valor)}</td>
                    <td className="r">{p.status === "paga" ? <span className="badge b-green">Paga</span> : p.status === "cancelada" ? <span className="badge">Cancelada</span> : atr ? <span className="badge b-red">Atrasada</span> : <span className="badge b-sand">Em aberto</span>}</td></tr>;
                })}
              </tbody></table>
            )}
          </div>
          <div>
            <div className="sec">Pagamentos</div>
            {!pagamentos.length ? <p className="muted" style={{ fontSize: 13 }}>Nenhum pagamento lançado.</p> : (
              <table className="tbl compact"><tbody>
                {pagamentos.map((p) => (
                  <tr key={p.id}><td>{fdate(p.pago_em)}</td><td>{p.tipo === "reembolso" ? <span className="badge">Reembolso</span> : FORMA_LABEL[p.forma]}{p.origem === "stripe" && <span className="badge b-blue" style={{ marginLeft: 5 }}>Stripe</span>}{p.observacao && <div className="muted" style={{ fontSize: 11.5 }}>{p.observacao}</div>}</td>
                    <td className="r" style={{ color: p.tipo === "reembolso" ? "var(--red)" : undefined }}>{p.tipo === "reembolso" ? "−" : ""}{brl(p.valor)}</td>
                    <td className="r" style={{ width: 64, whiteSpace: "nowrap" }}><button className="ib" aria-label="Recibo em PDF" title="Recibo em PDF" onClick={() => recibo(p)}><ReceiptText size={14} /></button>{dono && p.origem === "manual" && <button className="ib dng" aria-label="Excluir pagamento" onClick={() => ask({ title: "Excluir este lançamento?", message: `${p.tipo === "reembolso" ? "Reembolso" : "Pagamento"} de ${brl(p.valor)} em ${fdate(p.pago_em)}. O saldo e as parcelas são recalculados.`, cta: "Excluir", danger: true, onConfirm: () => run(() => db.excluir("pagamentos", p.id), "Lançamento excluído") })}><Trash2 size={14} /></button>}</td></tr>
                ))}
              </tbody></table>
            )}
          </div>
        </div>
        {links.length > 0 && <>
          <div className="sec">Links de pagamento</div>
          <table className="tbl compact"><tbody>
            {links.map((l) => (
              <tr key={l.id} className={l.status === "cancelado" ? "off" : ""}>
                <td>{String(l.descricao).split(" — ")[0]}<div className="muted" style={{ fontSize: 11.5 }}>criado em {fdate(String(l.created_at).slice(0, 10))}</div></td>
                <td className="r">{brl(l.valor)}</td>
                <td className="r">{l.status === "pago" ? <span className="badge b-green">Pago</span> : l.status === "cancelado" ? <span className="badge">Cancelado</span> : <span className="badge b-blue">Aguardando</span>}</td>
                <td className="r" style={{ whiteSpace: "nowrap", width: 70 }}>{l.status === "ativo" && <>
                  <button className="ib" aria-label="Copiar link" onClick={async () => { try { await navigator.clipboard.writeText(db.urlLink(l.token)); toast("Link copiado"); } catch (e) { toast(db.urlLink(l.token)); } }}><Copy size={14} /></button>
                  {pode && <button className="ib dng" aria-label="Cancelar link" onClick={() => run(() => db.cancelarLink(l.id), "Link cancelado")}><X size={14} /></button>}
                </>}</td>
              </tr>
            ))}
          </tbody></table>
        </>}
        {s.observacoes && <><div className="sec">Observações</div><p style={{ whiteSpace: "pre-wrap", margin: "6px 0 0", fontSize: 13.5 }}>{s.observacoes}</p></>}
      </Modal>
      {novoLink && <LinkPagamento s={s} v={v} resp={resp} exc={exc} ag={ag} parcelas={parcelas} sit={sit} toast={toast} onClose={() => setNovoLink(false)} onCriado={recarregar} />}
      {edit && <EditarVenda s={s} exc={exc} embarques={embarques} vendas={vendas} onClose={() => setEdit(false)} onSave={async (row) => {
        await db.salvar("vendas", row);
        const ativas = parcelas.filter((p) => p.status !== "cancelada");
        const mudouValor = n(row.valor_bruto) - n(row.desconto) !== n(s.valor_final);
        if (mudouValor && ativas.length && n(row.valor_bruto) - n(row.desconto) > 0) await db.gerarParcelas(s.id, ativas.length, ativas[0].vencimento, null);
        setEdit(false); toast(mudouValor && ativas.length ? "Venda atualizada e parcelas redistribuídas" : "Venda atualizada"); await recarregar();
      }} />}
      {editViaj && <ViajanteForm initial={v} viajantes={viajantes} dataViagem={exc.data_ida} onClose={() => setEditViaj(false)} onSave={async (row) => { await db.salvar("viajantes", row); setEditViaj(false); toast("Viajante atualizado"); await recarregar(); }} />}
    </>
  );
}

function EditarVenda({ s, exc, embarques, vendas, onSave, onClose }) {
  const [f, setF] = useState({ id: s.id, valor_bruto: s.valor_bruto, desconto: s.desconto || "", embarque_id: s.embarque_id || "", poltrona: s.poltrona || "", forma_prevista: s.forma_prevista || "pix", observacoes: s.observacoes || "" });
  const [erro, setErro] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const ocupadas = new Set(vendas.filter((x) => ATIVA(x) && x.id !== s.id).map((x) => x.poltrona).filter(Boolean));
  const livres = exc.capacidade_max ? Array.from({ length: exc.capacidade_max }, (_, i) => i + 1).filter((p) => !ocupadas.has(p)) : [];
  const salvar = async () => {
    if (n(f.desconto) > n(f.valor_bruto)) { setErro("O desconto não pode ser maior que o valor."); return; }
    setBusy(true); setErro("");
    try { await onSave({ ...f, desconto: n(f.desconto), poltrona: f.poltrona ? Number(f.poltrona) : null, embarque_id: f.embarque_id || null }); } catch (e) { setErro(db.msgErro(e)); setBusy(false); }
  };
  return (
    <Modal title="Editar venda" onClose={onClose} footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : "Salvar"}</button></>}>
      {erro && <div className="alert red" style={{ marginBottom: 14 }}>{erro}</div>}
      <div className="form">
        <Fld label="Valor"><Money value={f.valor_bruto} onChange={set("valor_bruto")} /></Fld>
        <Fld label="Desconto"><Money value={f.desconto} onChange={set("desconto")} /></Fld>
        <Fld label="Embarque"><Sel value={f.embarque_id} onChange={set("embarque_id")} opts={[["", "A definir"], ...embarques.map((e) => [e.id, e.local])]} /></Fld>
        <Fld label="Poltrona"><Sel value={String(f.poltrona)} onChange={set("poltrona")} opts={[["", "A definir"], ...livres.map((p) => [String(p), `Poltrona ${p}`])]} /></Fld>
        <Fld label="Forma prevista"><Sel value={f.forma_prevista} onChange={set("forma_prevista")} opts={FORMAS} /></Fld>
        <Fld label="Observações" full><Ta value={f.observacoes} onChange={set("observacoes")} /></Fld>
      </div>
      {(n(f.valor_bruto) !== n(s.valor_bruto) || n(f.desconto) !== n(s.desconto)) && <p className="note" style={{ color: "#93600E" }}><Info size={14} />O valor mudou: as parcelas em aberto serão redistribuídas com o novo total, mantendo a quantidade e as datas. Os pagamentos já lançados continuam valendo.</p>}
    </Modal>
  );
}

// ---------- Link de pagamento (Pix e cartão pelo Stripe da agência) ----------
function LinkPagamento({ s, v, resp, exc, ag, parcelas, sit, toast, onClose, onCriado }) {
  const hoje = todayISO();
  const dev = devidoPorParcela(s, parcelas).filter((p) => p.devido >= 0.5);
  const opcoes = [
    ...(sit.emAtraso >= 0.5 ? [{ k: "atraso", t: "Parcelas em atraso", d: `${brl(sit.emAtraso)} · ${pl(sit.qtdAtraso, "parcela vencida", "parcelas vencidas")}` }] : []),
    ...dev.filter((p) => p.vencimento >= hoje).slice(0, 3).map((p) => ({ k: `parcela:${p.id}`, t: `Parcela ${p.numero}`, d: `${brl(p.devido)} · vence em ${fdate(p.vencimento)}` })),
    { k: "saldo", t: "Saldo total", d: brl(sit.saldo) },
    { k: "valor", t: "Outro valor", d: "Você define (até o saldo)" },
  ];
  const [op, setOp] = useState(opcoes[0].k);
  const [valor, setValor] = useState("");
  const [busy, setBusy] = useState(false);
  const [gerado, setGerado] = useState(null);
  const [erro, setErro] = useState("");
  const fone = v.telefone || resp?.telefone;
  const formas = [ag.stripe_pix && (ag.pagamento_formas || []).includes("pix") && "Pix", ag.stripe_cartao && (ag.pagamento_formas || []).includes("cartao") && "cartão"].filter(Boolean).join(" ou ");
  const gerar = async () => {
    setBusy(true); setErro("");
    try {
      const [modo, parcela] = op.split(":");
      const r = await db.criarLink(s.id, modo, parcela, modo === "valor" ? n(valor) : null);
      setGerado({ ...r, url: db.urlLink(r.token) }); await onCriado();
    } catch (e) { setErro(db.msgErro(e)); }
    setBusy(false);
  };
  const msg = gerado ? `Olá, ${primeiroNome(v.nome_completo)}! Segue o link para pagar ${String(gerado.descricao).split(" — ")[0].toLowerCase()} da excursão ${exc.titulo}: ${brl(gerado.valor)}${formas ? ` (${formas})` : ""}.\n${gerado.url}\nA confirmação é automática. Obrigado! ${ag.nome}` : "";
  if (!ag.stripe_pronto) return (
    <Modal title="Link de pagamento" onClose={onClose} footer={<button className="btn pri" onClick={onClose}>Entendi</button>}>
      <div className="alert orange"><AlertTriangle size={16} /><span>{ag.papel === "dono" ? "Conecte a conta Stripe da agência em Agência > Pagamentos online para enviar links com Pix e cartão." : "A agência ainda não ativou os pagamentos online. Peça ao titular para conectar a conta Stripe em Agência > Pagamentos online."}</span></div>
    </Modal>
  );
  return (
    <Modal title={gerado ? "Link pronto" : "Link de pagamento"} onClose={onClose} footer={gerado ? <button className="btn pri" onClick={onClose}>Concluir</button> : <><button className="btn" onClick={onClose}>Cancelar</button><button className="btn pri" disabled={busy || (op === "valor" && !(n(valor) >= 0.5))} onClick={gerar}><Link2 size={15} />{busy ? "Gerando…" : "Gerar link"}</button></>}>
      {erro && <div className="alert red" style={{ marginBottom: 12 }}><AlertTriangle size={16} />{erro}</div>}
      {!gerado ? (
        <>
          <p className="muted" style={{ marginTop: 0, fontSize: 13.5 }}>O viajante paga com {formas || "Pix ou cartão"} no site seguro do Stripe e o dinheiro cai na conta da agência. A baixa da parcela é automática.</p>
          {opcoes.map((o) => (
            <label key={o.k} className={`opcao ${op === o.k ? "on" : ""}`}>
              <input type="radio" name="op" checked={op === o.k} onChange={() => setOp(o.k)} />
              <span><b>{o.t}</b><small>{o.d}</small></span>
            </label>
          ))}
          {op === "valor" && <Fld label="Valor do link"><Money value={valor} onChange={setValor} /></Fld>}
        </>
      ) : (
        <>
          <div className="alert green"><CheckCircle2 size={16} /><span>{String(gerado.descricao).split(" — ")[0]}: <b>{brl(gerado.valor)}</b>. O link não expira; se o saldo mudar, ele cobra só o que faltar.</span></div>
          <div className="linkbox"><input className="inp" readOnly value={gerado.url} onFocus={(e) => e.target.select()} /><button className="btn sm" onClick={async () => { try { await navigator.clipboard.writeText(gerado.url); toast("Link copiado"); } catch (e) { toast("Selecione o link e copie.", "err"); } }}><Copy size={14} />Copiar</button></div>
          <div className="row" style={{ marginTop: 12 }}>
            {fone && wa(fone, msg) && <a className="btn sm pri" href={wa(fone, msg)} target="_blank" rel="noreferrer"><MessageCircle size={14} />Enviar pelo WhatsApp</a>}
            {!fone && <span className="muted" style={{ fontSize: 12.5 }}>Sem telefone no cadastro: copie o link e envie como preferir.</span>}
          </div>
        </>
      )}
    </Modal>
  );
}
