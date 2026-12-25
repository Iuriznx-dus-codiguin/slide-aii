import { useEffect, useRef, useState, type ReactNode } from "react";
import { Building2, Check, Coins, ExternalLink, GraduationCap, Loader2, MessagesSquare, ShieldCheck, Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  BILLING_CYCLES, ENTERPRISE_CONTACT_PATH, ENTERPRISE_PRICE_LABEL, FAMILY_AUDIENCE, FAMILY_BADGES, FAMILY_FEATURES, FAMILY_NAMES,
  PLAN_LABELS, PLAN_MONTHLY_CREDITS, PLAN_PRICES, PLAN_PRICE_CENTS, SINGLE_PURCHASE_CREDITS, checkoutUrlFor,
  cycleDiscountLabel, formatBRL, maxDecks, MIN_DECK_LABEL, monthlyEquivalent, planFor, planRank,
  type BillingCycle, type PaidPlan, type SubscriptionFamily,
} from "@/lib/cakto";
import { useEntitlement } from "@/hooks/useEntitlement";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ContractSummary } from "@/components/legal/ContractSummary";

interface Props {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

const CYCLE_LABELS: Record<BillingCycle, string> = { mensal: "Mensal", trimestral: "Trimestral", anual: "Anual" };
const CYCLE_PERIOD: Record<BillingCycle, string> = { mensal: "/mês", trimestral: "/trimestre", anual: "/ano" };
const fmt = (n: number) => n.toLocaleString("pt-BR");

const PlanColumn = ({ icon, name, audience, price, detail, volume, features, cta, highlight, badge, ribbon }: {
  icon: ReactNode; name: string; audience: string; price: ReactNode; detail: ReactNode; volume: ReactNode;
  features: readonly string[]; cta: ReactNode; highlight?: boolean; badge?: string; ribbon?: string;
}) => (
  <section aria-label={`Plano ${name}`} className={cn(
    "relative flex flex-col rounded-2xl p-4 sm:p-5",
    highlight ? "border-2 border-primary bg-primary/[0.04] shadow-elegant max-md:order-first" : ribbon ? "border-2 border-[hsl(42_100%_62%)] bg-card" : "border border-border bg-card",
  )}>
    {ribbon && (
      <p className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg bg-[hsl(42_100%_62%)] px-2.5 py-1.5 text-[11px] font-bold leading-none text-[hsl(252_40%_12%)]">{ribbon}</p>
    )}
    <div className="flex min-h-6 items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 font-display text-lg font-bold">
        <span className="text-primary" aria-hidden>{icon}</span>{name}
      </h3>
      {badge && <span className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-bold text-primary-foreground whitespace-nowrap">{badge}</span>}
    </div>
    <p className="mt-1 text-xs leading-relaxed text-muted-foreground md:min-h-[3.75rem]">{audience}</p>
    <div className="mt-3 font-display text-2xl font-extrabold leading-tight">{price}</div>
    <p className="mt-0.5 min-h-4 text-xs text-muted-foreground">{detail}</p>
    <div className="mt-3 rounded-xl bg-muted/60 px-3 py-2.5 text-xs">{volume}</div>
    <ul className="mt-3 space-y-1.5 text-xs">
      {features.map((f) => (
        <li key={f} className="flex items-start gap-2"><Check className="mt-px h-3.5 w-3.5 shrink-0 text-primary" strokeWidth={3} aria-hidden />{f}</li>
      ))}
    </ul>
    <div className="mt-auto pt-4">{cta}</div>
  </section>
);

/**
 * Modal de pagamento exibido APÓS o usuário configurar a geração.
 * Três planos (EDU / PRO / Enterprise) e, à parte, os créditos avulsos. As
 * assinaturas trocam entre mensal / trimestral / anual (trimestral é o
 * predefinido). Depois do checkout, faz polling do entitlement a cada 4 s.
 */
export const PaymentGate = ({ open, onClose, onUnlocked }: Props) => {
  const ent = useEntitlement();
  // Checkout aberto + como o saldo estava naquele momento. Quem já tinha algum
  // saldo (mas não o bastante para esta configuração) tinha `allowed` true
  // desde antes, e o modal "confirmava" o pagamento na hora, sem ter pago.
  const [waiting, setWaiting] = useState<null | { plan: PaidPlan; allowed: boolean; credits: number; renewsAt: string | null; scheduledUntil: string | null }>(null);
  const [cycle, setCycle] = useState<BillingCycle>("trimestral");

  // Refs: `ent` e `onUnlocked` mudam a cada render. Como dependências, o
  // polling reiniciava sem parar (o limite de tentativas nunca chegava) e a
  // liberação podia disparar de novo a cada render, repetindo a geração.
  const refreshRef = useRef(ent.refresh);
  refreshRef.current = ent.refresh;
  const onUnlockedRef = useRef(onUnlocked);
  onUnlockedRef.current = onUnlocked;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const MAX_POLL_ATTEMPTS = 150;
  useEffect(() => {
    if (!open || !waiting) return;
    let attempts = 0;
    const t = setInterval(async () => {
      attempts += 1;
      await refreshRef.current();
      if (attempts >= MAX_POLL_ATTEMPTS) {
        clearInterval(t);
        toast.info("Ainda não vimos a confirmação do pagamento. Clique em \"Já paguei\" quando finalizar, ou aguarde alguns minutos.");
      }
    }, 4000);
    return () => clearInterval(t);
  }, [open, waiting]);

  const scheduledUntil = ent.scheduled_plan?.renews_at ?? null;
  useEffect(() => {
    if (!waiting || ent.loading) return;
    // Plano menor durante um período já pago: a troca fica agendada e nada é
    // creditado agora (PaymentNotifications avisa a data). Só fecha o modal.
    if (scheduledUntil !== waiting.scheduledUntil && scheduledUntil) {
      setWaiting(null);
      onCloseRef.current();
      return;
    }
    if (!ent.allowed) return;
    const paid = !waiting.allowed || ent.credits_available > waiting.credits || ent.subscription_renews_at !== waiting.renewsAt;
    if (paid) {
      // Uma vez só por pagamento.
      setWaiting(null);
      window.dispatchEvent(new CustomEvent("slideai:payment-success"));
      onUnlockedRef.current();
    }
  }, [waiting, ent.allowed, ent.loading, ent.credits_available, ent.subscription_renews_at, scheduledUntil]);

  const startCheckout = (id: PaidPlan) => {
    const url = checkoutUrlFor(id);
    if (!url) {
      toast.info(`As assinaturas do ${PLAN_LABELS[id]} ainda não estão abertas.`);
      return;
    }
    setWaiting({
      plan: id, allowed: ent.allowed, credits: ent.credits_available,
      renewsAt: ent.subscription_renews_at, scheduledUntil,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const cycleButton = (id: BillingCycle, label: string, badge?: string) => (
    <button
      key={id}
      type="button"
      onClick={() => setCycle(id)}
      aria-pressed={cycle === id}
      // No celular o selo vai para baixo do rótulo: os três cabem em 320px.
      className={`min-h-10 px-3 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-all flex flex-col sm:flex-row items-center gap-0.5 sm:gap-1.5 ${cycle === id ? "bg-background shadow-sm" : "text-muted-foreground"}`}
    >
      {label}
      {badge && (
        <span className="text-[9px] px-1 py-0.5 rounded-full bg-primary/15 text-[hsl(var(--primary-deep))] font-bold">{badge}</span>
      )}
    </button>
  );

  /** Cartão de EDU ou PRO: tudo vem da tabela de planos. */
  const subscription = (family: SubscriptionFamily) => {
    const plan = planFor(family, cycle);
    const highlight = family === "pro";
    const isCurrent = ent.subscription_current && ent.plan === plan;
    const open = checkoutUrlFor(plan) !== null;
    return (
      <PlanColumn
        icon={family === "edu" ? <GraduationCap className="h-5 w-5" /> : <Sparkles className="h-5 w-5" />}
        name={FAMILY_NAMES[family]}
        audience={FAMILY_AUDIENCE[family]}
        highlight={highlight}
        ribbon={highlight ? undefined : FAMILY_BADGES[family]}
        badge={isCurrent ? "Seu plano" : highlight ? FAMILY_BADGES.pro : undefined}
        price={<>R$ {formatBRL(PLAN_PRICE_CENTS[plan])}<span className="text-sm font-medium text-muted-foreground">{CYCLE_PERIOD[cycle]}</span></>}
        detail={cycle === "mensal" ? "Cancele quando quiser" : `Equivalente a R$ ${monthlyEquivalent(plan)}/mês`}
        volume={<>
          <strong className="block text-sm">{fmt(PLAN_MONTHLY_CREDITS[plan])} créditos por mês</strong>
          <span className="text-muted-foreground">Até {maxDecks(PLAN_MONTHLY_CREDITS[plan])} apresentações por mês, de {MIN_DECK_LABEL}</span>
        </>}
        features={FAMILY_FEATURES[family]}
        cta={
          <Button variant={highlight ? "hero" : "outline"} className="w-full gap-1.5" disabled={!open} onClick={() => startCheckout(plan)}
            aria-label={open ? `Assinar ${PLAN_LABELS[plan]}` : `${PLAN_LABELS[plan]}: assinaturas em breve`}>
            {!open ? "Assinaturas em breve" : isCurrent ? <>Renovar agora <ExternalLink className="h-3.5 w-3.5" /></> : <>Assinar {FAMILY_NAMES[family]} <ExternalLink className="h-3.5 w-3.5" /></>}
          </Button>
        }
      />
    );
  };

  // Para quem já assina: o que acontece ao escolher outro plano.
  const switchNote = ent.subscription_current && planRank(ent.plan) > 0 && ent.plan !== "enterprise"
    ? `Você está no ${PLAN_LABELS[ent.plan]}. Um plano maior vale assim que o pagamento é confirmado, com a cota completa; um menor começa quando o período já pago terminar${ent.subscription_renews_at ? `, em ${new Date(ent.subscription_renews_at).toLocaleDateString("pt-BR")}` : ""}. Depois da troca, cancele a renovação do plano anterior.`
    : null;

  // Dialog do Radix, como os demais modais do app: prende o foco dentro dele,
  // trava a rolagem da página por trás, fecha com Esc ou clique fora e devolve
  // o foco a quem abriu.
  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent
        className="block gap-0 bg-card rounded-3xl p-4 sm:p-6 md:p-8 max-w-4xl shadow-2xl focus:outline-none"
        // Foco inicial no próprio modal: no primeiro botão ("Mensal") o anel de foco
        // parecia indicar o ciclo escolhido (o padrão é o trimestral).
        onOpenAutoFocus={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).focus(); }}
      >
        <div className="text-center mb-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-3">
            <ShieldCheck className="h-3.5 w-3.5" /> Pagamento seguro · Cakto
          </div>
          <DialogTitle className="font-display text-2xl md:text-3xl font-bold">Escolha seu plano</DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground mt-2">
            Sua configuração está salva. Após pagar, a geração inicia automaticamente.
          </DialogDescription>
          {switchNote && <p className="mx-auto mt-3 max-w-2xl rounded-xl bg-muted/60 px-3 py-2 text-xs leading-relaxed text-muted-foreground">{switchNote}</p>}
        </div>

        {/* Toggle para assinaturas — trimestral é o predefinido */}
        <div className="flex justify-center mb-5">
          <div className="inline-flex items-center gap-1 p-1 rounded-full bg-muted border border-border">
            {BILLING_CYCLES.map((c) => cycleButton(c, CYCLE_LABELS[c], c === "mensal" ? undefined : cycleDiscountLabel(c).replace(/^(?=\d)/, "-")))}
          </div>
        </div>

        {waiting && (
          <div className="mb-5 rounded-2xl border border-primary/30 bg-primary/5 p-4 flex items-center gap-3">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <div className="flex-1 text-sm">
              <p className="font-semibold">Aguardando confirmação do pagamento…</p>
              <p className="text-muted-foreground text-xs">Assim que o pagamento for aprovado, sua geração começa automaticamente.</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => ent.refresh()}>Já paguei</Button>
          </div>
        )}

        <div className="grid gap-5 pt-2 md:grid-cols-3 md:gap-3">
          {subscription("edu")}
          {subscription("pro")}
          <PlanColumn
            icon={<Building2 className="h-5 w-5" />}
            name={FAMILY_NAMES.enterprise}
            audience={FAMILY_AUDIENCE.enterprise}
            price={ENTERPRISE_PRICE_LABEL}
            detail="Proposta para a sua instituição"
            volume={<>
              <strong className="block text-sm">Créditos sob medida</strong>
              <span className="text-muted-foreground">Cota mensal e vigência definidas no contrato</span>
            </>}
            features={FAMILY_FEATURES.enterprise}
            cta={
              <Button asChild variant="outline" className="w-full gap-1.5">
                <Link to={ENTERPRISE_CONTACT_PATH}><MessagesSquare className="h-3.5 w-3.5" /> Fale conosco</Link>
              </Button>
            }
          />
        </div>

        <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-[hsl(42_100%_62%/0.18)] p-4 sm:flex-row sm:items-center sm:gap-4 sm:px-5">
          <span className="hidden h-11 w-11 shrink-0 place-items-center rounded-full bg-[hsl(42_100%_62%)] text-[hsl(252_40%_12%)] sm:grid" aria-hidden><Coins className="h-5 w-5" /></span>
          <p className="flex-1 text-xs leading-relaxed text-muted-foreground">
            <strong className="block text-sm text-foreground">
              {ent.subscription_current ? "Precisa de créditos extras?" : "Não quer começar com uma assinatura?"}
            </strong>
            {ent.subscription_current ? "Reforce o saldo" : "Experimente"} com {SINGLE_PURCHASE_CREDITS} créditos avulsos por {PLAN_PRICES.single}: até {maxDecks(SINGLE_PURCHASE_CREDITS)} apresentações,
            em pagamento único. Não expiram e não viram assinatura.
          </p>
          <Button size="sm" variant="outline" className="gap-1.5" onClick={() => startCheckout("single")}>
            Comprar {SINGLE_PURCHASE_CREDITS} créditos <ExternalLink className="h-3 w-3" />
          </Button>
        </div>

        <p className="mt-4 text-center text-[11px] text-muted-foreground">
          Todas as opções incluem link público, exportação em PDF, PPTX e PNG e suporte por chat e e-mail.
        </p>

        <ContractSummary className="mt-4" />

        <p className="text-center text-[11px] text-muted-foreground mt-3">
          Após o pagamento, retorne a esta janela. A geração começa sozinha assim que o pagamento for confirmado.
        </p>
      </DialogContent>
    </Dialog>
  );
};
