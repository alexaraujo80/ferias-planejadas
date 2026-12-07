// Módulo Organizador de Excursões — agência, equipe e lista de excursões.
// A tela de cada excursão (resumo, cotações e ponto de equilíbrio) fica em ./Excursao.jsx.
import React, { useEffect, useState } from "react";
import { Bus, Plus, Users, Contact, Wallet, Building2, Crown, Copy, MessageCircle, Trash2, Info, Lock, CalendarDays, MapPin, UserPlus, LogOut, SlidersHorizontal, BarChart3, FileSignature, AlertTriangle } from "lucide-react";
import { Fld, Inp, Sel, Empty } from "../../components/ui";
import { brl, fdate } from "../../lib/format";
import * as db from "./lib/dados";
import Excursao, { ExcursaoForm, StatusBadge } from "./Excursao";
import Viajantes from "./Viajantes";
import { gerarAlertas, filtrarDispensados } from "./lib/alertas";
import { contextoChecklist } from "./lib/checklist";
import Financeiro from "./Financeiro";
import PagamentosOnline from "./PagamentosOnline";
import Painel from "./Painel";
import { CLAUSULAS_PADRAO } from "./lib/documentos";

export const PAPEL_LABEL = { dono: "Titular", vendedor: "Vendedor", leitura: "Só leitura" };
const PAPEL_DESC = { vendedor: "Cadastra viajantes, registra vendas e pagamentos e exporta listas. Não vê cotações, custos nem lucro.", leitura: "Só consulta excursões, passageiros e vendas." };
const PLANO_LABEL = { free: "Gratuito", organizador: "Organizador", agencia: "Agência" };
const CONVITE_KEY = "fp-convite-agencia";
const AG_KEY = "fp-agencia-ativa";
const STRIPE_KEY = "fp-agencia-stripe";

const diasAte = (ts) => (ts ? Math.max(0, Math.ceil((new Date(ts).getTime() - Date.now()) / 86400000)) : 0);
function planoTexto(a) {
  const d = diasAte(a.teste_ate);
  if (a.em_teste) return `Teste do plano Agência: ${d} dia${d === 1 ? "" : "s"}`;
  return `Plano ${PLANO_LABEL[a.plano] || a.plano}`;
}

export default function OrganizadorPage({ storeMode, toast, ask, go, plan, me }) {
  const [agencias, setAgencias] = useState(null);
  const [agId, setAgId] = useState(() => { try { return localStorage.getItem(AG_KEY) || ""; } catch (e) { return ""; } });
  const [tela, setTela] = useState(() => { try { return localStorage.getItem(STRIPE_KEY) ? { k: "config", stripe: true } : { k: "excursoes" }; } catch (e) { return { k: "excursoes" }; } });
  useEffect(() => { try { localStorage.removeItem(STRIPE_KEY); } catch (e) { /* ignore */ } }, []);
  const [erro, setErro] = useState("");

  const carregar = async () => {
    try { const r = await db.minhasAgencias(); setAgencias(r || []); setErro(""); return r || []; }
    catch (e) { setErro(db.msgErro(e)); setAgencias([]); return []; }
  };
  useEffect(() => {
    if (storeMode !== "cloud") return;
    (async () => {
      let tok = null; try { tok = localStorage.getItem(CONVITE_KEY); } catch (e) { /* sem acesso */ }
      if (tok) {
        try { localStorage.removeItem(CONVITE_KEY); } catch (e) { /* ignore */ }
        try { const r = await db.aceitarConvite(tok); setAgId(r.agencia_id); toast(`Você entrou na equipe da “${r.nome}” como ${PAPEL_LABEL[r.papel]}.`); }
        catch (e) { toast(db.msgErro(e), "err"); }
      }
      await carregar();
    })();
  }, [storeMode]); // eslint-disable-line

  if (storeMode !== "cloud") return <div className="card"><Empty icon={Bus} title="Excursões na versão em nuvem" text="O módulo de agências e excursões usa a nuvem para que a equipe trabalhe junta. Configure o Supabase (veja o README) para ativá-lo." /></div>;
  if (agencias === null) return <div className="card"><Empty icon={Bus} title="Carregando sua agência…" text="Só um instante." /></div>;
  if (!agencias.length) return <CriarAgencia erro={erro} toast={toast} onCriada={async (id) => { setAgId(id); await carregar(); }} />;

  const ag = agencias.find((a) => a.id === agId) || agencias[0];
  const dono = ag.papel === "dono";
  const lim = ag.limites || {};
  const escolherAg = (id) => { setAgId(id); setTela({ k: "excursoes" }); try { localStorage.setItem(AG_KEY, id); } catch (e) { /* ignore */ } };
  const ctx = { ag, dono, lim, toast, ask, go, recarregarAg: carregar, plan, me };

  return (
    <div className="grid orgmod" style={{ gap: 18 }}>
      <div className="card agbar">
        <div className="agbar-id">
          <div className="typeic"><Building2 size={18} /></div>
          <div style={{ minWidth: 0 }}>
            {agencias.length > 1
              ? <select className="agsel" value={ag.id} onChange={(e) => escolherAg(e.target.value)} aria-label="Agência">{agencias.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
              : <b className="agname">{ag.nome}</b>}
            <div className="muted" style={{ fontSize: 12.5 }}>{PAPEL_LABEL[ag.papel]} · {planoTexto(ag)}</div>
          </div>
        </div>
        <div className="tabs">
          <button className={tela.k === "excursoes" || tela.k === "excursao" ? "on" : ""} onClick={() => setTela({ k: "excursoes" })}><Bus size={14} style={{ verticalAlign: -2, marginRight: 5 }} />Excursões</button>
          {dono && <button className={tela.k === "painel" ? "on" : ""} onClick={() => setTela({ k: "painel" })}><BarChart3 size={14} style={{ verticalAlign: -2, marginRight: 5 }} />Painel</button>}
          <button className={tela.k === "viajantes" ? "on" : ""} onClick={() => setTela({ k: "viajantes" })}><Contact size={14} style={{ verticalAlign: -2, marginRight: 5 }} />Viajantes</button>
          <button className={tela.k === "financeiro" ? "on" : ""} onClick={() => setTela({ k: "financeiro" })}><Wallet size={14} style={{ verticalAlign: -2, marginRight: 5 }} />Financeiro</button>
          <button className={tela.k === "equipe" ? "on" : ""} onClick={() => setTela({ k: "equipe" })}><Users size={14} style={{ verticalAlign: -2, marginRight: 5 }} />Equipe</button>
          {dono && <button className={tela.k === "config" ? "on" : ""} onClick={() => setTela({ k: "config" })}><SlidersHorizontal size={14} style={{ verticalAlign: -2, marginRight: 5 }} />Agência</button>}
        </div>
      </div>

      {dono && ag.plano === "free" && (
        <div className="banner" style={{ margin: 0 }}>
          <Crown size={18} color="#167D9A" />
          <span style={{ flex: 1 }}>No plano Gratuito você planeja 1 excursão por vez: cotações, ponto de equilíbrio e simulador. Para abrir vendas e montar a equipe, assine o Organizador ou o Agência.</span>
          <button className="btn sm pri" onClick={() => go("planos")}>Ver planos</button>
        </div>
      )}

      {tela.k === "excursoes" && <ListaExcursoes {...ctx} abrir={(id) => setTela({ k: "excursao", id })} />}
      {tela.k === "excursao" && <Excursao key={tela.id} id={tela.id} abaInicial={tela.aba} {...ctx} voltar={() => setTela({ k: tela.de || "excursoes" })} abrirOutra={(id) => setTela({ k: "excursao", id, aba: "resumo" })} />}
      {tela.k === "painel" && dono && <Painel {...ctx} abrirExcursao={(id) => setTela({ k: "excursao", id, de: "painel" })} />}
      {tela.k === "financeiro" && <Financeiro {...ctx} abrirExcursao={(id, aba) => setTela({ k: "excursao", id, aba, de: "financeiro" })} />}
      {tela.k === "viajantes" && <Viajantes {...ctx} />}
      {tela.k === "equipe" && <Equipe {...ctx} />}
      {tela.k === "config" && dono && <ConfigAgencia {...ctx} verificarStripe={!!tela.stripe} />}
    </div>
  );
}

// ---------- Primeiro acesso ----------
function CriarAgencia({ onCriada, toast, erro }) {
  const [f, setF] = useState({ nome: "", documento: "", telefone: "", email: "" });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const criar = async () => {
    if (f.nome.trim().length < 2) { toast("Informe o nome da agência ou do organizador.", "err"); return; }
    setBusy(true);
    try { const id = await db.criarAgencia(f); toast("Agência criada. Você tem 14 dias do plano Agência para testar tudo."); await onCriada(id); }
    catch (e) { toast(db.msgErro(e), "err"); setBusy(false); }
  };
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3><Bus size={17} color="#167D9A" />Organize excursões que dão lucro</h3>
        <p className="muted" style={{ marginTop: 0 }}>Cadastre as cotações de veículo e hospedagem e veja na hora quantos passageiros cobrem os custos, a partir de qual passageiro começa o lucro e qual veículo compensa mais.</p>
        <ul className="feat" style={{ marginBottom: 8 }}>
          {["Ponto de equilíbrio e lucro com 50%, 75% e 100% de lotação", "Comparação de veículos e hotéis lado a lado", "Simulador de preço, veículo e hospedagem", "Equipe com papéis: titular, vendedor e só leitura"].map((t) => <li key={t}><Info size={15} /><span>{t}</span></li>)}
        </ul>
        <p className="note" style={{ marginBottom: 0 }}><Info size={14} />Recebeu um convite para a equipe de alguém? Abra o link que o titular enviou, com esta mesma conta.</p>
      </div>
      <div className="card">
        <h3>Criar minha agência</h3>
        {erro && <div className="alert red" style={{ marginBottom: 12 }}>{erro}</div>}
        <div className="form">
          <Fld label="Nome da agência ou do organizador" full><Inp value={f.nome} onChange={set("nome")} placeholder="Ex.: Excursões Boa Viagem" autoFocus /></Fld>
          <Fld label="CPF ou CNPJ" hint="Opcional"><Inp value={f.documento} onChange={set("documento")} inputMode="numeric" /></Fld>
          <Fld label="Telefone / WhatsApp" hint="Opcional"><Inp value={f.telefone} onChange={set("telefone")} inputMode="tel" /></Fld>
          <Fld label="E-mail de contato" hint="Opcional" full><Inp value={f.email} onChange={set("email")} type="email" /></Fld>
        </div>
        <button className="btn pri" style={{ marginTop: 16, width: "100%", justifyContent: "center" }} disabled={busy} onClick={criar}><Plus size={16} />{busy ? "Criando…" : "Criar agência e testar 14 dias grátis"}</button>
        <p className="muted" style={{ fontSize: 12.5, margin: "10px 0 0", textAlign: "center" }}>Sem cartão. Ao fim do teste, a agência continua no plano Gratuito.</p>
      </div>
    </div>
  );
}

// ---------- Lista de excursões ----------
function ListaExcursoes({ ag, dono, lim, toast, abrir }) {
  const [lista, setLista] = useState(null);
  const [filtro, setFiltro] = useState("ativas");
  const [nova, setNova] = useState(false);
  const [resumo, setResumo] = useState({});
  const [painel, setPainel] = useState(null);
  const carregar = async () => {
    try { const [l, r] = await Promise.all([db.listarExcursoes(ag.id), db.resumoExcursoes(ag.id).catch(() => ({}))]); setLista(l); setResumo(r); }
    catch (e) { toast(db.msgErro(e), "err"); setLista([]); }
    db.carregarFinanceiro(ag.id, dono).then(setPainel).catch(() => setPainel(null));
  };
  // Quantos alertas cada excursão tem (mesmas regras da tela da excursão).
  const nAlertas = (e) => {
    if (!painel) return null;
    const vs = painel.vendas.filter((v) => v.excursao_id === e.id);
    const hs = painel.hospedagens.filter((h) => h.excursao_id === e.id);
    const vc = painel.veiculos.filter((v) => v.excursao_id === e.id);
    const ck = painel.checklist.filter((c) => c.excursao_id === e.id);
    const ctx = contextoChecklist({ excursao: e, veiculos: vc, hospedagens: hs, vendas: vs, viajantes: painel.viajantes });
    const a = gerarAlertas({ excursao: e, regras: ag.regras_decisao, veiculos: vc, hospedagens: hs, quartos: painel.quartos.filter((q) => hs.some((h) => h.id === q.cotacao_id)), extras: painel.custos.filter((c) => c.excursao_id === e.id), vendas: vs, parcelas: painel.parcelas.filter((p) => vs.some((v) => v.id === p.venda_id)), checklist: ck, contextoChecklist: ctx, dono });
    const f = filtrarDispensados(a, painel.dispensados.filter((d) => d.excursao_id === e.id));
    return { total: f.length, alta: f.filter((x) => x.nivel === "alta").length };
  };
  useEffect(() => { carregar(); }, [ag.id]); // eslint-disable-line
  if (lista === null) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando excursões…</p></div>;

  const ativas = lista.filter((e) => !["concluida", "cancelada"].includes(e.status));
  const vis = filtro === "ativas" ? ativas : lista.filter((e) => ["concluida", "cancelada"].includes(e.status));
  const max = lim.max_excursoes_ativas;
  const noLimite = max != null && ativas.length >= max;
  const criar = () => { if (noLimite) { toast(db.msgErro({ message: "LIMITE_EXCURSOES" }), "err"); return; } setNova(true); };

  return (
    <>
      <div className="row between">
        <div className="tabs"><button className={filtro === "ativas" ? "on" : ""} onClick={() => setFiltro("ativas")}>Ativas ({ativas.length}{max != null ? ` de ${max}` : ""})</button><button className={filtro === "encerradas" ? "on" : ""} onClick={() => setFiltro("encerradas")}>Concluídas e canceladas</button></div>
        {dono && <button className="btn pri" onClick={criar}><Plus size={16} />Nova excursão</button>}
      </div>
      {!vis.length ? (
        <div className="card"><Empty icon={Bus} title={filtro === "ativas" ? "Nenhuma excursão ativa" : "Nada por aqui ainda"} text={dono ? "Cadastre destino, datas, preço e capacidade. Depois registre as cotações e veja o ponto de equilíbrio." : "Quando o titular cadastrar excursões, elas aparecem aqui."}>
          {dono && filtro === "ativas" && <button className="btn pri" onClick={criar}><Plus size={16} />Cadastrar a primeira excursão</button>}
        </Empty></div>
      ) : (
        <div className="grid g3">
          {vis.map((e) => (
            <button key={e.id} className="card exccard" onClick={() => abrir(e.id)}>
              <div className="row between" style={{ alignItems: "flex-start" }}>
                <div className="row" style={{ gap: 5 }}><StatusBadge s={e.status} />{e.publicada && <span className="badge b-green">Página no ar</span>}</div>
                {e.data_ida && <span className="muted" style={{ fontSize: 12 }}><CalendarDays size={12} style={{ verticalAlign: -1 }} /> {fdate(e.data_ida)}</span>}
              </div>
              {(() => { const n = nAlertas(e); return n && n.total > 0 ? <div className={`exc-alertas ${n.alta ? "alta" : ""}`}>{n.total} {n.total === 1 ? "alerta" : "alertas"}{n.alta ? ` · ${n.alta} ${n.alta === 1 ? "urgente" : "urgentes"}` : ""}</div> : null; })()}
              <b className="serif" style={{ fontSize: 18, fontWeight: 400, display: "block", margin: "10px 0 2px" }}>{e.titulo}</b>
              <div className="muted" style={{ fontSize: 13 }}>{e.destino ? <><MapPin size={12} style={{ verticalAlign: -1 }} /> {e.destino}</> : "Destino a definir"}{e.data_volta ? ` · até ${fdate(e.data_volta)}` : ""}</div>
              <div className="minis" style={{ gridTemplateColumns: "1fr 1fr", marginTop: 12 }}>
                <div><span>Preço</span><b>{e.preco_passageiro != null ? brl(e.preco_passageiro) : "—"}</b></div>
                <div><span>Vendidos</span><b>{resumo[e.id]?.vendidos || 0}{e.capacidade_max ? <small> / {e.capacidade_max}</small> : null}</b></div>
              </div>
            </button>
          ))}
        </div>
      )}
      {nova && <ExcursaoForm initial={{ agencia_id: ag.id, status: "planejamento" }} podeVender={!!lim.pode_vender} onClose={() => setNova(false)}
        onSave={async (row) => { const s = await db.salvar("excursoes", row); setNova(false); toast("Excursão criada"); abrir(s.id); }} />}
    </>
  );
}

// ---------- Equipe ----------
function Equipe({ ag, dono, lim, toast, ask, recarregarAg, me }) {
  const [eq, setEq] = useState(null);
  const [papel, setPapel] = useState("vendedor");
  const [email, setEmail] = useState("");
  const [link, setLink] = useState(null);
  const [busy, setBusy] = useState(false);
  const carregar = async () => { try { setEq(await db.equipe(ag.id)); } catch (e) { toast(db.msgErro(e), "err"); } };
  useEffect(() => { carregar(); }, [ag.id]); // eslint-disable-line
  if (!eq) return <div className="card"><p className="muted" style={{ margin: 0 }}>Carregando equipe…</p></div>;

  const max = lim.max_membros_agencia;
  const usados = eq.membros.length + eq.convites.length;
  const convidar = async () => {
    setBusy(true);
    try { const tok = await db.convidar(ag.id, papel, email); setLink({ url: db.linkConvite(tok), papel }); setEmail(""); await carregar(); }
    catch (e) { toast(db.msgErro(e), "err"); }
    setBusy(false);
  };
  const copiar = async (url) => { try { await navigator.clipboard.writeText(url); toast("Link copiado"); } catch (e) { toast("Não foi possível copiar. Selecione o link e copie manualmente.", "err"); } };
  const wa = (url) => `https://wa.me/?text=${encodeURIComponent(`Olá! Este é o convite para a equipe da ${ag.nome} no Férias Planejadas: ${url}`)}`;
  const eu = !dono && eq.membros.some((m) => m.user_id === me);

  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3><Users size={17} color="#167D9A" />Equipe <small>{usados}{max != null ? ` de ${max}` : ""} pessoas</small></h3>
        <div className="grid" style={{ gap: 0 }}>
          {eq.membros.map((m) => (
            <div key={m.user_id} className="itin-row" style={{ gridTemplateColumns: "1fr auto" }}>
              <div style={{ minWidth: 0 }}><b style={{ wordBreak: "break-all" }}>{m.email}</b><div className="muted" style={{ fontSize: 12.5 }}>{PAPEL_LABEL[m.papel]}</div></div>
              {dono && m.papel !== "dono" && (
                <div className="row" style={{ gap: 6 }}>
                  <select className="sel" style={{ width: "auto", padding: "5px 8px", fontSize: 12.5 }} value={m.papel} onChange={async (e) => { try { await db.alterarPapel(ag.id, m.user_id, e.target.value); await carregar(); toast("Papel atualizado"); } catch (er) { toast(db.msgErro(er), "err"); } }}>
                    <option value="vendedor">Vendedor</option><option value="leitura">Só leitura</option>
                  </select>
                  <button className="ib dng" aria-label="Remover" onClick={() => ask({ title: "Remover da equipe?", message: `${m.email} deixa de ver as excursões da ${ag.nome}.`, cta: "Remover", danger: true, onConfirm: async () => { try { await db.removerMembro(ag.id, m.user_id); await carregar(); toast("Pessoa removida da equipe"); } catch (e) { toast(db.msgErro(e), "err"); } } })}><Trash2 size={15} /></button>
                </div>
              )}
            </div>
          ))}
          {eq.convites.map((c) => (
            <div key={c.token} className="itin-row" style={{ gridTemplateColumns: "1fr auto" }}>
              <div><b>{c.email || "Convite por link"}</b><div className="muted" style={{ fontSize: 12.5 }}>{PAPEL_LABEL[c.papel]} · aguardando, vence em {fdate(String(c.expira_em).slice(0, 10))}</div></div>
              <div className="row" style={{ gap: 6 }}>
                <button className="ib" aria-label="Copiar link" onClick={() => copiar(db.linkConvite(c.token))}><Copy size={15} /></button>
                <button className="ib dng" aria-label="Cancelar convite" onClick={async () => { try { await db.revogarConvite(c.token); await carregar(); toast("Convite cancelado"); } catch (e) { toast(db.msgErro(e), "err"); } }}><Trash2 size={15} /></button>
              </div>
            </div>
          ))}
        </div>
        {eu && (
          <button className="btn danger" style={{ marginTop: 14 }} onClick={() => ask({ title: "Sair da equipe?", message: `Você deixa de ver as excursões da ${ag.nome}. Para voltar, o titular precisa enviar um novo convite.`, cta: "Sair", danger: true, onConfirm: async () => { try { await db.removerMembro(ag.id, me); try { localStorage.removeItem(AG_KEY); } catch (e) { /* ignore */ } await recarregarAg(); toast("Você saiu da equipe"); } catch (e) { toast(db.msgErro(e), "err"); } } })}><LogOut size={15} />Sair desta equipe</button>
        )}
      </div>
      {dono ? (
        <div className="card">
          <h3><UserPlus size={17} color="#167D9A" />Convidar alguém</h3>
          {max != null && usados >= max ? (
            <div className="alert orange"><Lock size={16} /><span>A equipe chegou ao limite do plano ({max} {max === 1 ? "pessoa" : "pessoas"}, contando convites pendentes). {ag.plano === "free" ? "Assine o Organizador (2 pessoas) ou o Agência (5 pessoas)." : ag.plano === "organizador" ? "O plano Agência permite até 5 pessoas." : "Cancele um convite pendente ou remova alguém."}</span></div>
          ) : (
            <>
              <div className="form">
                <Fld label="Papel" full><Sel value={papel} onChange={setPapel} opts={[["vendedor", "Vendedor"], ["leitura", "Só leitura"]]} /></Fld>
                <p className="note full" style={{ margin: "-6px 0 0" }}><Info size={14} />{PAPEL_DESC[papel]}</p>
                <Fld label="E-mail da pessoa" hint="Opcional, só para você lembrar para quem enviou" full><Inp value={email} onChange={setEmail} type="email" /></Fld>
              </div>
              <button className="btn pri" style={{ marginTop: 14 }} disabled={busy} onClick={convidar}><UserPlus size={16} />{busy ? "Gerando…" : "Gerar link de convite"}</button>
            </>
          )}
          {link && (
            <div className="benefit" style={{ marginTop: 16 }}>
              <b style={{ fontSize: 13 }}>Envie este link para a pessoa ({PAPEL_LABEL[link.papel]}). Ele vale por 7 dias e só pode ser usado uma vez.</b>
              <input className="inp" readOnly value={link.url} style={{ marginTop: 8, fontSize: 12.5 }} onFocus={(e) => e.target.select()} />
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn sm" onClick={() => copiar(link.url)}><Copy size={14} />Copiar</button>
                <a className="btn sm" href={wa(link.url)} target="_blank" rel="noreferrer"><MessageCircle size={14} />Enviar pelo WhatsApp</a>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="card"><h3><Info size={17} color="#167D9A" />Seu papel</h3><p className="muted" style={{ margin: 0 }}>{PAPEL_DESC[ag.papel] || ""}</p></div>
      )}
    </div>
  );
}

// ---------- Dados da agência e regras de decisão ----------
const REGRAS = [
  ["fechar_veiculo_pct_pe", "Fechar o veículo ao atingir", "% do ponto de equilíbrio"],
  ["fechar_veiculo_dias_antes", "…ou faltando", "dias para a viagem"],
  ["fechar_hospedagem_pct_pe", "Fechar a hospedagem ao atingir", "% do ponto de equilíbrio"],
  ["aviso_validade_cotacao_dias", "Avisar quando a cotação vencer em", "dias"],
  ["aviso_sinal_dias", "Avisar o prazo do sinal com", "dias de antecedência"],
  ["quitacao_dias_antes", "Passageiros quitam até", "dias antes da viagem"],
];
function ConfigAgencia({ ag, toast, recarregarAg, verificarStripe }) {
  const [f, setF] = useState({ nome: ag.nome || "", documento: ag.documento || "", telefone: ag.telefone || "", email: ag.email || "", cadastur: ag.cadastur || "" });
  const [regras, setRegras] = useState({ ...(ag.regras_decisao || {}) });
  const [busy, setBusy] = useState(false);
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const salvar = async () => {
    if (f.nome.trim().length < 2) { toast("Informe o nome da agência.", "err"); return; }
    setBusy(true);
    try {
      const r = Object.fromEntries(Object.entries(regras).map(([k, v]) => [k, v === "" || v == null ? null : Number(v)]));
      await db.salvarAgencia(ag.id, { ...f, nome: f.nome.trim(), regras_decisao: r }); await recarregarAg(); toast("Dados da agência salvos");
    } catch (e) { toast(db.msgErro(e), "err"); }
    setBusy(false);
  };
  return (
    <div className="grid g2" style={{ alignItems: "start" }}>
      <div className="card">
        <h3><Building2 size={17} color="#167D9A" />Dados da agência</h3>
        <div className="form">
          <Fld label="Nome" full><Inp value={f.nome} onChange={set("nome")} /></Fld>
          <Fld label="CPF ou CNPJ"><Inp value={f.documento} onChange={set("documento")} /></Fld>
          <Fld label="Cadastur" hint="Opcional"><Inp value={f.cadastur} onChange={set("cadastur")} /></Fld>
          <Fld label="Telefone / WhatsApp"><Inp value={f.telefone} onChange={set("telefone")} inputMode="tel" /></Fld>
          <Fld label="E-mail"><Inp value={f.email} onChange={set("email")} type="email" /></Fld>
        </div>
        <p className="note" style={{ marginTop: 12, marginBottom: 0 }}><Info size={14} />Esses dados aparecem na página pública, nos contratos e nos recibos.</p>
      </div>
      <div className="card">
        <h3><SlidersHorizontal size={17} color="#167D9A" />Regras de decisão</h3>
        <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Quando fechar veículo e hospedagem. As regras alimentam o ponto de equilíbrio e os alertas de cada excursão.</p>
        <div className="grid" style={{ gap: 10 }}>
          {REGRAS.map(([k, a, b]) => (
            <label key={k} className="regra"><span>{a}</span><input className="inp" type="number" min="0" value={regras[k] ?? ""} onChange={(e) => setRegras((x) => ({ ...x, [k]: e.target.value }))} /><span className="muted">{b}</span></label>
          ))}
        </div>
      </div>
      <div className="full row" style={{ justifyContent: "flex-end" }}><button className="btn pri" disabled={busy} onClick={salvar}>{busy ? "Salvando…" : "Salvar dados e regras"}</button></div>
      <PagamentosOnline ag={ag} toast={toast} recarregarAg={recarregarAg} verificarAoAbrir={verificarStripe} />
      <ClausulasContrato ag={ag} toast={toast} />
    </div>
  );
}

function ClausulasContrato({ ag, toast }) {
  const [txt, setTxt] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { db.clausulasAgencia(ag.id).then((t) => setTxt(t || CLAUSULAS_PADRAO)).catch(() => setTxt(CLAUSULAS_PADRAO)); }, [ag.id]);
  if (txt === null) return null;
  return (
    <div className="card full">
      <h3><FileSignature size={17} color="#167D9A" />Cláusulas do contrato</h3>
      <p className="muted" style={{ marginTop: 0, fontSize: 13 }}>Entram em todos os contratos em PDF (no detalhe de cada venda), depois dos dados do viajante, da viagem e das parcelas.</p>
      <div className="alert orange" style={{ marginBottom: 12 }}><AlertTriangle size={16} /><span>O texto inicial é só um ponto de partida. Peça a um advogado para revisar as regras de desistência, multas e reembolso antes de usar com clientes.</span></div>
      <textarea className="inp" rows={14} value={txt} onChange={(e) => setTxt(e.target.value)} style={{ width: "100%", fontFamily: "inherit", lineHeight: 1.5 }} maxLength={20000} aria-label="Cláusulas do contrato" />
      <div className="row" style={{ justifyContent: "space-between", marginTop: 10 }}>
        <button className="btn ghost sm" onClick={() => setTxt(CLAUSULAS_PADRAO)}>Voltar ao modelo inicial</button>
        <button className="btn pri" disabled={busy} onClick={async () => { setBusy(true); try { await db.salvarClausulas(ag.id, txt.trim() === CLAUSULAS_PADRAO.trim() ? "" : txt); toast("Cláusulas salvas"); } catch (e) { toast(db.msgErro(e), "err"); } setBusy(false); }}>{busy ? "Salvando…" : "Salvar cláusulas"}</button>
      </div>
    </div>
  );
}

