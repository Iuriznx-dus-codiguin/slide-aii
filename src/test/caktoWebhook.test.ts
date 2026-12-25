// Regras puras do webhook da Cakto que decidem dinheiro: o que um reembolso
// desfaz e como o e-mail do comprador é casado com a conta. Os testes Deno em
// supabase/functions/cakto-webhook/index.test.ts cobrem segredo, plano e
// classificação; estes rodam no vitest junto com o resto da suíte.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkoutMaps, classifyEvent, escapeLike, extractBasePrice, extractCaktoId, extractEventType, orderKeyFor,
  paidTemplateFor, priceMatchesPlan, resolvePlan, shouldReprocess,
} from "../../supabase/functions/cakto-webhook/lib.ts";
import { CHECKOUT_URLS, ENTERPRISE_CHECKOUT_URLS, PLAN_PRICE_CENTS, isMonthlyCycleDue, type PaidPlan } from "../lib/cakto";

const PLANS = Object.keys(PLAN_PRICE_CENTS) as PaidPlan[];
const order = (data: Record<string, unknown>) => ({ event: "purchase_approved", data });

describe("resolvePlan — cada oferta credita o seu plano", () => {
  it("todo link preenchido em CHECKOUT_URLS é reconhecido", () => {
    for (const plan of PLANS) {
      expect(resolvePlan(order({ checkoutUrl: CHECKOUT_URLS[plan] })), plan).toBe(plan);
    }
  });

  it.each([
    ["ws2s6v5", "edu_mensal"], ["gyxqkhy", "edu_trimestral"], ["eikbsjz", "edu_anual"],
    ["8hk6vba", "max_mensal"], ["aubz6ai", "max_trimestral"], ["57bwznr", "max_anual"],
  ])("oferta %s → %s, pelo link (com ou sem origem da venda) ou pelo id da oferta", (offer, plan) => {
    expect(resolvePlan(order({ checkoutUrl: `https://pay.cakto.com.br/${offer}?sck=pagina-de-vendas` }))).toBe(plan);
    expect(resolvePlan(order({ checkoutUrl: `https://pay.cakto.com.br/${offer}` }))).toBe(plan);
    expect(resolvePlan(order({ offer: { id: offer } }))).toBe(plan);
    expect(resolvePlan({ event: "subscription_renewed", data: { subscription: { id: "s1", offer } } })).toBe(plan);
  });

  it("Enterprise por link: valor negociado credita o plano; oferta desconhecida no produto, só pelo preço de tabela", () => {
    expect(resolvePlan(order({ checkoutUrl: ENTERPRISE_CHECKOUT_URLS.max_mensal, baseAmount: 990 }))).toBe("max_mensal");
    const product = { id: "996784" };
    expect(resolvePlan(order({ product, offer: { id: "nova" }, baseAmount: 147 }))).toBe("max_mensal");
    expect(resolvePlan(order({ product, offer: { id: "nova" }, baseAmount: 990 }))).toBeUndefined();
  });

  it("colar o link de uma oferta basta para o webhook reconhecer o plano", () => {
    const urls = { ...CHECKOUT_URLS, edu_mensal: "https://pay.cakto.com.br/abc1234_111222", edu_anual: "https://pay.cakto.com.br/xyz9876" };
    expect(checkoutMaps(urls).byOffer.abc1234).toBe("edu_mensal");
    expect(resolvePlan(order({ checkoutUrl: urls.edu_mensal }), urls)).toBe("edu_mensal");
    expect(resolvePlan(order({ offer: { id: "xyz9876" }, product: { id: "856334" } }), urls)).toBe("edu_anual");
  });

  it("oferta desconhecida num produto conhecido só vale se o preço for o do plano", () => {
    // EDU criado na Cakto dentro do produto do PRO, com o link ainda não colado:
    // R$ 19,90 nunca pode virar 2.000 créditos.
    const product = { id: "856334" };
    expect(resolvePlan(order({ product, offer: { id: "nova" }, baseAmount: 19.9 }))).toBeUndefined();
    expect(resolvePlan(order({ product, offer: { id: "nova" } }))).toBeUndefined();
    expect(resolvePlan(order({ product, offer: { id: "nova" }, baseAmount: 34.9 }))).toBe("mensal");
    // Sem oferta no pedido (renovação antiga), o produto identifica o plano.
    expect(resolvePlan(order({ product }))).toBe("mensal");
  });

  it("preço em reais ou em centavos", () => {
    expect(priceMatchesPlan("mensal", 34.9)).toBe(true);
    expect(priceMatchesPlan("mensal", 3490)).toBe(true);
    expect(priceMatchesPlan("mensal", 19.9)).toBe(false);
    expect(extractBasePrice({ data: { amount: "88.90" } })).toBe(88.9);
    expect(extractBasePrice({ data: {} })).toBeNull();
  });
});

describe("orderKeyFor / shouldReprocess — cada pedido uma vez, sem perder pagamento", () => {
  it("usa o id do pedido; sem ele, o hash do corpo (reentrega idêntica = mesma chave)", async () => {
    expect(await orderKeyFor(" ord_1 ", "{}")).toBe("ord_1");
    expect(await orderKeyFor(undefined, '{"a":1}')).toBe(await orderKeyFor("", '{"a":1}'));
    expect(await orderKeyFor(undefined, '{"a":1}')).not.toBe(await orderKeyFor(undefined, '{"a":2}'));
  });

  it("evento já processado não repete; o que falhou ou ficou sem conta/plano é refeito no reenvio", () => {
    expect(shouldReprocess({ processed: true, error_message: null })).toBe(false);
    expect(shouldReprocess({ processed: true, error_message: "refund_needs_review:other" })).toBe(false);
    expect(shouldReprocess({ processed: false, error_message: "timeout" })).toBe(true);
    expect(shouldReprocess({ processed: true, error_message: "user not found by email" })).toBe(true);
    expect(shouldReprocess({ processed: true, error_message: "plan not resolved" })).toBe(true);
    expect(shouldReprocess(null)).toBe(false);
  });

  it("todo crédito passa pelo banco: o webhook não escreve saldo nem plano direto", () => {
    const handler = readFileSync("supabase/functions/cakto-webhook/index.ts", "utf8");
    for (const rpc of ["apply_subscription_payment", "apply_single_purchase", "apply_subscription_cancel", "apply_subscription_pause", "apply_order_refund"]) {
      expect(handler, rpc).toContain(`"${rpc}"`);
    }
    expect(handler).not.toMatch(/credits_(monthly|bonus)\s*:/);
    expect(handler).not.toContain("grant_bonus_credits_once");
  });
});

describe("paidTemplateFor — o e-mail conta o que o banco fez", () => {
  it.each([
    ["credited", false, "purchase_single"],
    ["activated", false, "subscription_created"],
    ["renewed", false, "renewal_success"],
    ["renewed", true, "subscription_reactivated"],
    ["upgraded", false, "subscription_upgraded"],
    ["changed", false, "subscription_created"],
    ["scheduled", false, "plan_change_scheduled"],
    ["duplicate", false, null],
  ] as const)("%s (alerta: %s) → %s", (outcome, alert, template) => {
    expect(paidTemplateFor(outcome, alert)).toBe(template);
  });
});

describe("idempotência: compra e reembolso do MESMO pedido não colidem", () => {
  // A Cakto manda o objeto do pedido em `data`: o reembolso chega com o mesmo
  // data.id da compra. A chave única agora é (event_type, cakto_id).
  const order = { id: "ord_123", status: "paid", customer: { email: "a@b.com" } };
  const purchase = { event: "purchase_approved", data: order };
  const refund = { event: "refund", data: { ...order, status: "refunded" } };

  it("mesmo id de pedido, eventos diferentes", () => {
    expect(extractCaktoId(purchase)).toBe(extractCaktoId(refund));
    expect(extractEventType(purchase)).not.toBe(extractEventType(refund));
  });
});

describe("escapeLike — e-mail não vira padrão curinga", () => {
  it("escapa _ % e barra", () => {
    expect(escapeLike("joao_silva@x.com")).toBe("joao\\_silva@x.com");
    expect(escapeLike("100%@x.com")).toBe("100\\%@x.com");
    expect(escapeLike("a\\b@x.com")).toBe("a\\\\b@x.com");
    expect(escapeLike("simples@x.com")).toBe("simples@x.com");
  });
});

describe("classifyEvent — recusas e cobranças apenas geradas nunca contam como pagamento", () => {
  // A Cakto manda o pedido inteiro em `data`; nos próprios testes dela o
  // status vem "paid" até em eventos de recusa.
  it.each([
    ["subscription_renewal_refused", "paid"],
    ["purchase_refused", "paid"],
    ["pix_gerado", "paid"],
    ["boleto_gerado", "waiting_payment"],
    ["picpay_gerado", "paid"],
    ["checkout_abandonment", "paid"],
  ])("%s → ignorado", (event, status) => {
    expect(classifyEvent(event, status)).toBe("ignored");
  });

  it("pagamentos reais continuam como pagos; reembolso e cancelamento mantêm a precedência", () => {
    expect(classifyEvent("purchase_approved", "paid")).toBe("paid");
    expect(classifyEvent("subscription_renewed", "paid")).toBe("paid");
    expect(classifyEvent("subscription_created", "active")).toBe("paid");
    expect(classifyEvent("refund", "paid")).toBe("refund");
    expect(classifyEvent("chargeback", "paid")).toBe("refund");
    expect(classifyEvent("subscription_canceled", "paid")).toBe("canceled");
  });

  it("cobrança que expira não cancela a assinatura, embora o pedido venha com status canceled", () => {
    for (const event of ["pix_expirado", "boleto_expirado", "picpay_expirado", "subscription_renewal_pending", "purchase_expired"]) {
      for (const status of ["canceled", "paid", "waiting_payment", undefined]) {
        expect(classifyEvent(event, status), `${event}/${status}`).toBe("ignored");
      }
    }
    // Evento desconhecido com pedido cancelado também não: só cancela o evento que diz isso.
    expect(classifyEvent("order_updated", "canceled")).toBe("ignored");
    expect(classifyEvent("assinatura_cancelled")).toBe("canceled");
  });
});

describe("isMonthlyCycleDue — cota renova 1 mês após o início do ciclo (igual ao banco)", () => {
  it("renova exatamente um mês depois da âncora, não no dia 1º", () => {
    expect(isMonthlyCycleDue("2026-09-25", new Date("2026-10-01T00:00:00Z"))).toBe(false);
    expect(isMonthlyCycleDue("2026-09-25", new Date("2026-10-24T23:59:59Z"))).toBe(false);
    expect(isMonthlyCycleDue("2026-09-25", new Date("2026-10-25T00:00:00Z"))).toBe(true);
  });
  it("âncoras antigas no dia 1º continuam renovando no dia 1º", () => {
    expect(isMonthlyCycleDue("2026-09-01", new Date("2026-09-30T23:00:00Z"))).toBe(false);
    expect(isMonthlyCycleDue("2026-09-01", new Date("2026-10-01T00:00:00Z"))).toBe(true);
  });
  it("fim de mês com o mesmo corte do Postgres (31/01 + 1 mês = 28/02)", () => {
    expect(isMonthlyCycleDue("2027-01-31", new Date("2027-02-27T23:00:00Z"))).toBe(false);
    expect(isMonthlyCycleDue("2027-01-31", new Date("2027-02-28T00:00:00Z"))).toBe(true);
  });
  it("sem âncora, a cota está disponível", () => {
    expect(isMonthlyCycleDue(null)).toBe(true);
  });
  it("no fim do período pago a cota não renova sozinha: espera o pagamento", () => {
    const end = "2026-10-25T10:00:00Z";
    // O ciclo venceria no dia 25, dentro da margem do fim do período: só o pagamento libera.
    expect(isMonthlyCycleDue("2026-09-25", new Date("2026-10-25T09:00:00Z"), end)).toBe(false);
    // No meio de um trimestre, renova normalmente.
    expect(isMonthlyCycleDue("2026-09-25", new Date("2026-10-25T09:00:00Z"), "2026-12-25T10:00:00Z")).toBe(true);
  });
});

describe("classifyEvent — eventos oficiais da Cakto (payload de teste traz status paid)", () => {
  it.each([
    ["webhook_test", "ignored"], ["refund_requested", "ignored"], ["subscription_late", "ignored"],
    ["subscription_renewal_refused", "ignored"], ["purchase_refused", "ignored"], ["pix_gerado", "ignored"],
    ["boleto_gerado", "ignored"], ["picpay_gerado", "ignored"], ["checkout_abandonment", "ignored"],
    ["subscription_paused", "paused"], ["subscription_resumed", "resumed"],
    ["subscription_late_recovered", "paid"], ["refund", "refund"], ["chargeback", "refund"],
  ])("%s → %s", (event, expected) => {
    expect(classifyEvent(event, "paid")).toBe(expected);
  });
});
