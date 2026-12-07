// HTML da página pública da excursão (renderizada no servidor para o link ter prévia no WhatsApp).
// Funções puras: recebem os dados já buscados e devolvem a página.
import { cpfValido, soDigitos } from "../../src/modulos/organizador/lib/vendas.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const dataLonga = (iso) => { if (!iso) return ""; const d = new Date(`${iso}T12:00:00Z`); return `${DIAS[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]} de ${d.getUTCFullYear()}`; };
const zap = (tel) => { const d = soDigitos(tel).replace(/^55(?=\d{10,11}$)/, ""); return d.length >= 10 ? `55${d}` : null; };

/** Vagas para exibir: número, ou faixa quando há muitas (não expõe a ocupação exata de excursões vazias). */
export function textoVagas(restantes, capacidade) {
  if (restantes <= 0) return { texto: "Esgotado", classe: "esg" };
  if (restantes === 1) return { texto: "Última vaga", classe: "ult" };
  if (restantes <= 5) return { texto: `Últimas ${restantes} vagas`, classe: "ult" };
  if (restantes <= Math.max(10, capacidade * 0.3)) return { texto: `Restam ${restantes} vagas`, classe: "ok" };
  return { texto: "Vagas disponíveis", classe: "ok" };
}

/** Valida o formulário de reserva. Retorna { erro } ou { dados } prontos para reservar_publico. */
export function validarReserva(b) {
  if (b?.site) return { erro: "Não foi possível enviar." };                    // campo-isca para robôs
  const nome = String(b?.nome_completo || "").trim().replace(/\s+/g, " ");
  if (nome.split(" ").length < 2 || nome.length < 5 || nome.length > 140) return { erro: "Informe o nome completo, como no documento." };
  const cpf = soDigitos(b?.cpf);
  if (!cpfValido(cpf)) return { erro: "CPF inválido. Confira os números." };
  const nasc = String(b?.data_nascimento || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nasc) || nasc < "1900-01-01" || nasc > new Date().toISOString().slice(0, 10)) return { erro: "Informe a data de nascimento." };
  const telefone = String(b?.telefone || "").trim().slice(0, 30);
  const email = String(b?.email || "").trim().toLowerCase().slice(0, 120);
  if (soDigitos(telefone).length < 10) return { erro: "Informe um telefone com DDD." };
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return { erro: "E-mail inválido." };
  if (!b?.consentimento) return { erro: "Para reservar, aceite o uso dos dados para a viagem." };
  const emb = /^[0-9a-f-]{36}$/i.test(String(b?.embarque_id || "")) ? b.embarque_id : "";
  return { dados: { nome_completo: nome, cpf, data_nascimento: nasc, telefone, email, embarque_id: emb } };
}

export const MENSAGENS_RESERVA = {
  LOTADA: "Que pena: as vagas acabaram agora há pouco. Recarregue a página para entrar na lista de espera.",
  VENDAS_FECHADAS: "As reservas desta excursão não estão abertas no momento. Fale com a agência.",
  JA_RESERVADO: "Já existe uma reserva com este CPF nesta excursão. Se precisar pagar ou alterar algo, fale com a agência.",
  NAO_ENCONTRADA: "Esta excursão não está mais disponível.",
};

/** Lista de espera: nome, WhatsApp, e-mail opcional e quantas vagas. */
export function validarEspera(b) {
  if (b?.site) return { erro: "Não foi possível enviar." };
  const nome = String(b?.nome || "").trim().replace(/\s+/g, " ");
  if (nome.length < 3 || nome.length > 140) return { erro: "Informe seu nome." };
  const tel = soDigitos(b?.telefone).replace(/^55(?=\d{10,11}$)/, "");
  if (tel.length < 10 || tel.length > 11) return { erro: "Informe um WhatsApp com DDD." };
  const email = String(b?.email || "").trim().toLowerCase().slice(0, 120);
  if (email && !/^\S+@\S+\.\S+$/.test(email)) return { erro: "E-mail inválido." };
  const q = Math.round(Number(b?.quantidade) || 1);
  if (q < 1 || q > 20) return { erro: "Quantidade de vagas inválida." };
  if (!b?.consentimento) return { erro: "Para entrar na lista, aceite que a agência fale com você." };
  return { dados: { p_nome: nome, p_telefone: tel, p_email: email, p_quantidade: q } };
}

export const MENSAGENS_ESPERA = {
  OK: "Pronto! Você está na lista de espera. Se abrir uma vaga, a agência chama você pelo WhatsApp.",
  JA_NA_LISTA: "Este WhatsApp já está na lista de espera desta excursão. Se abrir vaga, a agência avisa.",
};

export function paginaExcursao({ agencia, excursao: e, fotos = [], embarques = [], restantes, fotoUrl, reservasAbertas, listaEspera = false, pagamentoOnline, formas = [], prazoQuitacao, url }) {
  const v = textoVagas(restantes, e.capacidade_max || 0);
  const capa = fotos[0] ? fotoUrl(fotos[0].caminho) : null;
  const sinal = Math.min(Number(e.sinal_publico || 0), Number(e.preco_passageiro || 0));
  const tel = zap(agencia.telefone);
  const msgZap = encodeURIComponent(`Olá! Vi a excursão ${e.titulo} e quero saber mais.`);
  const descr = (e.descricao_publica || e.roteiro_resumo || `${e.destino || ""} — ${br(e.data_ida)}`).replace(/\s+/g, " ").slice(0, 180);
  const podeReservar = reservasAbertas && restantes > 0;
  const espera = listaEspera && restantes <= 0;
  const comoPagar = pagamentoOnline && sinal >= 0.5
    ? `Para garantir a vaga, pague ${sinal < e.preco_passageiro ? `o sinal de <b>${brl(sinal)}</b>` : `<b>${brl(sinal)}</b>`} por ${formas.join(" ou ")} logo após o cadastro. A reserva fica guardada por ${e.reserva_horas} horas aguardando o pagamento.${sinal < e.preco_passageiro ? ` O restante (${brl(e.preco_passageiro - sinal)}) pode ser pago até ${br(prazoQuitacao)}.` : ""}`
    : "Depois do cadastro, a agência entra em contato para combinar o pagamento.";
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>${esc(e.titulo)} · ${esc(agencia.nome)}</title>
<meta name="description" content="${esc(descr)}">
<meta property="og:type" content="website"><meta property="og:title" content="${esc(e.titulo)}"><meta property="og:description" content="${esc(`${br(e.data_ida)}${e.data_volta ? ` a ${br(e.data_volta)}` : ""} · ${brl(e.preco_passageiro)} por pessoa · ${agencia.nome}`)}">
${capa ? `<meta property="og:image" content="${esc(capa)}">` : ""}<meta property="og:url" content="${esc(url)}"><meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Young+Serif&display=swap" rel="stylesheet">
<style>
:root{--ink:#103140;--muted:#5C7884;--line:#E3EBEE;--ocean:#167D9A;--sand:#F7F2EA;--green:#21865B}
*{box-sizing:border-box}body{margin:0;font-family:Inter,system-ui,sans-serif;color:var(--ink);background:#F8FBFB;-webkit-font-smoothing:antialiased}
.hero{position:relative;min-height:340px;display:flex;align-items:flex-end;background:${capa ? `#0d2a36 url('${esc(capa)}') center/cover` : "linear-gradient(135deg,#167D9A,#0E4F63 60%,#E8A23A)"};color:#fff}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(8,30,40,.05) 20%,rgba(8,30,40,.78))}
.hin{position:relative;z-index:1;width:100%;max-width:960px;margin:0 auto;padding:28px 20px}
.ag{font-size:13px;opacity:.9;letter-spacing:.02em}.hero h1{font-family:'Young Serif',Georgia,serif;font-weight:400;font-size:clamp(28px,6vw,44px);margin:6px 0 8px;line-height:1.1}
.meta{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:14px;opacity:.95}
.wrap{max-width:960px;margin:0 auto;padding:22px 20px 120px;display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:22px;align-items:start}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:20px 22px}
h2{font-size:16px;margin:0 0 10px}.txt{white-space:pre-wrap;line-height:1.6;color:#294a57;margin:0}
.gal{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(220px,1fr);gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:4px}
.gal img{width:100%;height:170px;object-fit:cover;border-radius:12px;scroll-snap-align:start}
.emb{display:flex;gap:12px;padding:10px 0;border-top:1px solid #EEF3F5}.emb:first-of-type{border-top:0}.emb b{min-width:48px}
.side{position:sticky;top:16px;display:grid;gap:14px}
.preco{font-family:'Young Serif',Georgia,serif;font-size:32px}.preco small{font-family:Inter;font-size:13px;color:var(--muted)}
.vagas{display:inline-block;font-size:12.5px;font-weight:700;padding:4px 10px;border-radius:20px;margin-top:6px}
.vagas.ok{background:#E5F5EC;color:#1A6E4A}.vagas.ult{background:#FDF0DC;color:#93600E}.vagas.esg{background:#FBE6E4;color:#A33A33}
.btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;border:0;border-radius:12px;padding:14px 16px;font:600 15px Inter,sans-serif;cursor:pointer;text-decoration:none}
.pri{background:var(--ocean);color:#fff}.pri:disabled{opacity:.6}.sec{background:#fff;color:var(--ink);border:1px solid var(--line)}.zap{background:#1FAF5B;color:#fff}
.como{font-size:13.5px;line-height:1.55;color:#294a57;background:var(--sand);border-radius:12px;padding:12px 14px;margin-top:12px}
form{display:grid;gap:12px}label{display:grid;gap:5px;font-size:13px;font-weight:600;color:#2F5566}
input,select{font:15px Inter,sans-serif;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:#fff;color:var(--ink);width:100%}
input:focus,select:focus{outline:none;border-color:#7FB9C9;box-shadow:0 0 0 3px rgba(22,125,154,.12)}
.dois{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ck{display:flex;gap:10px;align-items:flex-start;font-weight:400;font-size:12.5px;color:var(--muted);grid-template-columns:none}
.ck input{width:18px;height:18px;margin-top:1px;flex:none}.isca{position:absolute;left:-9999px}
.erro{background:#FBE6E4;color:#8E2F29;border-radius:10px;padding:10px 12px;font-size:13.5px;display:none}
.sucesso{background:#E5F5EC;color:#1A6E4A;border-radius:12px;padding:16px;font-size:14.5px;line-height:1.5;display:none}
.rod{font-size:12px;color:var(--muted);text-align:center;padding:10px 0 0}
.barra{display:none}
@media(max-width:820px){.wrap{grid-template-columns:1fr;padding-bottom:110px}.side{position:static}.hero{min-height:300px}
.barra{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:5;background:#fff;border-top:1px solid var(--line);padding:10px 16px calc(10px + env(safe-area-inset-bottom));gap:12px;align-items:center;box-shadow:0 -10px 30px -20px rgba(16,49,64,.4)}
.barra .p{flex:1}.barra .p b{font-size:18px}.barra .p small{display:block;font-size:12px;color:var(--muted)}.barra .btn{width:auto;padding:12px 18px}.dois{grid-template-columns:1fr}}
</style></head><body>
<header class="hero"><div class="hin">
<div class="ag">${esc(agencia.nome)}</div>
<h1>${esc(e.titulo)}</h1>
<div class="meta">${e.destino ? `<span>📍 ${esc(e.destino)}</span>` : ""}${e.data_ida ? `<span>🗓 ${esc(dataLonga(e.data_ida))}${e.data_volta ? ` a ${esc(br(e.data_volta))}` : ""}</span>` : ""}</div>
</div></header>
<main class="wrap">
<div style="display:grid;gap:16px;min-width:0">
${fotos.length > 1 ? `<div class="gal">${fotos.slice(1).map((f) => `<img loading="lazy" src="${esc(fotoUrl(f.caminho))}" alt="">`).join("")}</div>` : ""}
${e.descricao_publica ? `<section class="card"><h2>Sobre a viagem</h2><p class="txt">${esc(e.descricao_publica)}</p></section>` : ""}
${e.roteiro_resumo ? `<section class="card"><h2>Roteiro</h2><p class="txt">${esc(e.roteiro_resumo)}</p></section>` : ""}
${embarques.length ? `<section class="card"><h2>Embarque</h2>${embarques.map((x) => `<div class="emb"><b>${esc(x.horario ? String(x.horario).slice(0, 5) : "--:--")}</b><div>${esc(x.local)}${x.endereco ? `<div style="font-size:13px;color:var(--muted)">${esc(x.endereco)}</div>` : ""}</div></div>`).join("")}</section>` : ""}
<section class="card" id="reservar"><h2>${podeReservar ? "Reservar minha vaga" : espera ? "Lista de espera" : "Reservas"}</h2>
${podeReservar ? `<form id="f" novalidate>
<label>Nome completo<input name="nome_completo" autocomplete="name" required placeholder="Como está no documento"></label>
<div class="dois"><label>CPF<input name="cpf" inputmode="numeric" autocomplete="off" required placeholder="000.000.000-00" maxlength="14"></label>
<label>Data de nascimento<input name="data_nascimento" type="date" required></label></div>
<div class="dois"><label>WhatsApp<input name="telefone" inputmode="tel" autocomplete="tel" required placeholder="(00) 00000-0000"></label>
<label><span>E-mail <i style="font-weight:400;font-style:normal;color:var(--muted)">(opcional)</i></span><input name="email" type="email" autocomplete="email"></label></div>
${embarques.length > 1 ? `<label>Onde vai embarcar<select name="embarque_id">${embarques.map((x) => `<option value="${esc(x.id)}">${esc(x.horario ? String(x.horario).slice(0, 5) + " · " : "")}${esc(x.local)}</option>`).join("")}</select></label>` : embarques.length === 1 ? `<input type="hidden" name="embarque_id" value="${esc(embarques[0].id)}">` : ""}
<input class="isca" name="site" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="ck"><input type="checkbox" name="consentimento" required><span>Autorizo ${esc(agencia.nome)} a usar estes dados para organizar a viagem, contratar o seguro e emitir a lista de passageiros (LGPD).</span></label>
<div class="erro" id="erro"></div>
<button class="btn pri" id="enviar" type="submit">${pagamentoOnline && sinal >= 0.5 ? "Reservar e ir para o pagamento" : "Enviar reserva"}</button>
<p class="como" style="margin:0">${comoPagar}</p>
</form><div class="sucesso" id="ok"></div>`
    : espera ? `<p class="txt" style="margin-bottom:14px">As vagas estão esgotadas, mas desistências acontecem. Entre na lista de espera: se abrir vaga, a agência chama você pela ordem da lista.</p>
<form id="w" novalidate>
<label>Seu nome<input name="nome" autocomplete="name" required></label>
<div class="dois"><label>WhatsApp<input name="telefone" inputmode="tel" autocomplete="tel" required placeholder="(00) 00000-0000"></label>
<label>Quantas vagas<select name="quantidade">${[1, 2, 3, 4, 5, 6].map((n) => `<option>${n}</option>`).join("")}</select></label></div>
<label><span>E-mail <i style="font-weight:400;font-style:normal;color:var(--muted)">(opcional)</i></span><input name="email" type="email" autocomplete="email"></label>
<input class="isca" name="site" tabindex="-1" autocomplete="off" aria-hidden="true">
<label class="ck"><input type="checkbox" name="consentimento" required><span>Autorizo ${esc(agencia.nome)} a me chamar pelo WhatsApp sobre vagas desta excursão.</span></label>
<div class="erro" id="werro"></div>
<button class="btn pri" id="wenviar" type="submit">Entrar na lista de espera</button>
</form><div class="sucesso" id="wok"></div>`
    : `<p class="txt">${restantes <= 0 ? "As vagas desta excursão estão esgotadas." : "As reservas pela internet ainda não estão abertas."} ${tel ? "Fale com a agência pelo WhatsApp." : ""}</p>`}
</section>
</div>
<aside class="side">
<div class="card"><div class="preco">${brl(e.preco_passageiro)} <small>por pessoa</small></div><span class="vagas ${v.classe}">${v.texto}</span>
${podeReservar ? `<a class="btn pri" href="#reservar" style="margin-top:14px">Quero reservar</a>` : espera ? `<a class="btn sec" href="#reservar" style="margin-top:14px">Entrar na lista de espera</a>` : ""}
${tel ? `<a class="btn zap" style="margin-top:10px" target="_blank" rel="noopener" href="https://wa.me/${tel}?text=${msgZap}">Falar no WhatsApp</a>` : ""}</div>
<div class="rod">Organizado por ${esc(agencia.nome)}<br>com Férias Planejadas</div>
</aside>
</main>
${podeReservar ? `<div class="barra"><div class="p"><b>${brl(e.preco_passageiro)}</b><small>${esc(v.texto)}</small></div><a class="btn pri" href="#reservar">Quero reservar</a></div>` : ""}
${podeReservar ? `<script>
(function(){var f=document.getElementById('f'),er=document.getElementById('erro'),bt=document.getElementById('enviar'),ok=document.getElementById('ok');
var c=f.cpf;c.addEventListener('input',function(){var d=c.value.replace(/\\D/g,'').slice(0,11);c.value=d.replace(/^(\\d{3})(\\d)/,'$1.$2').replace(/^(\\d{3})\\.(\\d{3})(\\d)/,'$1.$2.$3').replace(/\\.(\\d{3})(\\d)/,'.$1-$2');});
f.addEventListener('submit',function(ev){ev.preventDefault();er.style.display='none';bt.disabled=true;bt.textContent='Enviando…';
var d={};new FormData(f).forEach(function(v,k){d[k]=v;});d.consentimento=f.consentimento.checked;
fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json();}).then(function(r){
if(r.url){bt.textContent='Abrindo o pagamento…';location.href=r.url;return;}
if(r.ok){f.style.display='none';ok.style.display='block';ok.textContent=r.mensagem;return;}
er.textContent=r.erro||'Não foi possível enviar. Tente de novo.';er.style.display='block';bt.disabled=false;bt.textContent='Tentar de novo';
}).catch(function(){er.textContent='Sem conexão. Tente de novo.';er.style.display='block';bt.disabled=false;bt.textContent='Tentar de novo';});});})();
</script>` : ""}
${espera ? `<script>
(function(){var f=document.getElementById('w'),er=document.getElementById('werro'),bt=document.getElementById('wenviar'),ok=document.getElementById('wok');
f.addEventListener('submit',function(ev){ev.preventDefault();er.style.display='none';bt.disabled=true;bt.textContent='Enviando…';
var d={acao:'espera'};new FormData(f).forEach(function(v,k){d[k]=v;});d.consentimento=f.consentimento.checked;
fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json();}).then(function(r){
if(r.ok){f.style.display='none';ok.style.display='block';ok.textContent=r.mensagem;return;}
er.textContent=r.erro||'Não foi possível enviar.';er.style.display='block';bt.disabled=false;bt.textContent='Tentar de novo';
}).catch(function(){er.textContent='Sem conexão. Tente de novo.';er.style.display='block';bt.disabled=false;bt.textContent='Tentar de novo';});});})();
</script>` : ""}
</body></html>`;
}
