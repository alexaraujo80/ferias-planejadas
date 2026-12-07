// Portal do viajante e lista de espera: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { validarDadosPortal, faltandoPortal, situacaoPortal, viagemTerminou, paginaPortal } from "./_portal.js";
import { validarEspera, paginaExcursao } from "./_pagina.js";

test("dados do portal: valida e só manda o que veio", () => {
  assert.deepEqual(validarDadosPortal({ cpf: "390.533.447-05", rg: " MG 1 " }).dados, { cpf: "39053344705", rg: "MG 1" });
  assert.match(validarDadosPortal({ cpf: "111.111.111-11" }).erro, /CPF/);
  assert.match(validarDadosPortal({ contato_emergencia_tel: "9999" }).erro, /DDD/);
  assert.match(validarDadosPortal({}).erro, /pelo menos/);
  assert.match(validarDadosPortal({ data_nascimento: "2999-01-01" }).erro, /nascimento/);
});

test("pendências, situação e fim da viagem", () => {
  assert.deepEqual(faltandoPortal({ tem_cpf: true, data_nascimento: "1990-01-01", rg: null, contato_emergencia_nome: "x" }), ["RG", "contato de emergência"]);
  const s = situacaoPortal({ venda: { valor_final: 1000, valor_pago: 300 }, parcelas: [{ vencimento: "2000-01-01", devido: 200 }, { vencimento: "2999-01-01", devido: 500 }, { vencimento: "2000-01-01", devido: 0 }] });
  assert.deepEqual([s.saldo, s.atraso, s.abertas.length, s.quitado], [700, 200, 2, false]);
  assert.equal(viagemTerminou({ data_ida: "2026-01-01", data_volta: "2026-01-04" }, "2026-01-04"), false);
  assert.equal(viagemTerminou({ data_ida: "2026-01-01", data_volta: "2026-01-04" }, "2026-01-05"), true);
});

test("página do portal escapa dados e esconde o mapa quando fechado", () => {
  const d = { venda: { status: "pendente", valor_final: 100, valor_pago: 0, poltrona: null, codigo_embarque: "ABCD1234" }, viajante: { nome_completo: "<b>Eva</b> Lima", tem_cpf: true }, excursao: { titulo: "T", capacidade_max: 10, layout_assentos: "2+2", poltrona_portal: false, data_ida: "2999-01-01" }, agencia: { nome: "Ag", pagamento_online: false }, parcelas: [], pagamentos: [], ocupadas: [] };
  const h = paginaPortal({ d, qrSvg: "<svg></svg>", whats: null, hoje: "2026-12-01" });
  assert.ok(!h.includes("<b>Eva</b>")); assert.ok(h.includes("&lt;b&gt;Eva"));
  assert.ok(!h.includes('data-pol="1"'));
  const h2 = paginaPortal({ d: { ...d, excursao: { ...d.excursao, poltrona_portal: true } }, qrSvg: "", hoje: "2026-12-01" });
  assert.ok(h2.includes('data-pol="1"'));
});

test("lista de espera", () => {
  assert.deepEqual(validarEspera({ nome: "José", telefone: "+55 (34) 99111-2222", quantidade: "3", consentimento: true }).dados, { p_nome: "José", p_telefone: "34991112222", p_email: "", p_quantidade: 3 });
  assert.match(validarEspera({ nome: "José", telefone: "34 99111-2222" }).erro, /aceite/);
  assert.match(validarEspera({ nome: "José", telefone: "123", consentimento: true }).erro, /DDD/);
  const base = { agencia: { nome: "Ag" }, excursao: { titulo: "T", preco_passageiro: 100, capacidade_max: 10 }, restantes: 0, fotoUrl: (c) => c, reservasAbertas: true, url: "u" };
  assert.ok(paginaExcursao({ ...base, listaEspera: true }).includes('id="w"'));
  assert.ok(!paginaExcursao({ ...base, listaEspera: false }).includes('id="w"'));
});
