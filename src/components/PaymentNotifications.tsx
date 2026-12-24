import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useEntitlement } from "@/hooks/useEntitlement";
import { isEnterprisePlan, isSubscriptionPlan, PLAN_LABELS } from "@/lib/cakto";

const PAYMENT_SUCCESS_MESSAGE = "🎉 Compra realizada com sucesso! SlideAI agradece a sua contribuição 🎉";

export type ConfettiPiece = {
  id: number;
  left: string;
  delay: string;
  duration: string;
  drift: string;
  rotation: string;
  className: string;
};

export const createConfetti = (): ConfettiPiece[] => {
  const palette = ["bg-primary", "bg-accent", "bg-secondary", "bg-foreground"];
  return Array.from({ length: 84 }, (_, i) => ({
    id: i,
    left: `${(i * 37) % 100}%`,
    delay: `${(i % 12) * 0.055}s`,
    duration: `${2.1 + (i % 9) * 0.12}s`,
    drift: `${((i % 11) - 5) * 18}px`,
    rotation: `${90 + (i % 7) * 42}deg`,
    className: palette[i % palette.length],
  }));
};

const daysUntil = (date: string | null): number | null => {
  if (!date) return null;
  const target = new Date(date).getTime();
  if (Number.isNaN(target)) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const targetDay = new Date(target);
  targetDay.setHours(0, 0, 0, 0);
  return Math.ceil((targetDay.getTime() - now.getTime()) / 86_400_000);
};

export const PaymentNotifications = () => {
  const { user } = useAuth();
  const ent = useEntitlement();
  const navigate = useNavigate();
  const location = useLocation();
  const pathRef = useRef(location.pathname);
  pathRef.current = location.pathname;
  const [confetti, setConfetti] = useState<ConfettiPiece[]>([]);

  const renewalDays = useMemo(() => daysUntil(ent.subscription_renews_at), [ent.subscription_renews_at]);

  const lastCelebrationRef = useRef(0);
  const celebratePayment = (message: string = PAYMENT_SUCCESS_MESSAGE) => {
    const path = pathRef.current;
    // Em /gerar e no editor o usuário está no meio do trabalho (em /gerar a
    // geração paga começa sozinha): comemora ali mesmo, sem trocar de página.
    // No resto do site, leva à página de agradecimento.
    const stay = path === "/sucesso" || path === "/gerar" || path.startsWith("/editor/");
    if (!stay) {
      navigate("/sucesso", { state: { message } });
      return;
    }
    // O mesmo pagamento chega por dois caminhos (modal de pagamento e
    // Realtime): uma chuva de confetes só, e o aviso mais recente substitui
    // o anterior.
    const now = Date.now();
    const repeated = now - lastCelebrationRef.current < 15_000;
    lastCelebrationRef.current = now;
    if (!repeated) {
      setConfetti(createConfetti());
      window.setTimeout(() => setConfetti([]), 3800);
    }
    window.setTimeout(() => {
      toast.success(message, { id: "payment-success", duration: 8000 });
    }, repeated ? 0 : 260);
  };

  useEffect(() => {
    const handler = () => celebratePayment();
    window.addEventListener("slideai:payment-success", handler);
    return () => window.removeEventListener("slideai:payment-success", handler);
  }, []);

  useEffect(() => {
    // Contrato Enterprise e plano com troca agendada não renovam por cobrança automática.
    if (!user || ent.loading || !isSubscriptionPlan(ent.plan) || isEnterprisePlan(ent.plan) || ent.scheduled_plan) return;
    if (ent.subscription_status !== "active") return;
    if (renewalDays === null || renewalDays < 0 || renewalDays > 5) return;

    const today = new Date().toISOString().slice(0, 10);
    const key = `slideai-renewal-${user.id}-${ent.subscription_renews_at}-${today}`;
    if (window.localStorage.getItem(key)) return;

    const label = renewalDays === 0 ? "hoje" : `em ${renewalDays} dia${renewalDays === 1 ? "" : "s"}`;
    toast.info(`Sua assinatura ${PLAN_LABELS[ent.plan] ?? "SlideAI"} renova ${label}.`);
    window.localStorage.setItem(key, "shown");
  }, [user, ent.loading, ent.plan, ent.subscription_status, ent.subscription_renews_at, ent.scheduled_plan, renewalDays]);

  // Plano menor pago durante um período vigente: nenhum crédito entra agora,
  // então o aviso vem do próprio agendamento.
  const scheduledUntil = ent.scheduled_plan?.renews_at ?? null;
  const knownSchedule = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (ent.loading) return;
    const before = knownSchedule.current;
    knownSchedule.current = scheduledUntil;
    if (before === undefined || before === scheduledUntil || !ent.scheduled_plan) return;
    const { plan, starts_at } = ent.scheduled_plan;
    toast.success(
      `Pagamento confirmado! O ${PLAN_LABELS[plan] ?? "novo plano"} começa em ${new Date(starts_at).toLocaleDateString("pt-BR")}, quando o período atual terminar.`,
      { id: "plan-scheduled", duration: 10_000 },
    );
  }, [ent.loading, ent.scheduled_plan, scheduledUntil]);

  // Cada evento da Cakto vira uma transação de créditos (ou mudança de status);
  // a animação reage ao que de fato aconteceu, sem depender de refresh.
  useEffect(() => {
    if (!user) return;
    const seen = new Set<string>();
    const fmt = (n: number) => n.toLocaleString("pt-BR");

    const channel = supabase.channel(`payment-events-${user.id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "credit_transactions", filter: `user_id=eq.${user.id}` },
        (payload) => {
          const tx = payload.new as { id: string; type: string; amount: number };
          if (seen.has(tx.id)) return;
          seen.add(tx.id);
          switch (tx.type) {
            case "single_purchase":
              celebratePayment(`🎉 Compra aprovada! +${fmt(tx.amount)} créditos na sua conta.`);
              break;
            case "subscription_monthly":
              celebratePayment(`🎉 Assinatura ativada! ${fmt(tx.amount)} créditos do mês liberados.`);
              break;
            case "subscription_renewal":
              celebratePayment(`🔄 Assinatura renovada! Seus ${fmt(tx.amount)} créditos do mês foram recarregados.`);
              break;
            case "subscription_upgrade":
              celebratePayment(`⚡ Upgrade feito! ${fmt(tx.amount)} créditos do novo plano liberados.`);
              break;
            case "enterprise_activation":
              celebratePayment(`🎉 Contrato Enterprise ativo! ${fmt(tx.amount)} créditos do mês liberados.`);
              break;
            case "subscription_change":
              toast.success(`Seu novo plano começou: ${fmt(tx.amount)} créditos do mês liberados.`);
              break;
            case "refund_revoke":
              toast.info("Reembolso processado. Os créditos daquela compra foram retirados.");
              break;
          }
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "profiles", filter: `id=eq.${user.id}` },
        (payload) => {
          const next = payload.new as { subscription_status?: string | null; subscription_renews_at?: string | null };
          const prev = payload.old as { subscription_status?: string | null };
          if (prev.subscription_status === next.subscription_status) return;
          if (next.subscription_status === "canceled") {
            const until = next.subscription_renews_at ? new Date(next.subscription_renews_at).toLocaleDateString("pt-BR") : null;
            toast.info(until ? `Assinatura cancelada. Seu acesso continua até ${until}.` : "Assinatura cancelada.");
          } else if (next.subscription_status === "paused") {
            toast.info("Assinatura pausada. Seus créditos bônus continuam disponíveis.");
          } else if (next.subscription_status === "active" && prev.subscription_status === "paused") {
            celebratePayment("▶️ Assinatura retomada! Bem-vindo de volta.");
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user]);

  if (confetti.length === 0) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-[70] overflow-hidden" aria-hidden="true">
      {confetti.map((piece) => (
        <span
          key={piece.id}
          className={`slideai-confetti-piece ${piece.className}`}
          style={{
            left: piece.left,
            animationDelay: piece.delay,
            animationDuration: piece.duration,
            "--slideai-confetti-x": piece.drift,
            "--slideai-confetti-rotation": piece.rotation,
          } as CSSProperties}
        />
      ))}
    </div>
  );
};