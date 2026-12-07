// Testes da Fase 5: assentos, quartos, mensagens, documentos e painel: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { gerarMapa, distribuirQuartos, sugerirQuartos, grupoDoViajante } from "./assentos.js";
import { linkWhats, mensagem, mensagemVaga, mensagemDivulgacao } from "./mensagens.js";
import { dadosContrato, textoRecibo, linhasRooming } from "./documentos.js";
import { rankingDestinos, clientesRecorrentes, nps, resumoAgencia } from "./painel.js";

test("mapa 2+2 com 46 lugares: 12 fileiras, última com 2", () => {
  const m = gerarMapa(46, "2+2");
  assert.equal(m.fileiras.length, 12);
  assert.deepEqual(m.fileiras[0], [1, 2, "c", 3, 4]);
  assert.deepEqual(m.fileiras[11], [45, 46, "c", null, null]);
  assert.deepEqual(gerarMapa(15, "1+1").fileiras[7], [15, "c", null]);
  assert.deepEqual(gerarMapa(5, "2+1").fileiras.map((f) => f.length), [4, 4]);
});

test("quartos: grupos juntos, respeita quem já tem quarto", () => {
  const quartos = [{ id: "d1", capacidade: 2 }, { id: "d2", capacidade: 2 }, { id: "t1", capacidade: 3 }];
  const pass = [
    { venda_id: "mae", grupo: "mae" }, { venda_id: "filho", grupo: "mae" }, { venda_id: "filha", grupo: "mae" },
    { venda_id: "ana", grupo: "ana" }, { venda_id: "jo", grupo: "jo", quarto_id: "d1" }, { venda_id: "bia", grupo: "bia" },
  ];
  const r = distribuirQuartos(pass, quartos);
  assert.equal(r.atribuicoes.mae, "t1"); assert.equal(r.atribuicoes.filho, "t1"); assert.equal(r.atribuicoes.filha, "t1");
  assert.equal(r.atribuicoes.jo, undefined);                       // já estava no d1
  assert.deepEqual([r.atribuicoes.ana, r.atribuicoes.bia].sort(), ["d1", "d2"]);
  assert.deepEqual(r.semQuarto, []);
  assert.deepEqual(distribuirQuartos([{ venda_id: "a" }, { venda_id: "b" }], [{ id: "s", capacidade: 1 }]).semQuarto, ["b"]);
  assert.equal(grupoDoViajante({ id: "x", responsavel_id: "y" }), "y");
});

test("sugestão de quartos usa o duplo", () => {
  const q = sugerirQuartos([{ tipo_quarto: "Triplo", capacidade: 3 }, { tipo_quarto: "Duplo", capacidade: 2 }], 7);
  assert.equal(q.length, 4); assert.equal(q[0].tipo, "Duplo"); assert.equal(q[3].nome, "104");
});

test("WhatsApp: número brasileiro e mensagens", () => {
  assert.equal(linkWhats("(34) 99999-0000", "oi"), "https://wa.me/5534999990000?text=oi");
  assert.equal(linkWhats("+55 34 99999-0000", "x").startsWith("https://wa.me/5534999990000"), true);
  assert.equal(linkWhats("1234", "x"), null);
  const c = { agencia: { nome: "Boa Viagem" }, excursao: { titulo: "Gramado", data_ida: "2027-01-16", roteiro_resumo: "Dia 1" }, viajante: { nome_completo: "Maria Silva" }, venda: { valor_final: 1000, valor_pago: 300, poltrona: 7 }, embarque: { local: "Rodoviária", horario: "22:00:00" }, saldo: 700, portalUrl: "https://app/v/t" };
  const lem = mensagem({ ...c, tipo: "lembrete" });
  assert.match(lem, /Olá, Maria!/); assert.match(lem, /Poltrona 7/); assert.match(lem, /22:00/); assert.match(lem, /R\$\s?700,00/); assert.match(lem, /https:\/\/app\/v\/t/);
  assert.match(mensagem({ ...c, tipo: "cobranca", emAtraso: 350 }), /R\$\s?350,00 em atraso/);
  assert.match(mensagem({ ...c, tipo: "roteiro" }), /Dia 1/);
  assert.match(mensagemVaga({ excursao: c.excursao, nome: "Lia Costa", paginaUrl: "u" }), /Abriu vaga/);
  assert.match(mensagemDivulgacao({ excursao: { titulo: "Aparecida", preco_passageiro: 380 }, nome: "José" }), /SAIR/);
});

test("contrato, recibo e rooming list", () => {
  const d = dadosContrato({ agencia: { nome: "Boa Viagem", documento: "12.345.678/0001-90" }, excursao: { titulo: "Gramado", data_ida: "2027-01-16" }, viajante: { nome_completo: "Pedro Lima", cpf: "11144477735", data_nascimento: "2015-07-05" }, responsavel: { nome_completo: "Ana Lima", cpf: "39053344705" }, venda: { valor_bruto: 1090, desconto: 300, valor_final: 790, valor_pago: 290, poltrona: 6 }, parcelas: [{ numero: 2, vencimento: "2027-01-01", valor: 500, status: "pendente" }, { numero: 1, vencimento: "2026-12-01", valor: 290, status: "paga" }] });
  assert.equal(d.partes[2][0], "RESPONSÁVEL");
  assert.match(d.partes[1][1], /111\.444\.777-35/);
  assert.deepEqual(d.parcelas.map((p) => p[0]), ["1ª", "2ª"]);
  assert.ok(d.valores.some(([k]) => k === "Desconto"));
  assert.match(textoRecibo({ agencia: {}, excursao: { titulo: "Gramado" }, viajante: { nome_completo: "Ana", cpf: "39053344705" }, pagamento: { valor: 300, forma: "pix", pago_em: "2026-12-05" } }), /quantia de R\$\s?300,00, paga por Pix em 05\/12\/2026/);
  const r = linhasRooming([{ id: "q1", nome: "101", tipo: "Duplo", capacidade: 2 }, { id: "q2", nome: "102", tipo: "Duplo", capacidade: 2 }], [{ venda: { quarto_id: "q1" }, viajante: { nome_completo: "A" }, idade: 40 }, { venda: { quarto_id: null }, viajante: { nome_completo: "B" } }]);
  assert.deepEqual(r.map((l) => l[2]), ["A", "(vago)", "B"]);
});

test("painel: ranking, recorrentes, NPS e resumo", () => {
  const linhas = [
    { e: { destino: "Gramado/RS", status: "concluida", capacidade_max: 46 }, vendidos: 40, totalVendido: 43600, lucroProjetado: 7000 },
    { e: { destino: "gramado/rs ", status: "vendas_abertas", capacidade_max: 46 }, vendidos: 20, totalVendido: 21800, lucroProjetado: -1000 },
    { e: { destino: "Aparecida/SP", status: "concluida", capacidade_max: 28 }, vendidos: 28, totalVendido: 10640, lucroProjetado: 3000 },
    { e: { destino: "X", status: "cancelada", capacidade_max: 10 }, vendidos: 0, totalVendido: 0, lucroProjetado: 0 },
  ];
  const rk = rankingDestinos(linhas);
  assert.equal(rk.length, 2); assert.equal(rk[0].excursoes, 2); assert.equal(rk[0].lucro, 6000); assert.equal(rk[1].destino, "Aparecida/SP");
  const vendas = [{ viajante_id: "a", excursao_id: "1", status: "quitado", valor_final: 100 }, { viajante_id: "a", excursao_id: "2", status: "quitado", valor_final: 200 }, { viajante_id: "b", excursao_id: "1", status: "quitado", valor_final: 100 }, { viajante_id: "b", excursao_id: "2", status: "cancelado", valor_final: 200 }];
  const rc = clientesRecorrentes(vendas, [{ id: "a", nome_completo: "Ana" }, { id: "b", nome_completo: "Bia" }]);
  assert.deepEqual(rc.map((c) => [c.viajante.nome_completo, c.viagens, c.gasto]), [["Ana", 2, 300]]);
  assert.deepEqual(nps([10, 9, 8, 6, 3]), { nps: 0, media: 7.2, respostas: 5, promotores: 2, detratores: 2 });
  const ra = resumoAgencia(linhas, vendas);
  assert.equal(ra.excursoes, 3); assert.equal(ra.ocupacao, 73.33); assert.equal(ra.taxaRetorno, 50);
});
