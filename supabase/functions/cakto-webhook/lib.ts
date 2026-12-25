// Lógica pura do webhook da Cakto — extraída para permitir testes automatizados
// sem depender de rede, banco ou segredos de produção.

import {
  CHECKOUT_URLS, ENTERPRISE_CHECKOUT_PRICE_CENTS, ENTERPRISE_CHECKOUT_URLS, PLAN_PRICE_CENTS, type CheckoutPlan,
} from "../_shared/plans.ts";

export type Plan = CheckoutPlan;

/** Ofertas que creditam: as do site e as do Enterprise pago por link (antigo MAX). */
const ALL_CHECKOUT_URLS: Record<Plan, string> = { ...CHECKOUT_URLS, ...ENTERPRISE_CHECKOUT_URLS };
const ALL_PRICE_CENTS: Record<Plan, number> = { ...PLAN_PRICE_CENTS, ...ENTERPRISE_CHECKOUT_PRICE_CENTS };

export type EventAction = "paid" | "canceled" | "refund" | "paused" | "resumed" | "ignored";

/**
 * Link de checkout → plano, a partir dos links de _shared/plans.ts:
 * colar o link de um plano novo lá já faz o webhook reconhecê-lo.
 */
export const checkoutMaps = (urls: Record<string, string> = ALL_CHECKOUT_URLS) => {
  const bySlug: Record<string, Plan> = {};
  const byOffer: Record<string, Plan> = {};
  const byProduct: Record<string, Plan> = {};
  for (const [plan, url] of Object.entries(urls)) {
    const slug = url.trim().match(/pay\.cakto\.com\.br\/([^/?#]+)/i)?.[1];
    if (!slug) continue;
    // "qw6rzxx_856330": id da oferta + id do produto (nem todo link traz o segundo).
    const [offer, product] = slug.split("_");
    bySlug[slug] = plan as Plan;
    byOffer[offer] = plan as Plan;
    if (product) byProduct[product] = plan as Plan;
  }
  return { bySlug, byOffer, byProduct };
};

export const dig = (obj: any, paths: string[]): any => {
  for (const p of paths) {
    const v = p.split(".").reduce((a: any, k: string) => (a == null ? a : a[k]), obj);
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return undefined;
};

export const normalizeSecret = (value: string | null | undefined): string | null => {
  if (!value) return null;
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  return trimmed
    .replace(/^Bearer\s+/i, "")
    .replace(/^Token\s+/i, "")
    .replace(/^Secret\s+/i, "")
    .trim();
};

/**
 * Comparação em tempo constante — evita que um atacante descubra o segredo
 * medindo quanto tempo a checagem leva para falhar (timing attack).
 */
const timingSafeEqual = (a: string, b: string): boolean => {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  // Compara sempre o mesmo número de bytes, independentemente do tamanho.
  const len = Math.max(ea.length, eb.length);
  let diff = ea.length ^ eb.length;
  for (let i = 0; i < len; i++) diff |= (ea[i] ?? 0) ^ (eb[i] ?? 0);
  return diff === 0;
};

/**
 * `CAKTO_WEBHOOK_SECRET` aceita MAIS DE UM valor separado por vírgula,
 * ponto-e-vírgula ou quebra de linha. Motivo prático: a Cakto envia o
 * segredo cadastrado no painel dela, e durante uma rotação (ou entre o
 * ambiente de teste e o de produção) os dois valores precisam ser aceitos
 * ao mesmo tempo — sem isso, toda entrega cai em 401 no meio da troca.
 */
export const parseExpectedSecrets = (expected: string | null | undefined): string[] =>
  String(expected ?? "")
    .split(/[\s,;]+/)
    .map((v) => normalizeSecret(v))
    .filter((v): v is string => !!v);

export const hasValidSecret = (
  providedValues: Array<string | null | undefined>,
  expected: string | null | undefined,
): boolean => {
  const expectedList = parseExpectedSecrets(expected);
  if (expectedList.length === 0) return false;
  // reduce (e não some) de propósito: não interrompe no primeiro acerto,
  // mantendo o custo da verificação independente de qual campo bateu.
  return providedValues.reduce<boolean>((ok, value) => {
    const normalized = normalizeSecret(value);
    if (normalized === null) return ok;
    const match = expectedList.reduce<boolean>(
      (acc, exp) => timingSafeEqual(normalized, exp) || acc, false,
    );
    return match || ok;
  }, false);
};

/**
 * Coleta todos os lugares onde a Cakto pode enviar o segredo.
 *
 * Segurança (auditoria): a query string (`?token=`/`?secret=`) foi REMOVIDA
 * das origens aceitas. URLs completas são gravadas em logs de CDN, proxies e
 * históricos de requisição — um segredo ali vaza sem que ninguém perceba.
 * A Cakto envia o segredo por header ou no corpo, que continuam suportados.
 */
export const collectProvidedSecrets = (
  headers: Headers,
  _url: string,
  payload: any,
): Array<string | null> => {
  const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
  return [
    headers.get("x-cakto-token"),
    headers.get("x-cakto-secret"),
    headers.get("x-webhook-secret"),
    headers.get("x-webhook-token"),
    headers.get("x-signature"),
    headers.get("x-hub-signature"),
    headers.get("authorization"),
    str(payload?.secret),
    str(payload?.token),
    str(payload?.webhook_secret),
    str(payload?.data?.secret),
    str(payload?.data?.token),
    str(payload?.data?.webhook_secret),
    str(payload?.payload?.secret),
    str(payload?.payload?.token),
    str(payload?.event_data?.secret),
    str(payload?.event_data?.token),
  ];
};


export const extractEventType = (payload: any): string =>
  String(dig(payload, ["event", "type", "data.event", "payload.event", "event_data.event", "status"]) ?? "").toLowerCase();

export const extractStatus = (payload: any): string | undefined =>
  (dig(payload, ["data.status", "status", "data.transaction.status", "payment_status"]) as
    | string
    | undefined)?.toLowerCase();

export const extractEmail = (payload: any): string | undefined =>
  (dig(payload, [
    "data.customer.email", "customer.email", "data.buyer.email",
    "buyer.email", "data.email", "email", "payload.data.customer.email", "event_data.customer.email",
  ]) as string | undefined)?.toLowerCase();

export const extractCaktoId = (payload: any): string | undefined =>
  dig(payload, ["data.id", "id", "data.transaction.id", "transaction_id"]) as string | undefined;

/** Preço do pedido sem juros de parcelamento, como a Cakto enviou. */
export const extractBasePrice = (payload: any): number | null => {
  const v = Number(dig(payload, [
    "data.baseAmount", "baseAmount", "data.offer.price", "offer.price", "data.amount", "amount",
  ]));
  return Number.isFinite(v) && v > 0 ? v : null;
};

/** O valor pago é o do plano? Aceita reais (34.9) ou centavos (3490). */
export const priceMatchesPlan = (plan: Plan, price: number): boolean =>
  Math.round(price * 100) === ALL_PRICE_CENTS[plan] || Math.round(price) === ALL_PRICE_CENTS[plan];

/**
 * Plano de um pagamento, pelo link ou oferta do checkout. O produto só serve de
 * reserva: um mesmo produto da Cakto pode ter ofertas de planos diferentes.
 * Quando o pedido traz uma oferta que não está em _shared/plans.ts (ex.: criada
 * na Cakto com o link ainda não colado), o produto só vale se o valor pago for
 * o do plano; do contrário ninguém é creditado e a equipe é avisada.
 */
export const resolvePlan = (payload: any, urls: Record<string, string> = ALL_CHECKOUT_URLS): Plan | undefined => {
  const { bySlug, byOffer, byProduct } = checkoutMaps(urls);
  const checkoutUrl = dig(payload, [
    "data.checkoutUrl", "checkoutUrl", "data.checkout_url", "checkout_url",
  ]);
  const slugs = [
    dig(payload, [
      "data.product.short_id", "data.product.slug", "data.checkout.slug",
      "checkout.slug", "product.slug", "data.product.checkout_id",
    ]),
    typeof checkoutUrl === "string" ? checkoutUrl.match(/pay\.cakto\.com\.br\/([^/?#]+)/i)?.[1] : undefined,
  ].filter((v): v is string => typeof v === "string");
  const offers = [
    dig(payload, ["data.offer.id", "offer.id"]),
    dig(payload, ["data.subscription.offer", "subscription.offer"]),
  ].filter((v): v is string => typeof v === "string");

  const direct = slugs.map((s) => bySlug[s] ?? byOffer[s.split("_")[0]]).find(Boolean)
    ?? offers.map((o) => byOffer[o] ?? byProduct[o]).find(Boolean);
  if (direct) return direct;

  const byId = byProduct[String(dig(payload, ["data.product.id", "product.id", "data.refId", "refId"]) ?? "")];
  if (!byId) return undefined;
  const price = extractBasePrice(payload);
  const unknownOffer = slugs.length > 0 || offers.length > 0;
  return !unknownOffer || (price !== null && priceMatchesPlan(byId, price)) ? byId : undefined;
};

/**
 * Eventos que NUNCA são pagamento, mesmo que o pedido anexado venha com
 * `status: "paid"` (a Cakto manda o objeto do pedido inteiro em `data`):
 * recusas, abandono de checkout e boleto/pix/picpay gerados ou expirados.
 */
const NEVER_PAID_HINTS = ["refused", "recusad", "abandon", "_gerado", "generated", "waiting", "pending", "expir"];

const PAID_HINTS = [
  "purchase_approved", "subscription_created", "subscription_renewed",
  "approved", "paid", "completed", "success", "active", "renewed",
];
const CANCEL_HINTS = ["subscription_canceled", "subscription_cancelled", "canceled", "cancelled"];
const REFUND_HINTS = ["refunded", "refund", "chargeback", "chargedback"];

/**
 * Mapa explícito dos eventos oficiais da Cakto. Tem precedência sobre as
 * heurísticas: o pedido vem SEMPRE com `status: "paid"` no payload de teste
 * da Cakto, e sem este mapa eventos como `subscription_late`,
 * `subscription_paused` ou `webhook_test` eram tratados como pagamento
 * (recreditando a cota), e `refund_requested` estornava antes do reembolso.
 */
export const CAKTO_EVENT_ACTIONS: Record<string, EventAction> = {
  webhook_test: "ignored",
  purchase_approved: "paid",
  purchase_refused: "ignored",
  pix_gerado: "ignored",
  boleto_gerado: "ignored",
  picpay_gerado: "ignored",
  openfinance_nubank_gerado: "ignored",
  pix_expirado: "ignored",             // o pedido vem com status "canceled": não é cancelar a assinatura
  boleto_expirado: "ignored",
  picpay_expirado: "ignored",
  subscription_renewal_pending: "ignored", // renovação por Pix/boleto aguardando pagamento
  checkout_abandonment: "ignored",
  refund_requested: "ignored",    // só pedido; o estorno vem no evento `refund`
  refund: "refund",
  chargeback: "refund",
  subscription_created: "paid",
  subscription_renewed: "paid",
  subscription_late_recovered: "paid", // cobrança atrasada paga = renovação
  subscription_canceled: "canceled",
  subscription_renewal_refused: "ignored", // Cakto ainda tenta de novo; acesso segue até o fim do período
  subscription_late: "ignored",
  subscription_paused: "paused",
  subscription_resumed: "resumed",
};

/**
 * Reembolso/chargeback tem precedência sobre cancelamento, e cancelamento sobre
 * pagamento. O cancelamento olha só o nome do evento: `status: "canceled"` é do
 * pedido (ex.: Pix que expirou), não da assinatura.
 */
export const classifyEvent = (eventType: string, status?: string): EventAction => {
  const known = CAKTO_EVENT_ACTIONS[(eventType ?? "").toLowerCase().trim()];
  if (known) return known;
  const haystack = `${eventType ?? ""} ${status ?? ""}`.toLowerCase();
  if (REFUND_HINTS.some((h) => haystack.includes(h))) return "refund";
  const name = (eventType ?? "").toLowerCase();
  if (CANCEL_HINTS.some((h) => name.includes(h))) return "canceled";
  if (NEVER_PAID_HINTS.some((h) => name.includes(h))) return "ignored";
  if (CANCEL_HINTS.some((h) => (status ?? "").toLowerCase().includes(h))) return "ignored";
  if (PAID_HINTS.some((h) => haystack.includes(h))) return "paid";
  return "ignored";
};

/**
 * Escapa os curingas do LIKE/ILIKE (`%`, `_` e a própria barra). Sem isso,
 * `joao_silva@x.com` também casava com `joaoXsilva@x.com` e o pagamento
 * podia ser creditado na conta errada.
 */
export const escapeLike = (value: string): string => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Id da assinatura no payload da Cakto. */
export const extractSubscriptionId = (payload: any): string | undefined =>
  dig(payload, ["data.subscription.id", "subscription.id"]) as string | undefined;

/**
 * Chave única do pagamento: o id do pedido ou, se o evento vier sem ele, o hash
 * do corpo recebido. Uma reentrega idêntica cai sempre na mesma chave.
 */
export const orderKeyFor = async (caktoId: string | number | undefined, rawBody: string): Promise<string> => {
  if (caktoId !== undefined && String(caktoId).trim()) return String(caktoId).trim();
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(rawBody));
  return "hash:" + [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

/**
 * Evento já registrado que precisa ser processado de novo quando a Cakto (ou a
 * equipe) o reenvia: falhou no meio, ou não havia conta ou plano reconhecido.
 * Repetir é seguro: as funções do banco creditam cada pedido uma vez só.
 */
export const shouldReprocess = (row: { processed: boolean | null; error_message: string | null } | null): boolean =>
  !!row && (!row.processed || ["user not found by email", "plan not resolved"].includes(row.error_message ?? ""));

/** O que o banco fez com um pagamento de assinatura (apply_subscription_payment). */
export type PaymentOutcome = "activated" | "renewed" | "upgraded" | "changed" | "scheduled" | "credited" | "duplicate";

/** Assinatura a que o evento se refere, segundo o banco (subscription_role). */
export type SubscriptionRole = "current" | "scheduled" | "none";

/** E-mail de cada resultado; null = nada a avisar (repetição do mesmo pagamento). */
export const paidTemplateFor = (outcome: PaymentOutcome, hadAlert: boolean): string | null => {
  switch (outcome) {
    case "credited": return "purchase_single";
    case "renewed": return hadAlert ? "subscription_reactivated" : "renewal_success";
    case "upgraded": return "subscription_upgraded";
    case "scheduled": return "plan_change_scheduled";
    case "activated":
    case "changed": return "subscription_created";
    default: return null;
  }
};

// ───────────── Dados para os avisos por e-mail ─────────────

/** Formas de pagamento que renovam sozinhas ("pix_automatico" definido pelo dono). */
export const AUTO_RENEW_METHODS = ["credit_card", "pix_automatico", "pix_auto", "automatic_pix"];

export interface BillingSnapshot {
  payment_method: string | null;
  auto_renew: boolean;
  card_brand: string | null;
  card_last4: string | null;
  next_payment_date: string | null;
}

const isoOrNull = (v: unknown): string | null => {
  if (typeof v !== "string" || !v) return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : new Date(t).toISOString();
};

/**
 * Forma de pagamento e próxima cobrança da ASSINATURA, a partir do payload.
 * Retorna null quando o evento não traz assinatura (ex.: compra avulsa), para
 * não sobrescrever a forma de pagamento do plano.
 */
export const billingSnapshotFrom = (payload: any): BillingSnapshot | null => {
  const sub = dig(payload, ["data.subscription", "subscription"]);
  if (!sub || typeof sub !== "object") return null;
  const method = String(sub.paymentMethod ?? dig(payload, ["data.paymentMethod", "paymentMethod"]) ?? "").toLowerCase() || null;
  const card = dig(payload, ["data.card", "card"]);
  const last4 = typeof card?.lastDigits === "string" && /^\d{4}$/.test(card.lastDigits) ? card.lastDigits : null;
  return {
    payment_method: method,
    auto_renew: !!method && AUTO_RENEW_METHODS.includes(method),
    card_brand: method === "credit_card" && typeof card?.brand === "string" ? card.brand.toLowerCase() : null,
    card_last4: method === "credit_card" ? last4 : null,
    next_payment_date: isoOrNull(sub.next_payment_date),
  };
};

export interface PendingChargeData {
  kind: "pix" | "boleto";
  pay_url: string | null;
  pix_code: string | null;
  expires_at: string | null;
  amount: number | null;
}

/** Pix ou boleto gerado e ainda não pago (eventos pix_gerado / boleto_gerado). */
export const pendingChargeFrom = (eventType: string, payload: any): PendingChargeData | null => {
  const ev = (eventType ?? "").toLowerCase();
  const checkoutUrl = dig(payload, ["data.checkoutUrl", "checkoutUrl"]);
  const amount = Number(dig(payload, ["data.amount", "amount"]));
  if (ev === "pix_gerado") {
    const pix = dig(payload, ["data.pix", "pix"]) ?? {};
    return {
      kind: "pix",
      pay_url: typeof checkoutUrl === "string" ? checkoutUrl : null,
      pix_code: typeof pix.qrCode === "string" ? pix.qrCode : null,
      expires_at: isoOrNull(pix.expirationDate),
      amount: Number.isFinite(amount) ? amount : null,
    };
  }
  if (ev === "boleto_gerado") {
    const boleto = dig(payload, ["data.boleto", "boleto"]) ?? {};
    const exp = typeof boleto.expirationDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(boleto.expirationDate)
      ? `${boleto.expirationDate}T23:59:00-03:00` : boleto.expirationDate;
    return {
      kind: "boleto",
      pay_url: typeof boleto.boletoUrl === "string" ? boleto.boletoUrl : (typeof checkoutUrl === "string" ? checkoutUrl : null),
      pix_code: null,
      expires_at: isoOrNull(exp),
      amount: Number.isFinite(amount) ? amount : null,
    };
  }
  return null;
};

/** Alerta de cobrança que o evento liga ou desliga (só para mensagens; não muda o acesso). */
export const billingAlertFor = (eventType: string, action: EventAction): "renewal_refused" | "late" | null | undefined => {
  const ev = (eventType ?? "").toLowerCase();
  if (ev === "subscription_renewal_refused") return "renewal_refused";
  if (ev === "subscription_late") return "late";
  if (action === "paid" || action === "resumed") return null;
  return undefined; // não mexe
};

/**
 * Escritas da cobrança: um erro (ou o perfil não encontrado) LANÇA, para cair
 * no catch do processamento, que grava error_message e alerta a equipe. Antes
 * o erro só ia para o log e o evento era marcado como processado: o cliente
 * pagava, ficava sem créditos e ninguém sabia.
 */
export const must = <T>(r: { data: T; error: { message: string } | null }, label: string): T => {
  if (r.error) throw new Error(`${label}: ${r.error.message}`);
  return r.data;
};
export const mustReturn = <T>(r: { data: T; error: { message: string } | null }, label: string): NonNullable<T> => {
  const data = must(r, label);
  if (data === null || data === undefined) throw new Error(`${label}: resposta vazia`);
  return data as NonNullable<T>;
};
