// Viagem por excursão: campos da viagem, aba da oferta de excursão e o card do Dashboard.
import React from "react";
import { Bus, MapPin, Armchair, BedDouble, MessageCircle, ExternalLink, Clock, Ticket, Luggage, FileText, ShieldCheck } from "lucide-react";
import { Fld, Inp, Sel, Ta } from "./ui";
import { VEICULOS, VEICULO_LABEL, COMODIDADES, INCLUI, situacaoEmbarque } from "../lib/excursao";
import { todayISO } from "../lib/format";

const TRI = [["", "Não informado"], ["sim", "Sim"], ["nao", "Não"]];
const Chips = ({ itens, valor = [], onChange }) => (
  <div className="row" style={{ gap: 6 }}>{itens.map((x) => { const on = valor.includes(x); return <button type="button" key={x} className={`chip ${on ? "on" : ""}`} aria-pressed={on} onClick={() => onChange(on ? valor.filter((y) => y !== x) : [...valor, x])}>{x}</button>; })}</div>
);

/** Seção “Excursão” do formulário da viagem (dados de quem já comprou ou está para comprar). */
export function CamposExcursaoViagem({ exc = {}, onChange }) {
  const set = (k, v) => onChange({ ...exc, [k]: v });
  return <>
    <div className="sec">Excursão</div>
    <div className="note full" style={{ marginTop: -4 }}>Preencha o que já souber. Ao selecionar uma oferta de excursão em Cotações, os dados do organizador e do ônibus vêm sozinhos.</div>
    <Fld label="Organizador ou agência"><Inp value={exc.organizer} onChange={(v) => set("organizer", v)} /></Fld>
    <Fld label="WhatsApp do organizador"><Inp value={exc.contact} onChange={(v) => set("contact", v)} placeholder="(00) 00000-0000" /></Fld>
    <Fld label="Cadastur do organizador"><Inp value={exc.cadastur} onChange={(v) => set("cadastur", v)} /></Fld>
    <Fld label="Local de embarque"><Inp value={exc.boarding} onChange={(v) => set("boarding", v)} placeholder="Ex.: Rodoviária, plataforma 3" /></Fld>
    <Fld label="Horário de saída"><Inp value={exc.departure} onChange={(v) => set("departure", v)} placeholder="Ex.: 22h" /></Fld>
    <Fld label="Chegada prevista na volta"><Inp value={exc.returnTime} onChange={(v) => set("returnTime", v)} placeholder="Ex.: domingo, 18h" /></Fld>
    <Fld label="Veículo"><Sel value={exc.vehicle || ""} onChange={(v) => set("vehicle", v)} opts={VEICULOS} /></Fld>
    <Fld label="Poltrona(s)"><Inp value={exc.seats} onChange={(v) => set("seats", v)} placeholder="Ex.: 13 e 14" /></Fld>
    <Fld label="Quarto e com quem"><Inp value={exc.room} onChange={(v) => set("room", v)} placeholder="Ex.: 204, com a Ana" /></Fld>
    <Fld label="O que está incluído" full><Chips itens={INCLUI} valor={exc.includes || []} onChange={(v) => set("includes", v)} /></Fld>
    <Fld label="O que não está incluído" full><Inp value={exc.notIncluded} onChange={(v) => set("notIncluded", v)} placeholder="Ex.: almoços, ingressos do parque" /></Fld>
    <Fld label="Bagagem permitida"><Inp value={exc.baggage} onChange={(v) => set("baggage", v)} placeholder="Ex.: 1 mala de 23 kg + 1 de mão" /></Fld>
    <Fld label="Documentos exigidos"><Inp value={exc.documents} onChange={(v) => set("documents", v)} placeholder="Ex.: RG; autorização para menores" /></Fld>
    <Fld label="Código da reserva"><Inp value={exc.code} onChange={(v) => set("code", v)} /></Fld>
    <Fld label="Link do portal ou da página da excursão" full hint="Se o organizador usa o Férias Planejadas, cole aqui o link do seu portal do viajante"><Inp value={exc.link} onChange={(v) => set("link", v)} placeholder="https://" /></Fld>
    <Fld label="Regras de desistência" full><Ta value={exc.cancelRules} onChange={(v) => set("cancelRules", v)} /></Fld>
  </>;
}

/** Aba “Excursão” da cotação (oferta de um organizador). */
export function AbaOfertaExcursao({ f, set }) {
  return <div className="form form3">
    <Fld label="Cadastur do organizador"><Inp value={f.cadastur} onChange={(v) => set("cadastur", v)} /></Fld>
    <Fld label="Fretamento registrado na ANTT" hint="Ônibus de turismo precisa de autorização"><Sel value={f.antt || ""} onChange={(v) => set("antt", v)} opts={TRI} /></Fld>
    <Fld label="Guia acompanhante"><Sel value={f.guide || ""} onChange={(v) => set("guide", v)} opts={TRI} /></Fld>
    <Fld label="Veículo"><Sel value={f.vehicle || ""} onChange={(v) => set("vehicle", v)} opts={VEICULOS} /></Fld>
    <Fld label="Local de embarque"><Inp value={f.boardingPlace} onChange={(v) => set("boardingPlace", v)} placeholder="Ex.: Rodoviária" /></Fld>
    <Fld label="Saída"><Inp value={f.departureTime} onChange={(v) => set("departureTime", v)} placeholder="Ex.: sexta, 22h" /></Fld>
    <Fld label="Comodidades do ônibus" full><Chips itens={COMODIDADES} valor={f.amenities || []} onChange={(v) => set("amenities", v)} /></Fld>
    <Fld label="O que está incluído" full><Chips itens={INCLUI} valor={f.includes || []} onChange={(v) => set("includes", v)} /></Fld>
    <Fld label="Duração do trajeto"><Inp value={f.flightDuration} onChange={(v) => set("flightDuration", v)} placeholder="Ex.: 9h" /></Fld>
    <Fld label="Paradas no caminho"><Inp value={f.stops} onChange={(v) => set("stops", v)} placeholder="Ex.: 2 paradas para lanche" /></Fld>
    <Fld label="Bagagem permitida"><Inp value={f.busBaggage} onChange={(v) => set("busBaggage", v)} /></Fld>
    <Fld label="Roteiro resumido" full><Ta value={f.excursionItinerary} onChange={(v) => set("excursionItinerary", v)} placeholder="Ex.: Dia 1 saída às 22h; Dia 2 city tour..." /></Fld>
  </div>;
}

export function DetalheOfertaExcursao({ q, Row }) {
  return <>
    <h3 style={{ margin: "0 0 6px", fontSize: 14 }}>Excursão</h3>
    <Row l="Veículo" v={q.vehicle ? VEICULO_LABEL[q.vehicle] : ""} />
    <Row l="Comodidades" v={(q.amenities || []).join(", ")} />
    <Row l="Guia" v={q.guide === "sim" ? "Sim" : q.guide === "nao" ? "Não" : ""} />
    <Row l="ANTT" v={q.antt === "sim" ? "Informado" : q.antt === "nao" ? "Não informado" : ""} />
    <Row l="Cadastur" v={q.cadastur} />
    <Row l="Embarque" v={[q.boardingPlace, q.departureTime].filter(Boolean).join(", ")} />
    <Row l="Trajeto" v={[q.flightDuration, q.stops].filter(Boolean).join(", ")} />
    <Row l="Inclui" v={(q.includes || []).join(", ")} />
    <Row l="Bagagem" v={q.busBaggage} />
    {q.excursionItinerary && <p className="muted" style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{q.excursionItinerary}</p>}
  </>;
}

const soDig = (t) => String(t || "").replace(/\D/g, "");
const whats = (t) => { let d = soDig(t); if (d.length < 10) return null; if (!d.startsWith("55") || d.length <= 11) d = "55" + d; return `https://wa.me/${d}`; };

/** Card do Dashboard com os dados da excursão. */
export function CardExcursao({ trip, go }) {
  const e = trip.excursao || {};
  const tem = Object.values(e).some((v) => (Array.isArray(v) ? v.length : v));
  const sit = situacaoEmbarque(trip, todayISO());
  const zap = whats(e.contact);
  const Item = ({ icon: I, l, v }) => (v ? <div className="exc-i"><I size={16} /><div><small>{l}</small><b>{v}</b></div></div> : null);
  return (
    <div className="card exc-card">
      <div className="row between" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10, flexWrap: "nowrap" }}><span className="exc-ic"><Bus size={20} /></span><div><h3 style={{ margin: 0 }}>Sua excursão</h3><div className="muted" style={{ fontSize: 13 }}>{e.organizer || "Organizador não informado"}{e.cadastur ? ` · Cadastur ${e.cadastur}` : ""}</div></div></div>
        <div className="row" style={{ gap: 6 }}>
          {sit && <span className="badge b-sand">{sit}</span>}
          {zap && <a className="btn sm" href={zap} target="_blank" rel="noreferrer"><MessageCircle size={14} />Organizador</a>}
          {e.link && <a className="btn sm" href={e.link} target="_blank" rel="noreferrer"><ExternalLink size={14} />Portal</a>}
        </div>
      </div>
      {!tem ? <p className="muted" style={{ margin: "12px 0 0", fontSize: 13.5 }}>Cadastre as ofertas em Cotações e comparativo ou preencha os dados da excursão em Minhas viagens &gt; Editar. <button className="btn ghost sm" style={{ padding: 0, color: "var(--ocean)" }} onClick={() => go("cotacoes")}>Ir para Cotações</button></p> : <>
        <div className="exc-grid">
          <Item icon={MapPin} l="Embarque" v={[e.boarding, e.departure].filter(Boolean).join(" · ")} />
          <Item icon={Bus} l="Veículo" v={e.vehicle ? VEICULO_LABEL[e.vehicle] : ""} />
          <Item icon={Armchair} l="Poltrona" v={e.seats} />
          <Item icon={BedDouble} l="Quarto" v={e.room} />
          <Item icon={Clock} l="Volta" v={e.returnTime} />
          <Item icon={Luggage} l="Bagagem" v={e.baggage} />
          <Item icon={FileText} l="Documentos" v={e.documents} />
          <Item icon={Ticket} l="Reserva" v={e.code} />
        </div>
        {(e.includes || []).length > 0 && <div className="exc-inc"><ShieldCheck size={14} /><span><b>Inclui:</b> {e.includes.join(", ")}{e.notIncluded ? <span className="muted"> · Não inclui: {e.notIncluded}</span> : ""}</span></div>}
      </>}
    </div>
  );
}
