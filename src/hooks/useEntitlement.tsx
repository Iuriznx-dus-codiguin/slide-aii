import { createContext, useContext } from "react";
import type { CheckoutPlan } from "@/lib/cakto";
import type { EntitlementReason, ScheduledPlan } from "@/lib/entitlement";

export interface Entitlement {
  allowed: boolean;
  reason: EntitlementReason;
  plan: "free" | CheckoutPlan | "enterprise" | "dev";
  /** Créditos permanentes (compras avulsas e promoções) — nunca expiram. */
  credits_bonus: number;
  /** Cota mensal utilizável agora (0 quando a assinatura não está vigente). */
  credits_monthly: number;
  /** Soma disponível agora. */
  credits_available: number;
  /** Cota mensal do plano (0 para avulso/free). */
  monthly_allowance: number;
  /** Assinatura dentro do período pago (ativa ou cancelada até o fim). */
  subscription_current: boolean;
  /** Assinatura cancelada que segue ativa até esta data (ISO). */
  access_until: string | null;
  /** Data (dd/mm/aaaa) da próxima renovação da cota mensal. */
  next_monthly_reset: string | null;
  subscription_renews_at: string | null;
  subscription_status: string | null;
  /** Troca de plano já paga, que começa no fim do período atual. */
  scheduled_plan: ScheduledPlan | null;
  loading: boolean;
  /** Recarrega e devolve o estado novo (o objeto `ent` do render atual não muda). */
  refresh: () => Promise<EntitlementState>;
}

export type EntitlementState = Omit<Entitlement, "refresh">;

/** `true` quando o bloqueio se resolve reativando/renovando a assinatura. */
export const needsRenewal = (reason: Entitlement["reason"]): boolean =>
  reason === "subscription_canceled" || reason === "subscription_expired";

/** Mensagem amigável por `ent.reason`. `resetDate` completa o aviso de cota esgotada. */
export const reasonMessage = (reason: Entitlement["reason"], resetDate?: string | null): string => {
  switch (reason) {
    case "insufficient_credits":
      return resetDate
        ? `Seus créditos acabaram. A cota do plano renova em ${resetDate}. Para continuar agora, compre créditos extras ou mude de plano.`
        : "Seus créditos acabaram. Compre créditos extras ou assine um plano para continuar.";
    case "system_error":
      return "Não foi possível verificar seu saldo agora. Tente novamente em alguns minutos.";
    case "subscription_canceled":
      return "Sua assinatura foi cancelada e o período pago terminou. Suas apresentações saíram do ar: reative um plano ou compre créditos em até 30 dias para restaurá-las e voltar a gerar.";
    case "subscription_expired":
      return "Sua assinatura venceu e as gerações estão pausadas. Suas apresentações saíram do ar: renove o plano ou compre créditos em até 30 dias para restaurá-las e voltar a gerar.";
    case "no_plan":
      return "Escolha um plano para gerar apresentações.";
    default:
      return "";
  }
};

/** Preenchido por <EntitlementProvider> (src/components/EntitlementProvider.tsx). */
export const EntitlementContext = createContext<Entitlement | null>(null);

export const useEntitlement = (): Entitlement => {
  const ctx = useContext(EntitlementContext);
  if (!ctx) throw new Error("useEntitlement precisa estar dentro de <EntitlementProvider>.");
  return ctx;
};
