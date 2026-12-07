// Testes do Stripe Connect do organizador, com Stripe e banco simulados: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { statusConta, formasCheckout, montarCheckout, processarEvento, paginaHtml } from "./_logica.js";

const agencia = { stripe_account_id: "acct_1", stripe_pronto: true, stripe_pix: true, stripe_cartao: true, pagamento_formas: ["pix", "cartao"] };
const link = { id: "lk1", token: "tok-1", venda_id: "v1", agencia_id: "ag1", valor: 300, descricao: "Parcela 2 de 3 — Gramado", status: "ativo" };
const venda = { status: "sinal_pago", valor_final: 900, valor_pago: 700 };

test("status da conta conectada", () => {
  assert.deepEqual(statusConta({ charges_enabled: true, details_submitted: true, capabilities: { card_payments: "active", pix_payments: "active" } }), { pronto: true, pix: true, cartao: true, pendencias: 0 });
  assert.deepEqual(statusConta({ charges_enabled: false, details_submitted: true, capabilities: { card_payments: "inactive" }, requirements: { currently_due: ["external_account"] } }), { pronto: false, pix: false, cartao: false, pendencias: 1 });
});

test("formas: o que a agência escolheu e o Stripe tem ativo", () => {
  assert.deepEqual(formasCheckout(agencia), ["pix", "card"]);
  assert.deepEqual(formasCheckout({ ...agencia, stripe_pix: false }), ["card"]);
  assert.deepEqual(formasCheckout({ ...agencia, pagamento_formas: ["pix"] }), ["pix"]);
});

test("checkout cobra o menor entre o link e o saldo", () => {
  const r = montarCheckout({ link, venda, agencia, excursao: { titulo: "Gramado" }, viajante: { nome_completo: "Ana Lima", email: "ana@x.com" }, base: "https://app" });
  assert.equal(r.valorCentavos, 20000); // saldo 200 < link 300
  assert.equal(r.params.line_items[0].price_data.currency, "brl");
  assert.equal(r.params.line_items[0].price_data.unit_amount, 20000);
  assert.deepEqual(r.params.payment_method_types, ["pix", "card"]);
  assert.equal(r.params.metadata.link_id, "lk1");
  assert.equal(r.params.metadata.origem, "ferias_planejadas");
  assert.equal(r.params.customer_email, "ana@x.com");
  assert.equal(r.params.success_url, "https://app/pagar/tok-1?ok=1");
  assert.equal(r.params.payment_method_options.pix.expires_after_seconds, 1800);
});

test("checkout: mensagens em vez de cobrar", () => {
  const b = { link, venda, agencia, base: "x" };
  assert.match(montarCheckout({ ...b, link: { ...link, status: "pago" } }).erro, /já foi pago/);
  assert.match(montarCheckout({ ...b, link: { ...link, status: "cancelado" } }).erro, /cancelado/);
  assert.match(montarCheckout({ ...b, venda: { ...venda, status: "cancelado" } }).erro, /cancelada/);
  assert.match(montarCheckout({ ...b, venda: { ...venda, valor_pago: 900 } }).erro, /Não há valor em aberto/);
  assert.match(montarCheckout({ ...b, agencia: { ...agencia, stripe_pronto: false } }).erro, /não ativou/);
  assert.match(montarCheckout({ ...b, agencia: { ...agencia, pagamento_formas: [] } }).erro, /nem cartão/);
});

function deps(pi) {
  const chamadas = [];
  return {
    chamadas,
    rpc: async (nome, args) => { chamadas.push([nome, args]); return "OK"; },
    stripe: { paymentIntents: { retrieve: async (id, params, opts) => { chamadas.push(["retrieve", id, opts.stripeAccount]); return pi; } } },
  };
}

test("webhook: cartão pago registra na hora", async () => {
  const d = deps({ id: "pi_1", amount_received: 20000, latest_charge: { payment_method_details: { type: "card" } } });
  const r = await processarEvento({ type: "checkout.session.completed", account: "acct_1", created: 1765000000, data: { object: { payment_status: "paid", amount_total: 20000, payment_intent: "pi_1", metadata: { link_id: "lk1", origem: "ferias_planejadas" } } } }, d);
  assert.equal(r, "pagamento: OK");
  assert.deepEqual(d.chamadas[0], ["retrieve", "pi_1", "acct_1"]);
  const [nome, a] = d.chamadas[1];
  assert.equal(nome, "registrar_pagamento_stripe");
  assert.deepEqual([a.p_conta, a.p_link, a.p_valor, a.p_forma, a.p_ref], ["acct_1", "lk1", 200, "cartao", "pi_1"]);
});

test("webhook: Pix ainda não pago espera o async_payment_succeeded", async () => {
  const d = deps({});
  const sess = { payment_status: "unpaid", payment_intent: "pi_2", amount_total: 30000, metadata: { link_id: "lk1", origem: "ferias_planejadas" } };
  assert.match(await processarEvento({ type: "checkout.session.completed", account: "acct_1", data: { object: sess } }, d), /aguardando/);
  assert.equal(d.chamadas.length, 0);
  const d2 = deps({ id: "pi_2", latest_charge: { payment_method_details: { type: "pix" } } });
  await processarEvento({ type: "checkout.session.async_payment_succeeded", account: "acct_1", data: { object: { ...sess, payment_status: "paid" } } }, d2);
  assert.equal(d2.chamadas[1][1].p_forma, "pix");
  assert.equal(d2.chamadas[1][1].p_valor, 300);
});

test("webhook: ignora checkouts que não são do organizador", async () => {
  const d = deps({});
  assert.match(await processarEvento({ type: "checkout.session.completed", account: "acct_1", data: { object: { payment_status: "paid", metadata: {} } } }, d), /ignorado/);
});

test("webhook: reembolso só quando concluído", async () => {
  const d = deps({});
  assert.match(await processarEvento({ type: "refund.created", account: "acct_1", data: { object: { id: "re_1", status: "pending", amount: 5000, payment_intent: "pi_1" } } }, d), /aguardando/);
  await processarEvento({ type: "refund.updated", account: "acct_1", data: { object: { id: "re_1", status: "succeeded", amount: 5000, payment_intent: "pi_1", created: 1765000000 } } }, d);
  assert.deepEqual(d.chamadas[0][0], "registrar_reembolso_stripe");
  assert.deepEqual([d.chamadas[0][1].p_payment_intent, d.chamadas[0][1].p_ref, d.chamadas[0][1].p_valor], ["pi_1", "re_1", 50]);
});

test("webhook: conta atualizada grava Pix e cartão", async () => {
  const d = deps({});
  await processarEvento({ type: "account.updated", account: "acct_1", data: { object: { id: "acct_1", charges_enabled: true, details_submitted: true, capabilities: { card_payments: "active", pix_payments: "inactive" } } } }, d);
  assert.deepEqual(d.chamadas[0], ["atualizar_stripe_agencia", { p_conta: "acct_1", p_pronto: true, p_pix: false, p_cartao: true }]);
});

test("página pública escapa texto", () => {
  const h = paginaHtml({ titulo: "<b>x</b>", mensagem: "a & b", agencia: "Ag" });
  assert.ok(h.includes("&lt;b&gt;x&lt;/b&gt;"));
  assert.ok(h.includes("a &amp; b"));
});
