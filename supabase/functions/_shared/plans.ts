// FONTE ÚNICA dos planos do SlideAI: preços, créditos, links de checkout,
// nomes e textos comerciais. Todo o resto deriva daqui:
//
// • app e landing            src/lib/cakto.ts (reexporta este arquivo)
// • webhook de pagamento     supabase/functions/cakto-webhook/lib.ts
// • e-mails, suporte, geração  supabase/functions/*
// • banco (cota mensal)      função SQL plan_monthly_credits; o teste
//                            src/test/plansParity.test.ts compara os dois.
//
// Módulo puro (sem Deno, sem React), para rodar igual no app e no servidor.
//
// Para mudar um preço: altere aqui E a oferta correspondente na Cakto (é ela
// que cobra). Para mudar uma cota: altere aqui E crie uma migração com a nova
// plan_monthly_credits. Passo a passo: docs/creditos-e-pagamentos.md.

export type PaidPlan =
  | "single"
  | "edu_mensal" | "edu_trimestral" | "edu_anual"
  | "mensal" | "trimestral" | "anual";

/** Assinaturas à venda no site. */
export type SubscriptionPlan = Exclude<PaidPlan, "single">;
/**
 * Enterprise pago por link: as ofertas do antigo MAX na Cakto. Não aparecem em
 * nenhuma tela; a equipe envia o link à instituição depois da negociação.
 */
export type EnterpriseCheckoutPlan = "max_mensal" | "max_trimestral" | "max_anual";
/** Tudo o que pode chegar pago pelo webhook. */
export type CheckoutPlan = PaidPlan | EnterpriseCheckoutPlan;
export type BillingCycle = "mensal" | "trimestral" | "anual";
/** Famílias com assinatura de autoatendimento. */
export type SubscriptionFamily = "edu" | "pro";
export type PlanFamily = "free" | "single" | SubscriptionFamily | "enterprise";

// ───────────────────────── Links de checkout ─────────────────────────
//
// ÚNICO lugar onde os links da Cakto são colados. Um plano com link vazio
// aparece no site com o botão "Em breve" e nunca abre cobrança; ao colar o
// link, o botão, os e-mails e o reconhecimento do pagamento no webhook passam
// a funcionar juntos (o webhook identifica o plano por este mesmo link).
export const CHECKOUT_URLS: Record<PaidPlan, string> = {
  single:         "https://pay.cakto.com.br/qw6rzxx_856330",
  edu_mensal:     "https://pay.cakto.com.br/ws2s6v5?sck=pagina-de-vendas",
  edu_trimestral: "https://pay.cakto.com.br/gyxqkhy?sck=pagina-de-vendas",
  edu_anual:      "https://pay.cakto.com.br/eikbsjz?sck=pagina-de-vendas",
  mensal:         "https://pay.cakto.com.br/yw7ej87_856334",
  trimestral:     "https://pay.cakto.com.br/dvbmjwr",
  anual:          "https://pay.cakto.com.br/m6z7n3k_856339",
};

/**
 * Checkouts ocultos do Enterprise (produtos "MAX" na Cakto). Servem só para o
 * webhook reconhecer o pagamento: nenhuma tela ou e-mail leva a eles. Quem
 * envia o link é a equipe, e o plano também pode ser ativado sem ele, pelo
 * contrato (enterprise_contracts).
 */
export const ENTERPRISE_CHECKOUT_URLS: Record<EnterpriseCheckoutPlan, string> = {
  max_mensal:     "https://pay.cakto.com.br/8hk6vba_996784",
  max_trimestral: "https://pay.cakto.com.br/aubz6ai",
  max_anual:      "https://pay.cakto.com.br/57bwznr_996791",
};

/** O link é de um checkout oculto? (com ou sem o id do produto e parâmetros) */
export const isEnterpriseCheckoutUrl = (url: string): boolean => {
  const offer = (u: string) => u.match(/pay\.cakto\.com\.br\/([^/?#_]+)/i)?.[1];
  const id = offer(url);
  return !!id && Object.values(ENTERPRISE_CHECKOUT_URLS).some((u) => offer(u) === id);
};

/** Link de checkout do plano, ou null enquanto a oferta não existir. */
export const checkoutUrlFor = (plan: PaidPlan): string | null => CHECKOUT_URLS[plan]?.trim() || null;

// ─────────────────────────── Preço e crédito ───────────────────────────

/** Preço de cada plano em centavos; os textos são derivados. */
export const PLAN_PRICE_CENTS: Record<PaidPlan, number> = {
  single:         1490,
  edu_mensal:     1990,
  edu_trimestral: 4990,
  edu_anual:      15790,
  mensal:         3490,
  trimestral:     8890,
  anual:          27690,
};

/**
 * Preço de tabela dos checkouts ocultos. Só identifica uma oferta desconhecida
 * nos produtos deles: o valor de cada instituição pode ser negociado.
 */
export const ENTERPRISE_CHECKOUT_PRICE_CENTS: Record<EnterpriseCheckoutPlan, number> = {
  max_mensal:     14700,
  max_trimestral: 37500,
  max_anual:      116400,
};

/** Cota mensal por família. Não acumula: é redefinida a cada ciclo mensal. */
export const FAMILY_MONTHLY_CREDITS: Record<SubscriptionFamily, number> = { edu: 1000, pro: 2000 };

/** Cota mensal do Enterprise pago por link. No contrato, a cota é a negociada. */
export const ENTERPRISE_CHECKOUT_MONTHLY_CREDITS = 8500;

/** Créditos permanentes de uma compra avulsa. */
export const SINGLE_PURCHASE_CREDITS = 500;

export const SUBSCRIPTION_PLANS: readonly SubscriptionPlan[] = [
  "edu_mensal", "edu_trimestral", "edu_anual", "mensal", "trimestral", "anual",
];

export const ENTERPRISE_CHECKOUT_PLANS: readonly EnterpriseCheckoutPlan[] = ["max_mensal", "max_trimestral", "max_anual"];

/** Contrato corporativo: preço e cota definidos caso a caso (enterprise_contracts). */
export const ENTERPRISE_PLAN = "enterprise";
/** Atendimento corporativo dentro do suporte ("Fale conosco"). */
export const ENTERPRISE_CONTACT_PATH = "/suporte/corporativo";

/** Cota mensal por plano. O contrato ("enterprise") não entra: a cota é a dele. */
export const PLAN_MONTHLY_CREDITS: Record<string, number> = Object.fromEntries([
  ...SUBSCRIPTION_PLANS.map((p) => [p, FAMILY_MONTHLY_CREDITS[p.startsWith("edu_") ? "edu" : "pro"]]),
  ...ENTERPRISE_CHECKOUT_PLANS.map((p) => [p, ENTERPRISE_CHECKOUT_MONTHLY_CREDITS]),
]);

/** Meses cobertos por um pagamento de cada ciclo. */
export const CYCLE_MONTHS: Record<BillingCycle, number> = { mensal: 1, trimestral: 3, anual: 12 };
export const BILLING_CYCLES: readonly BillingCycle[] = ["mensal", "trimestral", "anual"];

// ─────────────────────────── Identificação ───────────────────────────

export const familyOf = (plan?: string | null): PlanFamily => {
  if (plan === "single") return "single";
  if (plan === ENTERPRISE_PLAN || (ENTERPRISE_CHECKOUT_PLANS as readonly string[]).includes(plan ?? "")) return "enterprise";
  if (plan === "edu_mensal" || plan === "edu_trimestral" || plan === "edu_anual") return "edu";
  if (plan === "mensal" || plan === "trimestral" || plan === "anual") return "pro";
  return "free";
};

export const isEduPlan = (p?: string | null): boolean => familyOf(p) === "edu";
export const isProPlan = (p?: string | null): boolean => familyOf(p) === "pro";
/** Enterprise por contrato ou por link de pagamento. */
export const isEnterprisePlan = (p?: string | null): boolean => familyOf(p) === "enterprise";
/** Só o contrato criado pela equipe: cota própria e sem cobrança automática. */
export const isContractPlan = (p?: string | null): boolean => p === ENTERPRISE_PLAN;
/** Assinatura cobrada pela Cakto: EDU, PRO ou Enterprise pago por link. */
export const isCheckoutSubscription = (p?: string | null): boolean => isSubscriptionPlan(p) && !isContractPlan(p);
/** Plano com cota mensal: EDU, PRO ou Enterprise. */
export const isSubscriptionPlan = (p?: string | null): boolean => isEduPlan(p) || isProPlan(p) || isEnterprisePlan(p);

/** Ordem de tamanho do plano (igual a plan_rank no banco): diferencia upgrade de downgrade. */
export const planRank = (p?: string | null): number =>
  ({ free: 0, single: 0, edu: 1, pro: 2, enterprise: 3 })[familyOf(p)];

export const cycleOf = (p?: string | null): BillingCycle =>
  p?.endsWith("anual") ? "anual" : p?.endsWith("trimestral") ? "trimestral" : "mensal";

/** Id do plano de uma família no ciclo escolhido. */
export const planFor = (family: SubscriptionFamily, cycle: BillingCycle): SubscriptionPlan =>
  (family === "edu" ? `edu_${cycle}` : cycle) as SubscriptionPlan;

// ─────────────────────────── Textos comerciais ───────────────────────────

export const FAMILY_NAMES: Record<PlanFamily, string> = {
  free: "Gratuito",
  single: "Créditos avulsos",
  edu: "EDU",
  pro: "PRO",
  enterprise: "Enterprise",
};

const CYCLE_NAMES: Record<BillingCycle, string> = { mensal: "Mensal", trimestral: "Trimestral", anual: "Anual" };

export const PLAN_LABELS: Record<string, string> = {
  free: FAMILY_NAMES.free,
  single: FAMILY_NAMES.single,
  ...Object.fromEntries([...SUBSCRIPTION_PLANS, ...ENTERPRISE_CHECKOUT_PLANS].map((p) => [p, `${FAMILY_NAMES[familyOf(p)]} ${CYCLE_NAMES[cycleOf(p)]}`])),
  enterprise: FAMILY_NAMES.enterprise,
  dev: "Desenvolvedor",
};

/** Para quem é cada plano, em uma frase (cartões, modal e atendimento). */
export const FAMILY_AUDIENCE: Record<"edu" | "pro" | "enterprise", string> = {
  edu: "Para criar trabalhos, seminários e aulas no ritmo do semestre.",
  pro: "Para uso frequente, como professores que preparam aulas toda semana.",
  enterprise: "Para escolas, instituições e equipes, com condições sob medida.",
};

/** Selo que destaca cada plano nos cartões e no modal. */
export const FAMILY_BADGES: Record<SubscriptionFamily, string> = {
  edu: "Ideal para estudantes e professores",
  pro: "Recomendado",
};

/**
 * O que cada cartão destaca. A plataforma é a mesma em todos os planos: o que
 * muda é o volume, então nada aqui sugere que um recurso falta no EDU.
 */
export const FAMILY_FEATURES: Record<"edu" | "pro" | "enterprise", readonly string[]> = {
  edu: [
    "Editor completo e assistente de IA",
    "Exportação em PPTX e PDF",
    "Gráficos e imagens nos slides",
    "Apresentações escolares e acadêmicas",
  ],
  pro: [
    "Todos os recursos da plataforma",
    "O dobro de créditos do EDU",
    "Fôlego para produzir aulas toda semana",
    "Exportação em PPTX e PDF",
  ],
  enterprise: [
    "Todos os recursos da plataforma",
    "Volume de créditos personalizado",
    "Condições comerciais sob medida",
    "Atendimento corporativo dedicado",
  ],
};

/** "1.164,00" a partir de 116400 centavos. */
export const formatBRL = (cents: number): string =>
  (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const PRICE_SUFFIX: Record<BillingCycle, string> = { mensal: "/mês", trimestral: "/trimestre", anual: "/ano" };

/** "R$ 34,90/mês" */
export const PLAN_PRICES = Object.fromEntries(
  (Object.keys(PLAN_PRICE_CENTS) as PaidPlan[]).map((p) => [
    p, `R$ ${formatBRL(PLAN_PRICE_CENTS[p])}${p === "single" ? "" : PRICE_SUFFIX[cycleOf(p)]}`,
  ]),
) as Record<PaidPlan, string>;

/** Preço do Enterprise, sempre por texto: não há valor de tabela. */
export const ENTERPRISE_PRICE_LABEL = "Sob consulta";

const monthlyPriceOf = (plan: SubscriptionPlan): number =>
  PLAN_PRICE_CENTS[planFor(isEduPlan(plan) ? "edu" : "pro", "mensal")];

/** Desconto do trimestral/anual sobre o mensal do mesmo plano, em % inteiro. */
export const cycleDiscountPct = (plan: SubscriptionPlan): number =>
  Math.round((1 - PLAN_PRICE_CENTS[plan] / (monthlyPriceOf(plan) * CYCLE_MONTHS[cycleOf(plan)])) * 100);

/** Desconto de um período para todos os planos: "34%", ou "até 16%" quando EDU e PRO diferem. */
export const cycleDiscountLabel = (cycle: BillingCycle): string => {
  const all = (["edu", "pro"] as const).map((f) => cycleDiscountPct(planFor(f, cycle)));
  const max = Math.max(...all);
  return all.every((pct) => pct === max) ? `${max}%` : `até ${max}%`;
};

/** Maior desconto da tabela, para as chamadas ("Até 34% de desconto"). */
export const MAX_DISCOUNT_PCT = Math.max(...SUBSCRIPTION_PLANS.map(cycleDiscountPct));

/** Quanto o ciclo economiza em relação a pagar o mensal pelo mesmo tempo ("15,80"). */
export const cycleSavings = (plan: SubscriptionPlan): string =>
  formatBRL(monthlyPriceOf(plan) * CYCLE_MONTHS[cycleOf(plan)] - PLAN_PRICE_CENTS[plan]);

/** Preço por mês de um ciclo ("29,63"). */
export const monthlyEquivalent = (plan: SubscriptionPlan): string =>
  formatBRL(Math.round(PLAN_PRICE_CENTS[plan] / CYCLE_MONTHS[cycleOf(plan)]));

// ── Custo de uma geração (cobrado em generate-presentation) ──
export const MIN_SLIDES = 5;
export const MAX_SLIDES = 20;
export const CREDITS_PER_SLIDE = 10;
export const DEPTH_CREDITS: Record<string, number> = { short: 0, balanced: 20, long: 30 };
export const SPEECHES_CREDITS = 50;

export function computeCreditsCost(input: {
  slidesCount: number;
  textDepth?: string | null;
  includeSpeeches?: boolean;
}): number {
  const slides = Math.max(MIN_SLIDES, Math.min(MAX_SLIDES, Math.round(input.slidesCount || 8)));
  return slides * CREDITS_PER_SLIDE
    + (DEPTH_CREDITS[input.textDepth ?? "balanced"] ?? DEPTH_CREDITS.balanced)
    + (input.includeSpeeches ? SPEECHES_CREDITS : 0);
}

/** Uma apresentação de 10 slides, profundidade equilibrada, sem falas (120). */
export const TYPICAL_DECK_CREDITS = computeCreditsCost({ slidesCount: 10, textDepth: "balanced" });

/** A mesma apresentação com falas (170), nos exemplos de custo. */
export const SPEECH_DECK_CREDITS = computeCreditsCost({ slidesCount: 10, textDepth: "balanced", includeSpeeches: true });

/** A apresentação mais barata que dá para gerar (50 créditos). */
export const MIN_DECK_CREDITS = computeCreditsCost({ slidesCount: MIN_SLIDES, textDepth: "short" });
/** Do que é feita a apresentação mínima: acompanha todo "até N apresentações". */
export const MIN_DECK_LABEL = `${MIN_SLIDES} slides com texto curto`;
/**
 * Máximo de apresentações que os créditos rendem, sempre divulgado com "até":
 * avulso 10, EDU 20 por mês, PRO 40 por mês. Arredonda para baixo, porque é uma
 * promessa: o cliente precisa conseguir gerar esse número.
 */
export const maxDecks = (credits: number): number => Math.floor(Math.max(0, credits) / MIN_DECK_CREDITS);

/**
 * A cota mensal renova 1 mês depois do início do ciclo (credits_cycle_anchor).
 * Igual a monthly_cycle_due no banco:
 *
 * • só renova sozinha DENTRO do período pago. Na data em que a assinatura
 *   termina quem recarrega é o pagamento da renovação; antes, a cota também
 *   recarregava sozinha na madrugada desse dia e o cliente recebia duas;
 * • a folga de 5 dias cobre o corte do fim do mês (31/01 + 1 mês = 28/02),
 *   que faria um trimestre render uma cota a mais.
 *
 * `anchor` é uma data "AAAA-MM-DD" (UTC).
 */
export const CYCLE_END_MARGIN_DAYS = 5;
export const isMonthlyCycleDue = (
  anchor: string | null | undefined,
  now: Date = new Date(),
  periodEnd: string | null = null,
): boolean => {
  if (!anchor) return true;
  const [y, m, d] = anchor.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return true;
  const lastDayNext = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // último dia do mês seguinte
  const due = Date.UTC(y, m, Math.min(d, lastDayNext));
  if (now.getTime() < due) return false;
  const end = periodEnd ? new Date(periodEnd).getTime() : NaN;
  return Number.isNaN(end) || due + CYCLE_END_MARGIN_DAYS * 86_400_000 <= end;
};
