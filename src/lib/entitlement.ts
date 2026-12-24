// Regra de acesso à geração — espelho, em TypeScript, de
// `public.can_user_generate` (migração 0021_plans_edu_pro_enterprise).
//
// As duas precisam decidir igual: o banco é quem autoriza e cobra; esta
// versão só alimenta a interface (saldo, avisos, botão de gerar). Os testes
// em src/test/entitlement.test.ts fixam os cenários.
//
// Regras que refletem os Termos de Uso:
// • Cancelar a assinatura NÃO corta o acesso na hora: o período já pago vale
//   até `subscription_renews_at` (Termos, "Cancelamento").
// • O bônus (créditos de compras avulsas e promoções) é permanente: continua
//   utilizável depois que a assinatura termina (Termos, "Créditos").
// • Uma troca de plano agendada (downgrade já pago) vale a partir da data de
//   início, mesmo antes de o banco gravar a troca.
// • A cota do Enterprise é a do contrato (`credits_monthly_quota`).
import { PLAN_MONTHLY_CREDITS, CYCLE_END_MARGIN_DAYS, isEnterprisePlan, isMonthlyCycleDue, isSubscriptionPlan } from "@/lib/cakto";

export type EntitlementReason =
  | "dev"
  | "single"
  | "subscription"
  | "bonus_only"
  | "no_plan"
  | "insufficient_credits"
  | "subscription_canceled"
  | "subscription_expired"
  | "system_error"
  | "loading";

/** Plano já pago que começa quando o período atual terminar (profiles.scheduled_plan). */
export interface ScheduledPlan {
  plan: string;
  starts_at: string;
  renews_at: string;
  status?: string | null;
}

export interface BillingProfile {
  plan?: string | null;
  /** Cota do contrato Enterprise; vazio nos demais planos. */
  credits_monthly_quota?: number | null;
  /** jsonb do banco: lido com parseScheduledPlan. */
  scheduled_plan?: unknown;
  credits_bonus?: number | null;
  credits_monthly?: number | null;
  credits_cycle_anchor?: string | null;
  subscription_status?: string | null;
  subscription_renews_at?: string | null;
}

export interface EntitlementDecision {
  /** Plano que vale agora (já com a troca agendada, se ela venceu). */
  plan: string;
  allowed: boolean;
  reason: EntitlementReason;
  /** Bônus permanente (compras avulsas e promoções). */
  credits_bonus: number;
  /** Cota mensal utilizável agora (0 quando a assinatura não está vigente). */
  credits_monthly: number;
  credits_available: number;
  /** Cota mensal do plano vigente (0 para avulso, sem plano ou assinatura encerrada). */
  monthly_allowance: number;
  /** Assinatura dentro do período pago (ativa ou cancelada até o fim). */
  subscription_current: boolean;
  /** Assinatura cancelada que continua valendo até esta data (ISO). */
  access_until: string | null;
}

const toTime = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isNaN(t) ? null : t;
};

/**
 * Assinatura que ainda dá direito à cota do plano — igual a
 * `public.subscription_is_current` no banco.
 *
 * Ativa (ou sem status, legado): vale enquanto a renovação não passou.
 * Cancelada: vale até o fim do período pago, e só se esse fim é conhecido.
 * Qualquer outro status (inadimplente etc.): não vale.
 */
export const isSubscriptionCurrent = (profile: BillingProfile | null | undefined, now: Date = new Date()): boolean => {
  if (!profile || !isSubscriptionPlan(profile.plan)) return false;
  const status = profile.subscription_status ?? null;
  const renews = toTime(profile.subscription_renews_at);
  const periodOpen = renews === null || renews > now.getTime();
  if (status === null || status === "active" || status === "trialing") return periodOpen;
  if (status === "canceled") return renews !== null && renews > now.getTime();
  return false;
};

export const parseScheduledPlan = (value: unknown): ScheduledPlan | null => {
  const s = value as Partial<ScheduledPlan> | null | undefined;
  return s && typeof s === "object" && typeof s.plan === "string"
    && toTime(s.starts_at) !== null && toTime(s.renews_at) !== null ? s as ScheduledPlan : null;
};

/** Perfil com a troca agendada aplicada, se já venceu — igual a `with_due_plan_change`. */
export const withDuePlanChange = <T extends BillingProfile>(profile: T, now: Date = new Date()): T => {
  const s = parseScheduledPlan(profile.scheduled_plan);
  if (!s || toTime(s.starts_at)! > now.getTime()) return profile;
  return {
    ...profile,
    plan: s.plan,
    subscription_status: s.status ?? "active",
    subscription_renews_at: s.renews_at,
    credits_monthly_quota: null,
    credits_monthly: PLAN_MONTHLY_CREDITS[s.plan] ?? 0,
    credits_cycle_anchor: new Date(s.starts_at).toISOString().slice(0, 10),
    scheduled_plan: null,
  };
};

interface DecideOptions {
  /** Custo da operação em créditos. A interface usa 1 ("ter algum saldo"). */
  cost?: number;
  now?: Date;
  isDeveloper?: boolean;
}

export const decideEntitlement = (
  stored: BillingProfile | null | undefined,
  { cost = 0, now = new Date(), isDeveloper = false }: DecideOptions = {},
): EntitlementDecision => {
  const profile = stored ? withDuePlanChange(stored, now) : stored;
  const plan = profile?.plan ?? "free";
  const bonus = Math.max(0, profile?.credits_bonus ?? 0);
  const storedMonthly = Math.max(0, profile?.credits_monthly ?? 0);
  const allowance = isEnterprisePlan(plan)
    ? Math.max(0, profile?.credits_monthly_quota ?? 0)
    : PLAN_MONTHLY_CREDITS[plan] ?? 0;
  const isSub = isSubscriptionPlan(plan);
  const current = isSubscriptionCurrent(profile, now);
  const need = Math.max(0, cost);

  const base = (over: Partial<EntitlementDecision>): EntitlementDecision => ({
    plan,
    allowed: false,
    reason: "no_plan",
    credits_bonus: bonus,
    credits_monthly: 0,
    credits_available: bonus,
    // Sem assinatura vigente não há cota mensal (mesmo que o plano ainda
    // conste no perfil até o próximo pagamento).
    monthly_allowance: 0,
    subscription_current: false,
    access_until: null,
    ...over,
  });

  if (isSub && current) {
    // Renovação preguiçosa: o banco só grava a nova cota no próximo débito.
    const monthly = allowance > 0 && isMonthlyCycleDue(profile?.credits_cycle_anchor, now, profile?.subscription_renews_at ?? null) ? allowance : storedMonthly;
    const available = bonus + monthly;
    const accessUntil = profile?.subscription_status === "canceled" ? profile?.subscription_renews_at ?? null : null;
    const common = {
      credits_monthly: monthly,
      credits_available: available,
      monthly_allowance: allowance,
      subscription_current: true,
      access_until: accessUntil,
    };
    if (isDeveloper) return base({ ...common, allowed: true, reason: "dev" });
    if (available >= need) return base({ ...common, allowed: true, reason: "subscription" });
    return base({ ...common, reason: "insufficient_credits" });
  }

  if (plan === "single") {
    const available = bonus + storedMonthly;
    const common = { credits_monthly: storedMonthly, credits_available: available };
    if (isDeveloper) return base({ ...common, allowed: true, reason: "dev" });
    if (available >= need) return base({ ...common, allowed: true, reason: "single" });
    return base({ ...common, reason: "insufficient_credits" });
  }

  if (isDeveloper) return base({ allowed: true, reason: "dev" });

  // Sem assinatura vigente: o bônus permanente continua valendo.
  if (bonus > 0 && bonus >= need) return base({ allowed: true, reason: "bonus_only" });
  if (isSub) {
    return base({ reason: profile?.subscription_status === "canceled" ? "subscription_canceled" : "subscription_expired" });
  }
  if (bonus > 0) return base({ reason: "insufficient_credits" });
  return base({ reason: "no_plan" });
};

/**
 * Data (dd/mm/aaaa) da próxima cota mensal: um mês depois da âncora do ciclo
 * ou, no último mês do período pago, a data da renovação da assinatura.
 */
export const nextMonthlyReset = (anchor: string | null | undefined, renewsAt: string | null = null): string | null => {
  if (!anchor) return null;
  const [y, m, d] = anchor.slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return null;
  const lastDayNext = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const due = new Date(Date.UTC(y, m, Math.min(d, lastDayNext)));
  const end = toTime(renewsAt);
  if (end !== null && due.getTime() + CYCLE_END_MARGIN_DAYS * 86_400_000 > end) {
    return new Date(end).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  }
  return due.toLocaleDateString("pt-BR", { timeZone: "UTC" });
};
