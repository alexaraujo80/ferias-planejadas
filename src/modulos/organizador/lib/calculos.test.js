// Testes do motor de cálculo: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { hospedagemPorPessoa, custos, equilibrio, lotacao, compararVeiculos, viradaVeiculo, serieLucro, pctSobrePreco } from "./calculos.js";

// Exemplo do documento de proposta: Gramado, 2 diárias, R$ 1.090
const onibus = { id: "o", tipo: "onibus", capacidade: 46, valor_total: 14000 };
const micro = { id: "m", tipo: "micro", capacidade: 28, valor_total: 9800 };
const hotel = { diarias: 2 };
const quartos = [{ tipo_quarto: "Duplo", capacidade: 2, modo_preco: "por_quarto", valor_diaria: 360 }];
const extras = [
  { categoria: "guia", valor: 1200, base: "total" },
  { categoria: "ingresso", valor: 150, base: "por_passageiro" },
  { categoria: "seguro", valor: 12, base: "por_passageiro" },
  { categoria: "brinde", valor: 999, base: "total", ativo: false },
];

test("hospedagem por pessoa: quarto duplo por quarto", () => {
  assert.equal(hospedagemPorPessoa(hotel, quartos).porPessoa, 360);
});

test("hospedagem: média ponderada pelas vagas", () => {
  const h = hospedagemPorPessoa({ diarias: 1 }, [
    { tipo_quarto: "Duplo", capacidade: 2, modo_preco: "por_quarto", valor_diaria: 200, quantidade_disponivel: 10 }, // 100/p, 20 vagas
    { tipo_quarto: "Triplo", capacidade: 3, modo_preco: "por_quarto", valor_diaria: 240, quantidade_disponivel: 10 }, // 80/p, 30 vagas
  ]);
  assert.equal(h.porPessoa, 88); // (100*20 + 80*30)/50
  assert.equal(h.vagas, 50);
});

test("hospedagem: preço por pessoa e média simples sem quantidades", () => {
  const h = hospedagemPorPessoa({ diarias: 3 }, [
    { tipo_quarto: "Single", capacidade: 1, modo_preco: "por_pessoa", valor_diaria: 100 },
    { tipo_quarto: "Duplo", capacidade: 2, modo_preco: "por_pessoa", valor_diaria: 80 },
  ]);
  assert.equal(h.porPessoa, 270);
  assert.equal(h.vagas, null);
});

test("custos: fixos e variáveis, ignora custo desativado", () => {
  const c = custos({ veiculo: onibus, hospedagem: hotel, quartos, extras });
  assert.equal(c.cf, 15200);
  assert.equal(c.cvBase, 522);
});

test("ponto de equilíbrio e cenários (ônibus)", () => {
  const c = custos({ veiculo: onibus, hospedagem: hotel, quartos, extras });
  const eq = equilibrio({ preco: 1090, cf: c.cf, cvBase: c.cvBase, capacidade: lotacao(46, c.capacidadeVeiculo), vendidos: 25 });
  assert.equal(eq.mc, 568);
  assert.equal(eq.pe, 27);
  assert.equal(eq.primeiroLucro, 27);
  assert.deepEqual(eq.cenarios.map((x) => [x.n, x.lucro]), [[23, -2136], [34, 4112], [46, 10928]]);
  assert.equal(eq.lucroAtual, -1000);
  assert.equal(eq.faltamParaPE, 2);
});

test("ponto de equilíbrio exato: lucro começa no passageiro seguinte", () => {
  const eq = equilibrio({ preco: 200, cf: 1000, cvBase: 100 });
  assert.equal(eq.pe, 10);
  assert.equal(eq.primeiroLucro, 11);
  assert.equal(eq.lucro(10), 0);
});

test("percentual sobre o preço entra no custo variável", () => {
  const eq = equilibrio({ preco: 1000, cf: 9000, cvBase: 500, pct: pctSobrePreco({ taxa_pagamento_pct: 4, impostos_pct: 6 }) });
  assert.equal(eq.cv, 600);
  assert.equal(eq.mc, 400);
  assert.equal(eq.pe, 23);
});

test("preço abaixo do custo variável: inviável", () => {
  const eq = equilibrio({ preco: 400, cf: 1000, cvBase: 500, capacidade: 40 });
  assert.equal(eq.viavel, false);
  assert.equal(eq.pe, null);
  assert.equal(eq.cabeNaLotacao, null);
});

test("lotação usa o menor entre excursão e veículo", () => {
  assert.equal(lotacao(40, 46), 40);
  assert.equal(lotacao(50, 28), 28);
  assert.equal(lotacao("", 28), 28);
  assert.equal(lotacao(null, null), null);
});

test("sugestão de veículo: com 25 vendidos o micro ganha", () => {
  const r = compararVeiculos({ veiculos: [onibus, micro], n: 25, mc: 568, fixosExtras: 1200, capacidadeExcursao: 46 });
  assert.equal(r.melhor.id, "m");
  assert.equal(r.linhas.find((l) => l.id === "m").lucroAtual, 3200);
  assert.equal(r.linhas.find((l) => l.id === "o").lucroAtual, -1000);
});

test("sugestão de veículo: com 30 vendidos só o ônibus comporta", () => {
  const r = compararVeiculos({ veiculos: [onibus, micro], n: 30, mc: 568, fixosExtras: 1200 });
  assert.equal(r.melhor.id, "o");
  assert.equal(r.linhas.find((l) => l.id === "m").comporta, false);
});

test("virada: ônibus compensa a partir de 36 vendidos", () => {
  assert.equal(viradaVeiculo(micro, onibus, 568, 1200, 46), 36);
  assert.equal(viradaVeiculo(micro, onibus, 568, 1200, 30), null); // lotação 30: nunca compensa
});

test("série do gráfico vai de 0 à capacidade", () => {
  const eq = equilibrio({ preco: 1090, cf: 15200, cvBase: 522, capacidade: 46 });
  const s = serieLucro(eq);
  assert.equal(s[0].n, 0);
  assert.equal(s[0].lucro, -15200);
  assert.equal(s[s.length - 1].n, 46);
});
