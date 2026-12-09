// Day use e excursão: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { pessoasDaViagem, precoPessoa, mediaCardapio, custoDayUse, rankingDayUse, sugestaoDias, resumoConsumo } from "./dayuse.js";
import { notaTransporte, dadosDaOferta, prosConsExcursao, ehExcursao, situacaoEmbarque } from "./excursao.js";

const trip = { adults: 2, children: 2, childrenAges: "4, 9" };

test("pessoas e preço por idade", () => {
  assert.deepEqual(pessoasDaViagem(trip), [null, null, 4, 9]);
  const d = { adultPrice: 150, childPrice: 75, childPriceUntil: 11, childFreeUntil: 5 };
  assert.deepEqual(pessoasDaViagem(trip).map((i) => precoPessoa(d, i)), [150, 150, 0, 75]);
  assert.equal(precoPessoa({ adultPrice: 100 }, 9), 100);           // sem preço de criança: paga como adulto
  assert.equal(precoPessoa({ adultPrice: 100, childPrice: 50 }, 13), 100); // passou da idade padrão (12)
});

test("consumação total, parcial e cardápio", () => {
  assert.equal(mediaCardapio([{ dish: "Peixe", price: 180, serves: 3 }, { dish: "Porção", price: 40 }]), 50);
  assert.equal(mediaCardapio([{ dish: "x" }]), null);
  const base = { adultPrice: 150, childPrice: 75, childFreeUntil: 5, menu: [{ price: 60 }] };
  const t = custoDayUse({ ...base, consumo: "total" }, trip);
  assert.deepEqual([t.entrada, t.credito, t.liquido, t.pagantes], [375, 375, 0, 3]);
  assert.equal(t.comida, 60 * 3);           // 2 adultos + 2 crianças até 10 anos (meia porção) = 3
  assert.equal(t.gastoDia, 375);            // comida (180) coberta pelo crédito (375): sobra não volta
  const p = custoDayUse({ ...base, consumo: "parcial", consumoValor: 50 }, trip);
  assert.deepEqual([p.credito, p.liquido, p.gastoDia], [150, 225, 375 + 30]);
  const n = custoDayUse({ ...base, consumo: "nao" }, trip);
  assert.deepEqual([n.credito, n.gastoDia], [0, 375 + 180]);
  assert.equal(resumoConsumo({ consumo: "parcial", consumoValor: 50 }), "Consumação parcial: R$ 50,00 por pessoa");
});

test("ranking redistribui pesos e sugere os N melhores sem repetir", () => {
  const lista = [
    { id: "a", name: "Caro completo", adultPrice: 300, consumo: "total", features: ["Piscina", "Bar", "Toalha", "Restaurante", "Wi-Fi", "Transfer", "Estacionamento", "Acessibilidade", "Música ao vivo", "Recreação infantil"], rating: 5, acceptsClubs: "sim", clubs: ["pg"], menu: [{ price: 80 }] },
    { id: "b", name: "Barato simples", adultPrice: 80, consumo: "nao", features: ["Piscina"], rating: 3, menu: [{ price: 40 }] },
    { id: "c", name: "Sem dados", adultPrice: "" },
  ];
  const r = rankingDayUse(lista, { adults: 2 }, [{ id: "pg" }]);
  assert.equal(r[0].d.id, "a");              // custo líquido zero (vira consumação) + estrutura + clube
  assert.equal(r[0].p.clubes, 100);
  assert.equal(r[1].p.clubes, null); assert.ok(r[1].falta.includes("Clubes de benefícios"));
  assert.equal(r[2].nota, null);
  const s2 = sugestaoDias(r, 2);
  assert.deepEqual(s2.escolhidos.map((x) => x.d.id), ["a", "b"]);
  assert.equal(s2.total, 600 + (160 + 80));  // a: entrada 600 cobre a comida; b: 160 + comida 80
  const s3 = sugestaoDias(r, 3);
  assert.equal(s3.faltam, 1);                // o terceiro não tem dados para entrar
});

test("excursão: nota de transporte, dados da oferta e embarque", () => {
  assert.equal(notaTransporte({}).nota, null);
  const q = { kind: "excursao", agency: "Boa Viagem", phone: "34 9999", vehicle: "leito", amenities: ["Ar-condicionado", "Banheiro", "Wi-Fi"], guide: "sim", antt: "sim", includes: ["Transporte", "Hospedagem"], boardingPlace: "Rodoviária" };
  const n = notaTransporte(q);
  assert.equal(Math.round(n.nota), Math.round((100 + 50 + 100 + 100) / 4));
  assert.match(n.det, /ônibus leito/);
  const exc = dadosDaOferta({ organizer: "Já preenchido", seat: "12" }, q);
  assert.deepEqual([exc.organizer, exc.contact, exc.vehicle, exc.boarding, exc.seat], ["Já preenchido", "34 9999", "leito", "Rodoviária", "12"]);
  assert.ok(prosConsExcursao(q).pros.includes("Guia acompanhante"));
  assert.equal(ehExcursao({ transport: ["Excursão"] }), true);
  assert.equal(situacaoEmbarque({ startDate: "2027-01-10" }, "2027-01-07"), "Embarque em 3 dias");
  assert.equal(situacaoEmbarque({ startDate: "2027-01-10" }, "2027-01-11"), null);
});
