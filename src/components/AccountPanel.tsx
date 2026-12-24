import { CreditCard, CheckCircle2, AlertCircle, ExternalLink, Crown, Zap, CalendarClock, MessagesSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useEntitlement } from "@/hooks/useEntitlement";
import { Link } from "react-router-dom";
import { CHECKOUT_URLS, ENTERPRISE_CONTACT_PATH, PLAN_LABELS, isContractPlan, isEnterprisePlan, isSubscriptionPlan } from "@/lib/cakto";
import { LEGAL } from "@/lib/legal";
import { useAuth } from "@/hooks/useAuth";

/** Seção "Minha conta" no Dashboard. */
export const AccountPanel = () => {
  const ent = useEntitlement();
  const { user } = useAuth();

  if (ent.loading) {
    return (
      <Card className="border-border/60">
        <CardContent className="p-5 text-sm text-muted-foreground">Carregando informações da conta…</CardContent>
      </Card>
    );
  }

  const isDev = ent.plan === "dev";
  const isSubscription = isSubscriptionPlan(ent.plan);
  const isEnterprise = isEnterprisePlan(ent.plan);
  // Contrato criado pela equipe: sem cobrança automática para gerenciar.
  const isContract = isContractPlan(ent.plan);
  const isPaid = isSubscription || ent.plan === "single";
  const renews = ent.subscription_renews_at ? new Date(ent.subscription_renews_at).toLocaleDateString("pt-BR") : null;
  const renewalDays = (() => {
    if (!ent.subscription_renews_at) return null;
    const target = new Date(ent.subscription_renews_at).getTime();
    if (Number.isNaN(target)) return null;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const targetDay = new Date(target);
    targetDay.setHours(0, 0, 0, 0);
    return Math.ceil((targetDay.getTime() - start.getTime()) / 86_400_000);
  })();
  const scheduled = ent.scheduled_plan;
  // Contrato não renova por cobrança automática; plano na fila também muda a frase.
  const showRenewalNotice = isSubscription && !isContract && !scheduled && ent.subscription_status === "active" && renewalDays !== null && renewalDays >= 0 && renewalDays <= 5;
  const accessUntil = ent.access_until ? new Date(ent.access_until).toLocaleDateString("pt-BR") : null;
  // Cancelamento por e-mail: o pedido já sai com o que o atendimento precisa.
  const cancelHref = `mailto:${LEGAL.supportEmail}?subject=${encodeURIComponent("Cancelar assinatura")}&body=${encodeURIComponent(
    `Quero cancelar a renovação da minha assinatura do ${LEGAL.brand}.\n\nE-mail da conta: ${user?.email ?? ""}\nPlano: ${PLAN_LABELS[ent.plan] ?? ent.plan}\n\nEntendo que o acesso continua até o fim do período já pago.`,
  )}`;

  return (
    <Card className="border-border/60 bg-gradient-to-br from-primary/5 to-transparent">
      <CardContent className="p-5 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="h-11 w-11 rounded-xl bg-primary/15 flex items-center justify-center flex-shrink-0">
              {isDev ? <Crown className="h-5 w-5 text-primary" /> : isPaid ? <CheckCircle2 className="h-5 w-5 text-primary" /> : <AlertCircle className="h-5 w-5 text-amber-500" />}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                {/* h2: vem logo abaixo do h1 do Perfil (com h3 a ordem de títulos pulava um nível). */}
                <h2 className="font-display font-bold">Plano atual: {PLAN_LABELS[ent.plan] ?? "Gratuito"}</h2>
                {ent.subscription_status === "active" && <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 font-semibold">Ativa</span>}
                {ent.subscription_status === "canceled" && <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-destructive/15 text-destructive font-semibold">{accessUntil ? "Cancelada · não renova" : "Encerrada"}</span>}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {isDev && "Acesso desenvolvedor — gerações ilimitadas e bypass de paywall ativo."}
                {ent.plan === "single" && `${ent.credits_available.toLocaleString("pt-BR")} créditos disponíveis. Cada apresentação fica no ar por 3 meses; comprar créditos renova o prazo de todas.`}
                {isSubscription && ent.subscription_current && (
                  <>
                    {`${ent.credits_available.toLocaleString("pt-BR")} créditos disponíveis (${ent.credits_monthly.toLocaleString("pt-BR")} mensais + ${ent.credits_bonus.toLocaleString("pt-BR")} bônus)`}
                    {scheduled
                      ? `, até ${renews}.`
                      : accessUntil
                        ? `, com acesso até ${accessUntil}, fim do período pago. Depois disso, suas apresentações saem do ar (restauráveis por 30 dias).`
                        : renews ? (isContract ? `. Contrato vigente até ${renews}.` : `. Renova em ${renews}.`) : "."}
                  </>
                )}
                {isSubscription && !ent.subscription_current && (
                  ent.credits_bonus > 0
                    ? `Assinatura encerrada. Seus ${ent.credits_bonus.toLocaleString("pt-BR")} créditos bônus continuam disponíveis.`
                    : "Assinatura encerrada. Renove um plano ou compre créditos avulsos para voltar a gerar."
                )}
                {ent.plan === "free" && "Você ainda não possui um plano. Adquira para gerar apresentações."}
              </p>
              {scheduled && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
                  <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                  Troca confirmada: o {PLAN_LABELS[scheduled.plan] ?? scheduled.plan} começa em {new Date(scheduled.starts_at).toLocaleDateString("pt-BR")}.
                </div>
              )}
              {showRenewalNotice && (
                <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-3 py-2 text-xs font-medium text-primary">
                  <CalendarClock className="h-3.5 w-3.5" />
                  {renewalDays === 0
                    ? "Sua assinatura renova hoje."
                    : `Faltam ${renewalDays} dia${renewalDays === 1 ? "" : "s"} para a renovação.`}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {!isPaid && !isDev && (
              <Button asChild variant="hero" size="sm">
                <a href="/gerar?planos=1"><Zap className="h-4 w-4" /> Adquirir plano</a>
              </Button>
            )}
            {ent.plan === "single" && (
              <Button asChild variant="outline" size="sm">
                <a href={CHECKOUT_URLS.single} target="_blank" rel="noopener noreferrer">
                  <CreditCard className="h-4 w-4" /> Comprar mais
                </a>
              </Button>
            )}
            {isEnterprise && (
              <Button asChild variant="outline" size="sm">
                <Link to={ENTERPRISE_CONTACT_PATH}><MessagesSquare className="h-4 w-4" /> Atendimento corporativo</Link>
              </Button>
            )}
            {isSubscription && !isContract && ent.subscription_current && (
              <>
                {!isEnterprise && (
                  <Button asChild variant="outline" size="sm">
                    <a href="/gerar?planos=1"><Zap className="h-4 w-4" /> Mudar de plano</a>
                  </Button>
                )}
                <Button asChild variant="outline" size="sm">
                  <a href="https://app.cakto.com.br/" target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" /> Gerenciar
                  </a>
                </Button>
                {!accessUntil && (
                  <Button asChild variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                    <a href={cancelHref} title="O acesso continua até o fim do período já pago; depois, as apresentações saem do ar">Cancelar</a>
                  </Button>
                )}
              </>
            )}
            {isSubscription && !isEnterprise && !ent.subscription_current && (
              <Button asChild variant="hero" size="sm">
                <a href="/gerar?planos=1"><Zap className="h-4 w-4" /> Renovar plano</a>
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
