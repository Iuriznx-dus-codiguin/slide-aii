import { useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, CreditCard, Eye, RotateCcw, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { CreateCta } from "@/components/landing/CreateCta";
import { Reveal } from "@/components/landing/Reveal";
import { cn } from "@/lib/utils";
import {
  MAX_USAGE_MULTIPLIER, PLAN_MONTHLY_CREDITS, PLAN_PREVIOUS_PRICE_CENTS, PLAN_PRICE_CENTS, SINGLE_PURCHASE_CREDITS,
  cycleDiscountPct, estimatedDecks, formatBRL, maxPlanFor, monthlyEquivalent, previousPriceDiscountPct, proPlanFor,
  type BillingCycle, type PaidPlan,
} from "@/lib/cakto";

// Benefícios IGUAIS em todos os planos — a única diferença entre eles é o
// volume de gerações por período. Só o que a plataforma entrega hoje: a
// geração leva cerca de um minuto (média ~47 s em 10/2026) e o suporte é o
// mesmo em todos os planos (não há fila prioritária).
const SHARED_BENEFITS = [
  "Editor completo e assistente de IA",
  "PowerPoint, PDF e PNG",
  "Link público para compartilhar",
  "Suporte por chat e e-mail",
];

const GUARANTEES = [
  { icon: Eye, title: "Custo à vista", text: "O total em créditos aparece antes de cada criação." },
  { icon: RotateCcw, title: "Falhou, voltou", text: "Se a criação falhar por um problema nosso, os créditos são devolvidos." },
  { icon: ShieldCheck, title: "7 dias para desistir", text: "Reembolso integral, contado a partir da compra." },
  { icon: CreditCard, title: "Pagamento na Cakto", text: "Os dados do cartão não passam pelo SlideAI." },
];

/** Apresentações que a compra avulsa rende, como divulgado no card dela (500 ≈ 3). */
const SINGLE_PURCHASE_DECKS = estimatedDecks(SINGLE_PURCHASE_CREDITS);

const CYCLES: { id: BillingCycle; label: string; period: string }[] = [
  { id: "mensal", label: "Mensal", period: "por mês" },
  { id: "trimestral", label: "Trimestral", period: "por trimestre" },
  { id: "anual", label: "Anual", period: "por ano" },
];

/**
 * Redução do preço anterior para o atual abaixo deste valor fica só no preço
 * riscado: um selo de "-1%" (MAX) mais confunde do que informa.
 */
const MIN_PREVIOUS_DISCOUNT_BADGE = 5;

const Price = ({ value, period, strong }: { value: string; period?: string; strong?: boolean }) => (
  <p className="flex flex-wrap items-baseline gap-x-1.5">
    <span className={cn("text-lg font-semibold", strong ? "text-white" : "text-muted-foreground")}>R$</span>
    <span key={value} className="price-swap font-display text-[2.75rem] font-extrabold leading-none tracking-tight xl:text-5xl">{value}</span>
    {period && <span className={cn("text-[15px]", strong ? "text-white" : "text-muted-foreground")}>{period}</span>}
  </p>
);

/** Preço anterior riscado (com o selo da redução, quando relevante). */
const PreviousPrice = ({ plan, strong }: { plan: PaidPlan; strong?: boolean }) => {
  const before = PLAN_PREVIOUS_PRICE_CENTS[plan];
  const cut = previousPriceDiscountPct(plan);
  if (!before) return null;
  return (
    <p className={cn("flex h-6 items-center gap-2 text-[15px]", strong ? "text-white" : "text-muted-foreground")}>
      <span>de <s aria-label={`Preço anterior: R$ ${formatBRL(before)}`}>R$ {formatBRL(before)}</s> por</span>
      {cut >= MIN_PREVIOUS_DISCOUNT_BADGE && (
        <span className={cn("rounded-md px-1.5 py-0.5 text-xs font-bold", strong ? "bg-white text-[hsl(var(--primary-deep))]" : "bg-primary/10 text-[hsl(var(--primary-deep))]")}>-{cut}%</span>
      )}
    </p>
  );
};

interface PlanCardProps {
  name: string;
  description: string;
  price: ReactNode;
  /** Quanto rende: a única diferença entre os planos. */
  volume: ReactNode;
  cta: ReactNode;
  strong?: boolean;
  badge?: string;
  index: number;
}

const PlanCard = ({ name, description, price, volume, cta, strong, badge, index }: PlanCardProps) => (
  <Reveal index={index} className={cn("h-full", strong && "lg:-my-4 lg:h-[calc(100%+2rem)]")}>
    <article className={cn(
      "lift flex h-full flex-col rounded-3xl p-6 sm:p-8",
      strong ? "bg-primary text-primary-foreground shadow-elegant lg:py-12" : "border border-border bg-card",
    )}>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="font-display text-2xl font-bold">{name}</h3>
        {badge && <span className="rounded-lg bg-[hsl(42_100%_62%)] px-2.5 py-1 text-[13px] font-bold text-foreground">{badge}</span>}
      </div>
      <p className={cn("mt-2 text-[15px] leading-relaxed lg:min-h-[4.5rem] xl:min-h-[3.25rem]", strong ? "text-white" : "text-muted-foreground")}>{description}</p>
      <div className="mt-5 lg:min-h-[7rem]">{price}</div>
      <div className={cn("mt-5 rounded-2xl p-4 lg:min-h-[7.75rem]", strong ? "bg-[hsl(250_80%_20%/0.28)]" : "bg-secondary")}>{volume}</div>
      <div className="mt-6">{cta}</div>
      <ul className={cn("mt-6 space-y-3 border-t pt-6 text-[15px]", strong ? "border-white/25" : "border-border")}>
        {SHARED_BENEFITS.map((f) => (
          <li key={f} className="flex items-start gap-3">
            <Check className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", strong ? "text-white" : "text-primary")} strokeWidth={3} aria-hidden />
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </article>
  </Reveal>
);

export const Pricing = () => {
  // Trimestral é o predefinido — melhor equilíbrio de compromisso/desconto.
  const [cycle, setCycle] = useState<BillingCycle>("trimestral");
  const { period } = CYCLES.find((c) => c.id === cycle)!;
  const proId = proPlanFor(cycle);
  const maxId = maxPlanFor(cycle);
  // Estimativa divulgada: cota mensal do PRO na mesma proporção do avulso
  // (500 créditos ≈ 3 apresentações). 1.700 × 3 ÷ 500 = 10.
  const monthlyDecks = Math.floor((PLAN_MONTHLY_CREDITS[proId] * SINGLE_PURCHASE_DECKS) / SINGLE_PURCHASE_CREDITS);
  // PRO e MAX têm o mesmo desconto por ciclo (src/test/plansParity.test.ts).
  const off: Partial<Record<BillingCycle, number>> = {
    trimestral: cycleDiscountPct("trimestral", "trimestral"),
    anual: cycleDiscountPct("anual", "anual"),
  };

  return (
    <section id="pricing" className="bg-secondary pt-16 sm:pt-20 lg:pt-28">
      <div className="container mx-auto px-5 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">Pague uma vez ou assine</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
            Todos os planos têm os mesmos recursos. Muda só quanto você cria.
          </p>
        </Reveal>

        <div className="mt-8 flex justify-center">
          <div role="group" aria-label="Período da assinatura" className="grid w-full max-w-[26rem] grid-cols-3 rounded-2xl bg-card p-1.5 shadow-sm">
            {CYCLES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={cycle === c.id}
                onClick={() => setCycle(c.id)}
                className={cn(
                  "press relative flex h-14 flex-col items-center justify-center rounded-xl text-[15px] font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:h-12 sm:flex-row sm:gap-1.5",
                  cycle === c.id ? "text-primary-foreground" : "text-foreground/75 hover:text-foreground",
                )}
              >
                {cycle === c.id && (
                  <motion.span layoutId="billing-cycle" aria-hidden className="absolute inset-0 rounded-xl bg-primary" transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }} />
                )}
                <span className="relative">{c.label}</span>
                {off[c.id] && <span className={cn("relative text-[13px] font-bold", cycle === c.id ? "text-white" : "text-[hsl(var(--primary-deep))]")}>-{off[c.id]}%</span>}
              </button>
            ))}
          </div>
        </div>

        <div className="mx-auto mt-8 grid max-w-xl gap-5 lg:mt-14 lg:max-w-none lg:grid-cols-3 lg:items-stretch lg:gap-6">
          <PlanCard
            index={0}
            name="Pagamento único"
            description="Para uma entrega pontual. Pague uma vez e use quando precisar, sem assinatura."
            price={<>
              <p className="h-6 text-[15px] text-muted-foreground">uma vez só</p>
              <div className="mt-1"><Price value={formatBRL(PLAN_PRICE_CENTS.single)} /></div>
            </>}
            volume={<>
              <p className="font-display text-lg font-bold">≈ {SINGLE_PURCHASE_DECKS} apresentações</p>
              <p className="mt-1 text-[15px] text-foreground/75">400 créditos + 100 Bônus</p>
              <p className="mt-1 text-[15px] text-foreground/75">Os créditos não expiram</p>
            </>}
            cta={<CreateCta to="/gerar?planos=1" location="plano_avulso" variant="outline" size="xl" arrow={false} className="w-full border-2 border-primary/40 px-4 text-[hsl(var(--primary-deep))]">Comprar {SINGLE_PURCHASE_CREDITS} créditos</CreateCta>}
          />

          <PlanCard
            index={1}
            strong
            badge="Recomendado"
            name="Plano PRO"
            description="Para quem cria todo mês: cada apresentação sai mais barata que no pagamento único."
            price={<>
              <PreviousPrice plan={proId} strong />
              <div className="mt-1"><Price value={formatBRL(PLAN_PRICE_CENTS[proId])} period={period} strong /></div>
              <p className="mt-2 h-6 text-[15px] font-medium text-white">
                {cycle === "mensal" ? "Cancele quando quiser" : <>Equivalente a R$ {monthlyEquivalent(proId, cycle)}/mês</>}
              </p>
            </>}
            volume={<>
              <p className="font-display text-lg font-bold">≈ {monthlyDecks} apresentações por mês</p>
              <p className="mt-1 text-[15px] text-white">{PLAN_MONTHLY_CREDITS[proId].toLocaleString("pt-BR")} créditos por mês</p>
              <p className="mt-1 text-[15px] text-white">Renovam a cada mês</p>
            </>}
            cta={<CreateCta to="/gerar?planos=1" location="plano_pro" size="xl" arrow={false} className="w-full bg-white px-4 text-[hsl(var(--primary-deep))] hover:bg-white/90">Assinar PRO {cycle}</CreateCta>}
          />

          <PlanCard
            index={2}
            name="Plano MAX"
            description="Para agências e quem produz em volume. Crie sem contar créditos, dentro do uso justo."
            price={<>
              <PreviousPrice plan={maxId} />
              <div className="mt-1"><Price value={formatBRL(PLAN_PRICE_CENTS[maxId])} period={period} /></div>
              <p className="mt-2 h-6 text-[15px] font-medium text-muted-foreground">
                {cycle === "mensal" ? "Cancele quando quiser" : <>Equivalente a R$ {monthlyEquivalent(maxId, cycle)}/mês</>}
              </p>
            </>}
            volume={<>
              <p className="font-display text-lg font-bold">Gerações ilimitadas*</p>
              {/* A ressalva do asterisco precisa estar na própria oferta (CDC, art. 31). */}
              <p className="mt-1 text-sm leading-relaxed text-foreground/75">
                *Dentro do{" "}
                <Link to="/termos#uso-justo" className="font-medium underline underline-offset-2 hover:text-foreground">uso justo</Link>: até{" "}
                {MAX_USAGE_MULTIPLIER}x mais uso que o Plano PRO ({PLAN_MONTHLY_CREDITS[maxId].toLocaleString("pt-BR")} créditos por mês).
              </p>
            </>}
            cta={<CreateCta to="/gerar?planos=1" location="plano_max" variant="outline" size="xl" arrow={false} className="w-full border-2 border-primary/40 px-4 text-[hsl(var(--primary-deep))]">Assinar MAX {cycle}</CreateCta>}
          />
        </div>

        <ul className="mt-12 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4">
          {GUARANTEES.map((g) => (
            <li key={g.title} className="flex gap-3.5">
              <g.icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="font-display text-base font-bold">{g.title}</p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{g.text}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* Decreto 7.962/2013, art. 5º: o arrependimento é informado na oferta. */}
        <p className="mt-10 max-w-4xl text-sm leading-relaxed text-muted-foreground">
          Assinaturas renovam automaticamente; cancele quando quiser e use até o fim do período pago. Sem plano ativo, as
          apresentações saem do ar e podem ser restauradas por 30 dias; com créditos avulsos, cada uma fica no ar por 3 meses.
          7 dias para desistir com reembolso integral.{" "}
          <Link to="/termos#planos" className="underline underline-offset-2 hover:text-foreground">Condições</Link>
        </p>
      </div>
    </section>
  );
};
