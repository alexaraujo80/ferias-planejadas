// Testes dos alertas de decisão e do checklist: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarAlertas, filtrarDispensados } from "./alertas.js";
import { MODELO_PADRAO, contextoChecklist, statusEfetivo, progresso } from "./checklist.js";

const HOJE = "2026-12-07";
const exc = { id: "e", titulo: "Gramado", status: "vendas_abertas", preco_passageiro: 1090, capacidade_max: 46, data_ida: "2027-01-16" };
const onibus = { id: "o", tipo: "onibus", capacidade: 46, valor_total: 14000, fornecedor: "Viação Serra", escolhida: true, status: "aberta", validade: "2026-12-10", sinal_valor: 4200, sinal_prazo: "2026-12-09" };
const micro = { id: "m", tipo: "micro", capacidade: 28, valor_total: 9800, fornecedor: "Rota", escolhida: false, status: "aberta", validade: "2027-01-01" };
const hotel = { id: "h", fornecedor: "Hotel Serra", diarias: 2, escolhida: true, status: "aberta", validade: "2026-12-30" };
const quartos = [{ cotacao_id: "h", tipo_quarto: "Duplo", capacidade: 2, modo_preco: "por_quarto", valor_diaria: 360 }];
const extras = [{ valor: 1200, base: "total", ativo: true }, { valor: 162, base: "por_passageiro", ativo: true }];
const vendas = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, viajante_id: `v${i}`, status: "sinal_pago", valor_final: 1090, valor_pago: 300, ...extra }));
const base = { excursao: exc, veiculos: [onibus, micro], hospedagens: [hotel], quartos, extras, parcelas: [], hoje: HOJE, dono: true };
const chaves = (l) => l.map((a) => a.chave);

test("25 vendidos: fechar veículo (92% do PE), micro mais vantajoso, cotação e sinal vencendo", () => {
  const a = gerarAlertas({ ...base, vendas: vendas(25) });
  assert.ok(chaves(a).includes("fechar_veiculo"));
  assert.match(a.find((x) => x.chave === "fechar_veiculo").texto, /93%|92%/);
  const m = a.find((x) => x.chave === "veiculo_melhor");
  assert.ok(m);
  assert.match(m.texto, /R\$\s?4\.200,00 a mais/);
  assert.ok(chaves(a).includes("validade:o"));      // vence em 3 dias
  assert.ok(chaves(a).includes("sinal:o"));         // sinal em 2 dias
  assert.ok(!chaves(a).includes("validade:m"));     // não escolhida e há veículo escolhido
  assert.ok(chaves(a).includes("fechar_hospedagem")); // 92% ≥ 80%
  assert.equal(a[0].nivel, "alta");                  // ordenado por prioridade
});

test("poucas vendas e viagem distante: sem alerta de fechar", () => {
  const a = gerarAlertas({ ...base, veiculos: [{ ...onibus, validade: null, sinal_prazo: null }], vendas: vendas(5) });
  assert.ok(!chaves(a).includes("fechar_veiculo"));
  assert.ok(!chaves(a).includes("fechar_hospedagem"));
});

test("regra de dias: faltando 30 dias manda fechar", () => {
  const a = gerarAlertas({ ...base, veiculos: [{ ...onibus, validade: null, sinal_prazo: null }], vendas: vendas(5), hoje: "2026-12-20" });
  assert.match(a.find((x) => x.chave === "fechar_veiculo").titulo, /Prazo/);
});

test("veículo fechado não gera alertas de fechar nem de troca", () => {
  const a = gerarAlertas({ ...base, veiculos: [{ ...onibus, status: "fechada" }, micro], vendas: vendas(25) });
  assert.ok(!chaves(a).includes("fechar_veiculo"));
  assert.ok(!chaves(a).includes("veiculo_melhor"));
  assert.ok(!chaves(a).includes("sinal:o"));
});

test("vendedor não vê alertas de custo, só de recebimento", () => {
  const a = gerarAlertas({ ...base, dono: false, veiculos: [], hospedagens: [], extras: [], vendas: vendas(3), parcelas: [{ venda_id: "s0", numero: 1, valor: 500, vencimento: "2026-12-01", status: "pendente" }] });
  assert.deepEqual(chaves(a), ["atraso"]);
});

test("quitação e checklist perto da viagem", () => {
  const ck = MODELO_PADRAO.map((i, n) => ({ ...i, id: String(n), status: "pendente" }));
  const a = gerarAlertas({ ...base, vendas: vendas(30), hoje: "2027-01-12", checklist: ck, contextoChecklist: {} });
  assert.ok(chaves(a).includes("quitacao"));
  assert.match(a.find((x) => x.chave === "checklist").titulo, /Faltam/);
});

test("preço abaixo do custo é alerta alto", () => {
  const a = gerarAlertas({ ...base, excursao: { ...exc, preco_passageiro: 400 }, vendas: vendas(2) });
  assert.equal(a[0].chave, "nao_viavel");
});

test("alerta dispensado some até a data", () => {
  const l = [{ chave: "atraso" }, { chave: "quitacao" }];
  assert.deepEqual(filtrarDispensados(l, [{ chave: "atraso", ate: "2026-12-10T00:00:00Z" }], Date.parse("2026-12-08T00:00:00Z")).map((x) => x.chave), ["quitacao"]);
  assert.equal(filtrarDispensados(l, [{ chave: "atraso", ate: "2026-12-10T00:00:00Z" }], Date.parse("2026-12-11T00:00:00Z")).length, 2);
});

test("checklist: itens automáticos e % concluído", () => {
  const viajantes = [
    { id: "a", nome_completo: "Maria Silva", cpf: "52998224725", data_nascimento: "1980-01-01", telefone: "1" },
    { id: "b", nome_completo: "João Silva", cpf: "11144477735", data_nascimento: "2015-01-01", responsavel_id: "a" },
  ];
  const c = contextoChecklist({ excursao: exc, veiculos: [{ ...onibus, status: "fechada" }], hospedagens: [hotel], vendas: [{ viajante_id: "a", status: "quitado" }, { viajante_id: "b", status: "sinal_pago" }], viajantes });
  const it = (chave_auto, status = "pendente") => ({ chave_auto, status });
  assert.equal(statusEfetivo(it("veiculo_contratado"), c).status, "ok");
  assert.equal(statusEfetivo(it("hospedagem_confirmada"), c).status, "pendente");
  assert.equal(statusEfetivo(it("cadastros_completos"), c).status, "ok");
  assert.equal(statusEfetivo(it("menores"), c).status, "pendente");          // há 1 menor: o organizador confirma
  assert.equal(statusEfetivo(it("menores", "ok"), c).status, "ok");
  assert.equal(statusEfetivo(it("pagamentos_quitados", "ok"), c).status, "ok"); // pendências tratadas manualmente
  assert.equal(statusEfetivo(it("cadastros_completos", "na"), c).status, "na");
  const sem = contextoChecklist({ excursao: exc, vendas: [{ viajante_id: "a", status: "quitado" }], viajantes });
  assert.equal(statusEfetivo(it("menores"), sem).status, "na");
  const p = progresso([it("veiculo_contratado"), it(null, "ok"), it(null, "na"), it(null)], c);
  assert.deepEqual(p, { ok: 2, total: 3, pendentes: 1, pct: 67 });
});
