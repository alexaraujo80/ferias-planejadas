// Testes da página pública da excursão: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { textoVagas, validarReserva, paginaExcursao } from "./_pagina.js";

const ok = { nome_completo: " Maria  da Silva ", cpf: "529.982.247-25", data_nascimento: "1980-05-10", telefone: "(34) 99999-0000", email: "Maria@X.com", consentimento: true, embarque_id: "11111111-2222-3333-4444-555555555555" };

test("vagas: faixa quando há muitas, número quando poucas", () => {
  assert.deepEqual(textoVagas(40, 46), { texto: "Vagas disponíveis", classe: "ok" });
  assert.deepEqual(textoVagas(9, 46), { texto: "Restam 9 vagas", classe: "ok" });
  assert.deepEqual(textoVagas(1, 46), { texto: "Última vaga", classe: "ult" });
  assert.deepEqual(textoVagas(3, 46), { texto: "Últimas 3 vagas", classe: "ult" });
  assert.deepEqual(textoVagas(0, 46), { texto: "Esgotado", classe: "esg" });
});

test("reserva: validação e limpeza dos dados", () => {
  assert.deepEqual(validarReserva(ok).dados, { nome_completo: "Maria da Silva", cpf: "52998224725", data_nascimento: "1980-05-10", telefone: "(34) 99999-0000", email: "maria@x.com", embarque_id: ok.embarque_id });
  assert.match(validarReserva({ ...ok, cpf: "123.456.789-00" }).erro, /CPF/);
  assert.match(validarReserva({ ...ok, nome_completo: "Maria" }).erro, /nome completo/);
  assert.match(validarReserva({ ...ok, consentimento: false }).erro, /aceite/);
  assert.match(validarReserva({ ...ok, telefone: "9999" }).erro, /telefone/);
  assert.match(validarReserva({ ...ok, data_nascimento: "2999-01-01" }).erro, /nascimento/);
  assert.ok(validarReserva({ ...ok, site: "http://spam" }).erro);               // isca de robô
  assert.equal(validarReserva({ ...ok, embarque_id: "'; drop" }).dados.embarque_id, "");
});

const dados = (extra = {}) => ({
  agencia: { nome: "Boa <Viagem>", telefone: "(34) 99999-0000" },
  excursao: { titulo: "Gramado & Canela", destino: "Gramado/RS", data_ida: "2027-01-16", data_volta: "2027-01-19", preco_passageiro: 1090, capacidade_max: 46, sinal_publico: 300, reserva_horas: 48, roteiro_resumo: "Dia 1\nDia 2" },
  fotos: [{ caminho: "a/b/capa.jpg" }], embarques: [{ id: "e1", local: "Rodoviária", horario: "22:00:00" }],
  restantes: 12, fotoUrl: (c) => `https://s/${c}`, reservasAbertas: true, pagamentoOnline: true, formas: ["Pix", "cartão"], prazoQuitacao: "2027-01-01", url: "https://app/e/x/y", ...extra,
});

test("página: escapa texto, prévia do WhatsApp e explicação do sinal", () => {
  const h = paginaExcursao(dados());
  assert.ok(h.includes("<title>Gramado &amp; Canela · Boa &lt;Viagem&gt;</title>"));
  assert.ok(h.includes('<meta property="og:image" content="https://s/a/b/capa.jpg">'));
  assert.ok(h.includes("o sinal de <b>R$"));
  assert.ok(h.includes("48 horas"));
  assert.ok(h.includes("Reservar e ir para o pagamento"));
  assert.ok(h.includes("https://wa.me/5534999990000"));
});

test("página: esgotada ou sem pagamento online", () => {
  const esg = paginaExcursao(dados({ restantes: 0 }));
  assert.ok(esg.includes("Esgotado"));
  assert.ok(!esg.includes('id="f"'));
  const off = paginaExcursao(dados({ pagamentoOnline: false }));
  assert.ok(off.includes("a agência entra em contato"));
  assert.ok(off.includes("Enviar reserva"));
});
