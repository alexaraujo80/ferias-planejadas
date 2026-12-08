// Central de ajuda: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { GUIAS, FAQ, PRIMEIROS_PASSOS, TRILHAS, buscarAjuda, guiaDaPagina } from "./conteudo.js";

const PAGINAS = ["dashboard", "viagens", "planejamento", "cotacoes", "pagamentos", "roteiro", "beneficios", "despesas", "balanco", "agencia", "planos", "config"];
test("guias completos e apontando para telas que existem", () => {
  const ids = new Set();
  for (const g of GUIAS) {
    assert.ok(!ids.has(g.id), `id repetido ${g.id}`); ids.add(g.id);
    assert.ok(PAGINAS.includes(g.pagina), `${g.id}: tela ${g.pagina}`);
    assert.ok(TRILHAS.some((t) => t.k === g.trilha));
    assert.ok(g.passos.length >= 3 && g.passos.length <= 6, `${g.id}: passos`);
  }
  for (const t of TRILHAS) assert.equal(PRIMEIROS_PASSOS[t.k].length, 5);
  assert.ok(FAQ.every((f) => f.p.endsWith("?")));
});
test("busca sem acento e por trilha", () => {
  assert.ok(buscarAjuda("cotacao").guias.some((g) => g.id === "cotacoes"));
  assert.ok(buscarAjuda("QR CODE").guias.some((g) => g.id === "org-embarque"));
  assert.ok(buscarAjuda("", "organizador").guias.every((g) => g.trilha === "organizador"));
  assert.equal(buscarAjuda("xyzinexistente").guias.length, 0);
  assert.equal(guiaDaPagina("viagens"), "comecar");
  assert.equal(guiaDaPagina("agencia"), "org-agencia");
  assert.equal(guiaDaPagina("planos"), null);
});
