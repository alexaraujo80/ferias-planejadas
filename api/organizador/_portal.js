// Portal do viajante (/v/<token>): página única, sem login, aberta pelo link secreto que a agência envia.
// Funções puras — recebem os dados de portal_dados e devolvem HTML ou validações.
import { cpfValido, soDigitos } from "../../src/modulos/organizador/lib/vendas.js";
import { gerarMapa } from "../../src/modulos/organizador/lib/assentos.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const brl = (v) => (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const br = (iso) => (iso ? String(iso).slice(0, 10).split("-").reverse().join("/") : "");
const hora = (h) => (h ? String(h).slice(0, 5) : "");
const nome1 = (s) => String(s || "").trim().split(/\s+/)[0] || "";
const FORMA = { pix: "Pix", cartao: "Cartão", dinheiro: "Dinheiro", transferencia: "Transferência", boleto: "Boleto", outro: "Outro" };

export const MENSAGENS_PORTAL = {
  OCUPADA: "Essa poltrona acabou de ser escolhida por outra pessoa. Escolha outra.",
  FECHADO: "A escolha de poltronas não está aberta. Fale com a agência.",
  INVALIDO: "Não foi possível concluir. Recarregue a página.",
  CPF_EM_USO: "Este CPF já está cadastrado em outro nome na agência. Fale com ela.",
  CEDO: "A pesquisa abre quando a viagem terminar.",
  SEM_LINK: "O pagamento online não está disponível para esta parcela. Fale com a agência.",
};

/** A viagem já terminou? (libera a pesquisa) */
export const viagemTerminou = (e, hoje = new Date().toISOString().slice(0, 10)) =>
  e?.status === "concluida" || Boolean((e?.data_volta || e?.data_ida) && (e.data_volta || e.data_ida) < hoje);

/** O que falta no cadastro, para destacar no portal. */
export function faltandoPortal(v) {
  const f = [];
  if (!v.tem_cpf) f.push("CPF");
  if (!v.data_nascimento) f.push("data de nascimento");
  if (!v.rg) f.push("RG");
  if (!v.contato_emergencia_nome || !v.contato_emergencia_tel) f.push("contato de emergência");
  return f;
}

/** Valida o formulário de dados do portal. Só manda o que foi preenchido. */
export function validarDadosPortal(b) {
  const d = {};
  const t = (k, max = 120) => String(b?.[k] ?? "").trim().replace(/\s+/g, " ").slice(0, max);
  if (b?.cpf) { const c = soDigitos(b.cpf); if (!cpfValido(c)) return { erro: "CPF inválido. Confira os números." }; d.cpf = c; }
  if (b?.data_nascimento) {
    const n = String(b.data_nascimento);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n) || n < "1900-01-01" || n > new Date().toISOString().slice(0, 10)) return { erro: "Data de nascimento inválida." };
    d.data_nascimento = n;
  }
  if (b?.email) { const e = t("email").toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(e)) return { erro: "E-mail inválido." }; d.email = e; }
  if (b?.rg) d.rg = t("rg", 30);
  if (b?.contato_emergencia_tel && soDigitos(b.contato_emergencia_tel).length < 10) return { erro: "Informe o telefone de emergência com DDD." };
  for (const k of ["contato_emergencia_nome", "contato_emergencia_tel", "restricao_alimentar", "acessibilidade"]) if (b?.[k]) d[k] = t(k, k.endsWith("tel") ? 30 : 300);
  if (!Object.keys(d).length) return { erro: "Preencha pelo menos um campo." };
  return { dados: d };
}

/** Situação financeira para o topo do portal. */
export function situacaoPortal(d) {
  const total = Number(d.venda.valor_final) || 0, pago = Number(d.venda.valor_pago) || 0;
  const saldo = Math.max(0, Math.round((total - pago) * 100) / 100);
  const hoje = new Date().toISOString().slice(0, 10);
  const abertas = (d.parcelas || []).filter((p) => Number(p.devido) >= 0.5);
  const atraso = abertas.filter((p) => p.vencimento < hoje).reduce((s, p) => s + Number(p.devido), 0);
  return { total, pago, saldo, abertas, atraso: Math.round(atraso * 100) / 100, quitado: saldo < 0.5 };
}

export function paginaPortal({ d, qrSvg, whats, hoje = new Date().toISOString().slice(0, 10) }) {
  const { venda: s, viajante: v, excursao: e, agencia: a, embarque: b, quarto: q } = d;
  const cancelada = ["cancelado", "reembolsado"].includes(s.status);
  const sit = situacaoPortal(d);
  const terminou = viagemTerminou(e, hoje);
  const podeEscolher = !cancelada && e.poltrona_portal && !["em_andamento", "concluida", "cancelada"].includes(e.status) && !terminou;
  const ocupadas = new Set((d.ocupadas || []).map(Number));
  const mapa = podeEscolher ? gerarMapa(e.capacidade_max, e.layout_assentos) : null;
  const falta = faltandoPortal(v);
  const diasPara = e.data_ida ? Math.round((new Date(`${e.data_ida}T12:00:00Z`) - new Date(`${hoje}T12:00:00Z`)) / 86400000) : null;

  const contagem = cancelada ? "Reserva cancelada" : terminou ? "Viagem concluída" : diasPara > 1 ? `Faltam ${diasPara} dias` : diasPara === 1 ? "É amanhã!" : diasPara === 0 ? "É hoje!" : "Viagem em andamento";
  const bloco = (titulo, corpo, id = "") => `<section class="card"${id ? ` id="${id}"` : ""}><h2>${titulo}</h2>${corpo}</section>`;

  const embarque = cancelada || terminou ? "" : bloco("Seu embarque", `<div class="emb">
<div class="qr">${qrSvg || ""}<div class="cod">${esc(s.codigo_embarque || "")}</div></div>
<div class="info">
${s.checkin_em ? `<div class="tag ok">✓ Embarque confirmado</div>` : `<p class="dica">Mostre este código ao guia na hora de embarcar.</p>`}
<dl><dt>Quando</dt><dd>${esc(br(e.data_ida))}${b?.horario ? ` às ${esc(hora(b.horario))}` : ""}</dd>
<dt>Onde</dt><dd>${b ? `${esc(b.local)}${b.endereco ? `<small>${esc(b.endereco)}</small>` : ""}` : "A agência vai informar"}</dd>
<dt>Poltrona</dt><dd>${s.poltrona ? `<b class="big">${s.poltrona}</b>` : podeEscolher ? `<a href="#poltrona">Escolher agora</a>` : "A definir"}</dd>
${q ? `<dt>Quarto</dt><dd>${esc(q.nome)}${q.tipo ? ` · ${esc(q.tipo)}` : ""}${q.colegas?.length ? `<small>com ${esc(q.colegas.join(", "))}</small>` : ""}</dd>` : ""}</dl>
</div></div>`);

  const pagamentos = bloco("Pagamentos", `<div class="fin">
<div><small>Total</small><b>${brl(sit.total)}</b></div><div><small>Pago</small><b class="verde">${brl(sit.pago)}</b></div><div><small>Falta</small><b class="${sit.atraso > 0 ? "verm" : ""}">${brl(sit.saldo)}</b></div></div>
${sit.quitado && !cancelada ? `<div class="tag ok" style="margin-top:12px">✓ Tudo pago. Obrigado!</div>` : ""}
${sit.atraso > 0 ? `<div class="aviso">Há ${brl(sit.atraso)} vencidos.${a.pagamento_online ? " Você pode pagar agora mesmo aqui." : " Fale com a agência para acertar."}</div>` : ""}
${(d.parcelas || []).length ? `<ul class="parc">${d.parcelas.map((p) => {
    const aberta = Number(p.devido) >= 0.5;
    const venc = aberta && p.vencimento < hoje;
    return `<li><span><b>${p.numero}ª</b> · ${esc(br(p.vencimento))}${venc ? ` <em class="verm">vencida</em>` : ""}</span><span>${aberta ? brl(p.devido) : `<s>${brl(p.valor)}</s> <em class="verde">paga</em>`}</span>${aberta && a.pagamento_online && !cancelada ? `<button class="mini" data-pagar="${esc(p.id)}">Pagar</button>` : ""}</li>`;
  }).join("")}</ul>` : ""}
${(d.pagamentos || []).length ? `<details><summary>Ver pagamentos feitos</summary><ul class="hist">${d.pagamentos.map((p) => `<li><span>${esc(br(p.pago_em))} · ${esc(FORMA[p.forma] || p.forma || "")}${p.tipo === "reembolso" ? " (devolução)" : ""}</span><span>${p.tipo === "reembolso" ? "−" : ""}${brl(p.valor)}</span></li>`).join("")}</ul></details>` : ""}`);

  const assentos = mapa ? bloco("Escolha sua poltrona", `<p class="dica">Toque numa poltrona livre. ${s.poltrona ? `A sua é a <b>${s.poltrona}</b>; escolher outra libera a atual.` : ""}</p>
<div class="leg"><span><i class="lv"></i>Livre</span><span><i class="oc"></i>Ocupada</span><span><i class="mi"></i>Sua</span></div>
<div class="onibus" style="grid-template-columns:repeat(${mapa.colunas},minmax(0,44px))"><div class="frente" style="grid-column:1/-1">Frente · motorista</div>
${mapa.fileiras.flat().map((c) => c === "c" ? `<span class="corr"></span>` : c === null ? `<span></span>` : c === s.poltrona ? `<button class="pol mi" disabled aria-label="Sua poltrona ${c}">${c}</button>` : ocupadas.has(c) ? `<button class="pol oc" disabled aria-label="Poltrona ${c} ocupada">${c}</button>` : `<button class="pol lv" data-pol="${c}" aria-label="Poltrona ${c} livre">${c}</button>`).join("")}
</div>`, "poltrona") : "";

  const dados = cancelada || terminou ? "" : bloco("Seus dados para a viagem", `${falta.length ? `<div class="aviso">Falta informar: ${esc(falta.join(", "))}. A agência precisa disso para o seguro e a lista de passageiros.</div>` : `<p class="dica">Seu cadastro está completo. Pode atualizar o contato de emergência e os cuidados quando quiser.</p>`}
<form id="fd" novalidate>
${!v.tem_cpf ? `<label>CPF<input name="cpf" inputmode="numeric" maxlength="14" placeholder="000.000.000-00"></label>` : ""}
${!v.data_nascimento || !v.rg ? `<div class="dois">${!v.data_nascimento ? `<label>Data de nascimento<input name="data_nascimento" type="date"></label>` : ""}${!v.rg ? `<label>RG<input name="rg" maxlength="30"></label>` : ""}</div>` : ""}
${!v.email ? `<label>E-mail<input name="email" type="email" autocomplete="email"></label>` : ""}
<div class="dois"><label>Contato de emergência<input name="contato_emergencia_nome" value="${esc(v.contato_emergencia_nome)}" placeholder="Nome"></label>
<label>Telefone dele(a)<input name="contato_emergencia_tel" inputmode="tel" value="${esc(v.contato_emergencia_tel)}" placeholder="(00) 00000-0000"></label></div>
<label>Restrição alimentar<input name="restricao_alimentar" value="${esc(v.restricao_alimentar)}" placeholder="Ex.: vegetariano, sem glúten"></label>
<label>Acessibilidade ou cuidados<input name="acessibilidade" value="${esc(v.acessibilidade)}" placeholder="Ex.: dificuldade de locomoção"></label>
<div class="msg" id="md"></div><button class="btn pri" type="submit">Salvar meus dados</button></form>`);

  const pesquisa = !cancelada && terminou ? bloco(d.pesquisa ? "Obrigado pela avaliação!" : "Como foi a viagem?", `<form id="fp" novalidate>
<p class="dica">De 0 a 10, quanto você recomendaria ${esc(a.nome)} a um amigo?</p>
<div class="notas">${Array.from({ length: 11 }, (_, n) => `<label><input type="radio" name="nota" value="${n}"${d.pesquisa?.nota === n ? " checked" : ""}><span>${n}</span></label>`).join("")}</div>
<label>Quer contar mais? <textarea name="comentario" rows="3" maxlength="2000">${esc(d.pesquisa?.comentario || "")}</textarea></label>
<label class="ck"><input type="checkbox" name="novidades"${v.aceita_novidades ? " checked" : ""}><span>Quero receber as próximas excursões pelo WhatsApp.</span></label>
<div class="msg" id="mp"></div><button class="btn pri" type="submit">${d.pesquisa ? "Atualizar avaliação" : "Enviar avaliação"}</button></form>`) : "";

  const roteiro = e.roteiro_resumo && !cancelada ? bloco("Roteiro", `<p class="txt">${esc(e.roteiro_resumo)}</p>`) : "";

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex">
<title>${esc(e.titulo)} · minha viagem</title>
<style>
:root{--ink:#103140;--muted:#5C7884;--line:#E3EBEE;--ocean:#167D9A;--sand:#F7F2EA;--green:#21865B;--red:#B33B33}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:#F4F8F9;-webkit-font-smoothing:antialiased}
.top{background:linear-gradient(135deg,#167D9A,#0E4F63);color:#fff;padding:22px 18px 56px}.top .in{max-width:640px;margin:0 auto}
.ag{font-size:13px;opacity:.85}.top h1{font-size:24px;margin:6px 0 4px;line-height:1.2}.top p{margin:0;opacity:.9;font-size:14px}
.cont{display:inline-block;margin-top:12px;background:rgba(255,255,255,.16);padding:5px 12px;border-radius:20px;font-size:13px;font-weight:600}
main{max-width:640px;margin:-40px auto 0;padding:0 14px 48px;display:grid;gap:14px}
.card{background:#fff;border:1px solid var(--line);border-radius:16px;padding:18px}h2{font-size:16px;margin:0 0 12px}
.dica{font-size:13.5px;color:var(--muted);margin:0 0 12px;line-height:1.5}.txt{white-space:pre-wrap;line-height:1.6;margin:0;color:#294a57}
.emb{display:flex;gap:18px;align-items:flex-start;flex-wrap:wrap}.qr{text-align:center;flex:none}.qr svg{width:150px;height:150px;display:block}
.cod{font:700 18px ui-monospace,Menlo,monospace;letter-spacing:.12em;margin-top:4px}.info{flex:1;min-width:200px}
dl{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;margin:0;font-size:14px}dt{color:var(--muted)}dd{margin:0}dd small{display:block;color:var(--muted);font-size:12.5px}
.big{font-size:20px}a{color:var(--ocean)}
.tag{display:inline-block;font-size:13px;font-weight:700;padding:5px 11px;border-radius:20px;margin-bottom:10px}.tag.ok{background:#E5F5EC;color:#1A6E4A}
.fin{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}.fin div{background:#F6FAFB;border-radius:12px;padding:10px}.fin small{display:block;font-size:12px;color:var(--muted)}.fin b{font-size:16px;white-space:nowrap}
.verde{color:var(--green)}.verm{color:var(--red)}em{font-style:normal;font-size:12px;font-weight:600}
.aviso{background:#FDF4E4;color:#7A5210;border-radius:10px;padding:10px 12px;font-size:13.5px;margin:12px 0;line-height:1.45}
ul{list-style:none;margin:12px 0 0;padding:0}.parc li,.hist li{display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid #EEF3F5;font-size:14px}
.parc li span:first-child{flex:1}.hist li{font-size:13px;color:#3d5d69}details{margin-top:8px;font-size:13.5px}summary{cursor:pointer;color:var(--ocean)}
.mini{border:0;background:var(--ocean);color:#fff;font:600 13px system-ui,sans-serif;padding:7px 14px;border-radius:9px;cursor:pointer}
.leg{display:flex;gap:14px;font-size:12.5px;color:var(--muted);margin-bottom:10px}.leg i{display:inline-block;width:12px;height:12px;border-radius:4px;margin-right:5px;vertical-align:-1px}
.lv{background:#fff;border:1px solid #A9C7D0}.oc{background:#E3EBEE}.mi{background:var(--ocean)}
.onibus{display:grid;gap:6px;justify-content:center;background:#F6FAFB;border:1px solid var(--line);border-radius:22px 22px 12px 12px;padding:14px 12px}
.frente{text-align:center;font-size:11.5px;color:var(--muted);padding-bottom:6px;border-bottom:1px dashed var(--line);margin-bottom:4px}
.pol{height:40px;border-radius:9px 9px 6px 6px;font:600 13px system-ui,sans-serif;cursor:pointer;color:var(--ink);padding:0}
.pol.lv:hover{border-color:var(--ocean)}.pol.oc{color:#9DB2BA;cursor:not-allowed;border:0}.pol.mi{color:#fff;border:0}
form{display:grid;gap:12px}label{display:grid;gap:5px;font-size:13px;font-weight:600;color:#2F5566}
input,textarea{font:15px system-ui,sans-serif;padding:10px 12px;border:1px solid var(--line);border-radius:10px;width:100%;color:var(--ink);background:#fff}
.dois{display:grid;grid-template-columns:1fr 1fr;gap:12px}.ck{display:flex;gap:10px;font-weight:400;color:var(--muted)}.ck input{width:18px;height:18px;flex:none}
.notas{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));gap:4px}.notas label{display:block}.notas input{position:absolute;opacity:0;width:1px}
.notas span{display:block;text-align:center;padding:9px 0;border:1px solid var(--line);border-radius:8px;font-weight:600;cursor:pointer}
.notas input:checked+span{background:var(--ocean);color:#fff;border-color:var(--ocean)}.notas input:focus-visible+span{outline:2px solid var(--ocean)}
.btn{display:flex;justify-content:center;align-items:center;gap:8px;border:0;border-radius:12px;padding:13px 16px;font:600 15px system-ui,sans-serif;cursor:pointer;text-decoration:none;width:100%}
.pri{background:var(--ocean);color:#fff}.pri:disabled{opacity:.6}.zap{background:#1FAF5B;color:#fff}
.msg{display:none;border-radius:10px;padding:10px 12px;font-size:13.5px}.msg.e{display:block;background:#FBE6E4;color:#8E2F29}.msg.s{display:block;background:#E5F5EC;color:#1A6E4A}
.rod{text-align:center;font-size:12px;color:var(--muted)}
@media(max-width:480px){.dois{grid-template-columns:1fr}.emb{justify-content:center}.notas{grid-template-columns:repeat(6,minmax(0,1fr))}.fin b{font-size:14.5px}}
</style></head><body>
<header class="top"><div class="in"><div class="ag">${esc(a.nome)}</div><h1>${esc(e.titulo)}</h1>
<p>Olá, ${esc(nome1(v.nome_completo))}! ${e.data_ida ? `${esc(br(e.data_ida))}${e.data_volta ? ` a ${esc(br(e.data_volta))}` : ""}` : ""}${e.destino ? ` · ${esc(e.destino)}` : ""}</p>
<span class="cont">${esc(contagem)}</span></div></header>
<main>
${pesquisa}${embarque}${pagamentos}${assentos}${dados}${roteiro}
${whats ? `<a class="btn zap" target="_blank" rel="noopener" href="${esc(whats)}">Falar com a agência no WhatsApp</a>` : ""}
<div class="rod">Este link é pessoal. Não compartilhe.<br>Férias Planejadas</div>
</main>
<script>
(function(){
function post(d){return fetch(location.pathname,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json();});}
function msg(el,t,ok){el.className='msg '+(ok?'s':'e');el.textContent=t;}
document.querySelectorAll('[data-pagar]').forEach(function(b){b.addEventListener('click',function(){b.disabled=true;b.textContent='Abrindo…';
post({acao:'pagar',parcela:b.getAttribute('data-pagar')}).then(function(r){if(r.url){location.href=r.url;}else{alert(r.erro||'Não foi possível abrir o pagamento.');b.disabled=false;b.textContent='Pagar';}}).catch(function(){b.disabled=false;b.textContent='Pagar';});});});
document.querySelectorAll('[data-pol]').forEach(function(b){b.addEventListener('click',function(){var n=b.getAttribute('data-pol');if(!confirm('Ficar com a poltrona '+n+'?'))return;
post({acao:'poltrona',poltrona:Number(n)}).then(function(r){if(r.ok){location.reload();}else{alert(r.erro||'Não foi possível.');location.reload();}});});});
var fd=document.getElementById('fd');if(fd){var c=fd.cpf;if(c)c.addEventListener('input',function(){var d=c.value.replace(/\\D/g,'').slice(0,11);c.value=d.replace(/^(\\d{3})(\\d)/,'$1.$2').replace(/^(\\d{3})\\.(\\d{3})(\\d)/,'$1.$2.$3').replace(/\\.(\\d{3})(\\d)/,'.$1-$2');});
fd.addEventListener('submit',function(ev){ev.preventDefault();var d={acao:'dados'};new FormData(fd).forEach(function(v,k){d[k]=v;});var m=document.getElementById('md'),bt=fd.querySelector('button');bt.disabled=true;
post(d).then(function(r){bt.disabled=false;if(r.ok){msg(m,'Dados salvos. Obrigado!',true);setTimeout(function(){location.reload();},900);}else msg(m,r.erro||'Não foi possível salvar.');}).catch(function(){bt.disabled=false;msg(m,'Sem conexão. Tente de novo.');});});}
var fp=document.getElementById('fp');if(fp)fp.addEventListener('submit',function(ev){ev.preventDefault();var m=document.getElementById('mp'),n=fp.querySelector('input[name=nota]:checked');if(!n){msg(m,'Escolha uma nota de 0 a 10.');return;}
post({acao:'pesquisa',nota:Number(n.value),comentario:fp.comentario.value,novidades:fp.novidades.checked}).then(function(r){if(r.ok)msg(m,'Avaliação enviada. Muito obrigado!',true);else msg(m,r.erro||'Não foi possível enviar.');});});
})();
</script></body></html>`;
}
