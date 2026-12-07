// Testes das regras de viajantes, vendas e exportação: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { cpfValido, formatarCpf, mascaraCpf, idade, pendenciasCadastro, previaParcelas, situacaoVenda, resumoVendas } from "./vendas.js";
import { passageiros, linhasSeguradora, csv, COLUNAS_SEGURADORA } from "./exportar.js";

test("CPF: dígitos verificadores", () => {
  assert.equal(cpfValido("529.982.247-25"), true);
  assert.equal(cpfValido("11144477735"), true);
  assert.equal(cpfValido("52998224724"), false);
  assert.equal(cpfValido("11111111111"), false);
  assert.equal(cpfValido("123"), false);
  assert.equal(formatarCpf("52998224725"), "529.982.247-25");
  assert.equal(mascaraCpf("5299822"), "529.982.2");
  assert.equal(mascaraCpf("52998224725999"), "529.982.247-25");
});

test("idade na data da viagem", () => {
  assert.equal(idade("2009-01-20", "2027-01-15"), 17);
  assert.equal(idade("2009-01-15", "2027-01-15"), 18);
  assert.equal(idade(null, "2027-01-15"), null);
});

test("pendências do cadastro (seguro)", () => {
  assert.deepEqual(pendenciasCadastro({ nome_completo: "Maria Silva", cpf: "52998224725", data_nascimento: "1980-01-01", telefone: "34 9" }, "2027-01-15"), []);
  assert.deepEqual(pendenciasCadastro({ nome_completo: "Maria" }, "2027-01-15"), ["nome completo", "CPF", "data de nascimento", "telefone ou e-mail"]);
  // menor com responsável dispensa telefone próprio; sem responsável é pendência
  assert.deepEqual(pendenciasCadastro({ nome_completo: "João Silva", cpf: "11144477735", data_nascimento: "2015-01-01", responsavel_id: "x" }, "2027-01-15"), []);
  assert.deepEqual(pendenciasCadastro({ nome_completo: "João Silva", cpf: "11144477735", data_nascimento: "2015-01-01", email: "a@b" }, "2027-01-15"), ["responsável (menor de idade)"]);
});

test("prévia de parcelas igual ao banco", () => {
  assert.deepEqual(previaParcelas(900, 3, "2027-01-10", 300).map((p) => [p.numero, p.valor, p.vencimento]), [[1, 300, "2027-01-10"], [2, 300, "2027-02-10"], [3, 300, "2027-03-10"]]);
  const p7 = previaParcelas(900, 7, "2027-01-10");
  assert.equal(p7[6].valor, 128.58);
  assert.equal(p7.reduce((a, p) => a + p.valor, 0).toFixed(2), "900.00");
  assert.equal(previaParcelas(500, 2, "2027-01-31")[1].vencimento, "2027-02-28"); // fim de mês
});

test("situação da venda: atraso considera pagamento parcial", () => {
  const venda = { id: "s", status: "sinal_pago", valor_final: 900, valor_pago: 450 };
  const parcelas = [
    { venda_id: "s", numero: 1, valor: 300, vencimento: "2027-01-10", status: "paga" },
    { venda_id: "s", numero: 2, valor: 300, vencimento: "2027-02-10", status: "pendente" }, // 150 já pagos
    { venda_id: "s", numero: 3, valor: 300, vencimento: "2027-03-10", status: "pendente" },
  ];
  const s = situacaoVenda(venda, parcelas, "2027-02-20");
  assert.equal(s.saldo, 450);
  assert.equal(s.emAtraso, 150);
  assert.equal(s.qtdAtraso, 1);
  assert.equal(s.proximo.numero, 3);
  assert.equal(situacaoVenda(venda, parcelas, "2027-01-01").emAtraso, 0);
  assert.equal(situacaoVenda({ ...venda, status: "cancelado" }, parcelas, "2027-12-01").saldo, 0);
});

test("resumo da excursão ignora canceladas", () => {
  const r = resumoVendas([
    { id: "a", status: "quitado", valor_final: 1000, valor_pago: 1000, desconto: 90 },
    { id: "b", status: "reservado", valor_final: 1000, valor_pago: 0, desconto: 0 },
    { id: "c", status: "cancelado", valor_final: 1000, valor_pago: 200, desconto: 0 },
  ], [{ venda_id: "b", numero: 1, valor: 1000, vencimento: "2027-01-01", status: "pendente" }], "2027-02-01");
  assert.deepEqual([r.vendidos, r.totalVendido, r.recebido, r.aReceber, r.emAtraso, r.inadimplentes, r.cancelados], [2, 2000, 1000, 1000, 1000, 1, 1]);
});

test("exportação: ordem por embarque e nome, colunas da seguradora e CSV para Excel", () => {
  const lista = passageiros({
    excursao: { data_ida: "2027-01-15" },
    embarques: [{ id: "e2", local: "Posto", ordem: 1 }, { id: "e1", local: "Rodoviária", ordem: 0 }],
    viajantes: [
      { id: "v1", nome_completo: "Zélia Prado", cpf: "52998224725", data_nascimento: "1980-05-10", telefone: "34 99999-0000" },
      { id: "v2", nome_completo: "Álvaro Lima", cpf: "11144477735", data_nascimento: "2015-03-01", responsavel_id: "v1" },
      { id: "v3", nome_completo: "Bruno Cancelado" },
    ],
    vendas: [
      { id: "s1", viajante_id: "v1", embarque_id: "e2", status: "quitado" },
      { id: "s2", viajante_id: "v2", embarque_id: "e2", status: "reservado" },
      { id: "s3", viajante_id: "v3", embarque_id: "e1", status: "cancelado" },
    ],
  });
  assert.deepEqual(lista.map((p) => p.viajante.nome_completo), ["Álvaro Lima", "Zélia Prado"]);
  const l = linhasSeguradora(lista);
  assert.deepEqual(l[0], ["Álvaro Lima", "111.444.777-35", "01/03/2015", 11, "34 99999-0000", "", "", "Zélia Prado"]);
  const c = csv(COLUNAS_SEGURADORA, [["Silva; Maria", "x"]]);
  assert.ok(c.startsWith("﻿Nome completo;CPF"));
  assert.ok(c.includes('"Silva; Maria";x'));
});

import { devidoPorParcela, credito, financeiroExcursao, recebidoPorMes } from "./vendas.js";
test("devido por parcela segue a ordem dos pagamentos", () => {
  const v = { id: "s", valor_final: 900, valor_pago: 450 };
  const d = devidoPorParcela(v, [
    { venda_id: "s", numero: 2, valor: 300, status: "pendente" }, { venda_id: "s", numero: 1, valor: 300, status: "paga" },
    { venda_id: "s", numero: 3, valor: 300, status: "pendente" }, { venda_id: "s", numero: 4, valor: 50, status: "cancelada" },
  ]);
  assert.deepEqual(d.map((p) => [p.numero, p.devido]), [[1, 0], [2, 150], [3, 300]]);
  assert.equal(credito({ valor_final: 900, valor_pago: 1200 }), 300);
});
test("financeiro: custo, lucro projetado e em caixa", () => {
  const f = financeiroExcursao({ resumo: { vendidos: 25, totalVendido: 27250, recebido: 15000 }, cf: 15200, cvBase: 522, pct: 4 });
  assert.equal(f.custoTotal, 15200 + 522 * 25 + 1090); // 4% de 27.250 = 1.090
  assert.equal(f.lucroProjetado, 27250 - f.custoTotal);
  assert.equal(f.emCaixa, 15000 - f.custoTotal);
});
test("recebido por mês desconta reembolsos", () => {
  const r = recebidoPorMes([{ pago_em: "2026-12-02", valor: 500 }, { pago_em: "2026-11-15", valor: 300 }, { pago_em: "2026-12-05", valor: 100, tipo: "reembolso" }, { pago_em: "2025-01-01", valor: 9 }], 3, "2026-12-07");
  assert.deepEqual(r, [{ mes: "2026-10", valor: 0 }, { mes: "2026-11", valor: 300 }, { mes: "2026-12", valor: 400 }]);
});
