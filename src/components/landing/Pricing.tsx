import { useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, Coins, CreditCard, Eye, MessagesSquare, RotateCcw, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { AutoProgress, AutoToggle } from "@/components/landing/AutoRotateControls";
import { CreateCta } from "@/components/landing/CreateCta";
import { Reveal } from "@/components/landing/Reveal";
import { Button } from "@/components/ui/button";
import { useAutoRotate } from "@/components/landing/useAutoRotate";
import { cn } from "@/lib/utils";
import {
  ENTERPRISE_CONTACT_PATH, ENTERPRISE_PRICE_LABEL, FAMILY_AUDIENCE, FAMILY_FEATURES, FAMILY_NAMES, PLAN_MONTHLY_CREDITS,
  PLAN_PRICE_CENTS, SINGLE_PURCHASE_CREDITS, checkoutUrlFor, cycleDiscountPct, cycleSavings, estimatedDecks, formatBRL,
  monthlyEquivalent, planFor, type BillingCycle, type SubscriptionFamily, type SubscriptionPlan,
} from "@/lib/cakto";
import { trackEvent } from "@/lib/analytics";
import { SINGLE_HOSTING_MONTHS } from "@/lib/hosting";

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

/** Tempo de cada período na troca automática. */
const ROTATE_MS = 7000;

const Price = ({ value, period, strong }: { value: string; period?: string; strong?: boolean }) => (
  <p className="flex flex-wrap items-baseline gap-x-1.5">
    <span className={cn("text-lg font-semibold", strong ? "text-white" : "text-muted-foreground")}>R$</span>
    <span key={value} className="price-swap font-display text-[2.75rem] font-extrabold leading-none tracking-tight xl:text-5xl">{value}</span>
    {period && <span className={cn("text-[15px]", strong ? "text-white" : "text-muted-foreground")}>{period}</span>}
  </p>
);

/**
 * Apresentações por mês divulgadas: a cota mensal na mesma proporção da compra
 * avulsa (500 créditos ≈ 3), sem contar bônus. EDU 1.000 → 6; PRO 2.000 → 12.
 */
const monthlyDecks = (plan: SubscriptionPlan) =>
  Math.floor((PLAN_MONTHLY_CREDITS[plan] * SINGLE_PURCHASE_DECKS) / SINGLE_PURCHASE_CREDITS);

/** Faixa logo abaixo do preço: neutra por padrão, amarela quando há desconto do período. */
const Strip = ({ children, className }: { children: ReactNode; className: string }) => (
  <div className={cn("flex items-center gap-3 rounded-2xl px-4 py-2.5 lg:min-h-[4.5rem] text-[15px] leading-snug", className)}>{children}</div>
);

/** Desconto do trimestral e do anual em relação a pagar o mensal pelo mesmo tempo. */
const CycleDeal = ({ plan, cycle, strong }: { plan: SubscriptionPlan; cycle: BillingCycle; strong?: boolean }) => {
  if (cycle === "mensal") {
    return (
      <Strip className={strong ? "border border-white/35 text-white" : "border border-border text-muted-foreground"}>
        No anual, o mesmo plano sai {cycleDiscountPct("anual")}% mais barato.
      </Strip>
    );
  }
  return (
    // key: a faixa entra de novo a cada troca de período.
    <Strip key={cycle} className="deal-pop bg-[hsl(42_100%_62%)] text-foreground">
      <span className="font-display text-[2rem] font-extrabold leading-none tracking-tight sm:text-4xl">-{cycleDiscountPct(plan)}%</span>
      <span>
        <strong className="block whitespace-nowrap text-[15px] font-bold sm:text-base">Economize R${"\u00a0"}{cycleSavings(plan)}</strong>
        em relação ao mensal
      </span>
    </Strip>
  );
};

interface PlanCardProps {
  name: string;
  description: ReactNode;
  price: ReactNode;
  /** Faixa de desconto ou condição, logo abaixo do preço. */
  deal: ReactNode;
  /** Quanto rende: a diferença entre os planos. */
  volume: ReactNode;
  cta: ReactNode;
  features: readonly string[];
  strong?: boolean;
  badge?: string;
  index: number;
  className?: string;
}

const PlanCard = ({ name, description, price, deal, volume, cta, features, strong, badge, index, className }: PlanCardProps) => (
  <Reveal index={index} className={cn("h-full", strong && "lg:-my-4 lg:h-[calc(100%+2rem)]", className)}>
    <article className={cn(
      "lift flex h-full flex-col rounded-3xl p-5 sm:p-8",
      strong ? "bg-primary text-primary-foreground shadow-elegant lg:py-12" : "border border-border bg-card",
    )}>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="font-display text-2xl font-bold">Plano {name}</h3>
        {badge && <span className="rounded-lg bg-white px-2.5 py-1 text-[13px] font-bold text-[hsl(var(--primary-deep))]">{badge}</span>}
      </div>
      <p className={cn("mt-1 text-[15px] leading-relaxed sm:mt-2 lg:min-h-[4.5rem] xl:min-h-[3.25rem]", strong ? "text-white" : "text-muted-foreground")}>{description}</p>
      <div className="mt-3 sm:mt-5 lg:min-h-[7rem]">{price}</div>
      <div className="mt-3 lg:mt-4">{deal}</div>
      <div className={cn("mt-3 flex flex-col justify-center rounded-2xl px-4 py-3 lg:mt-4 lg:min-h-[7.75rem]", strong ? "bg-[hsl(250_80%_20%/0.28)]" : "bg-secondary")}>{volume}</div>
      <div className="mt-4 lg:mt-6">{cta}</div>
      <ul className={cn("mt-5 space-y-2.5 border-t pt-5 text-[15px] lg:mt-6 lg:space-y-3 lg:pt-6", strong ? "border-white/25" : "border-border")}>
        {features.map((f) => (
          <li key={f} className="flex items-start gap-3">
            <Check className={cn("mt-0.5 h-[18px] w-[18px] shrink-0", strong ? "text-white" : "text-primary")} strokeWidth={3} aria-hidden />
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </article>
  </Reveal>
);

/** Cartão de assinatura (EDU ou PRO): tudo vem da tabela de planos. */
const SubscriptionCard = ({ family, cycle, period, ...card }: {
  family: SubscriptionFamily; cycle: BillingCycle; period: string;
} & Pick<PlanCardProps, "strong" | "badge" | "index" | "className">) => {
  const plan = planFor(family, cycle);
  const { strong } = card;
  const name = FAMILY_NAMES[family];
  const sub = strong ? "text-white" : "text-foreground/75";
  return (
    <PlanCard
      {...card}
      name={name}
      description={FAMILY_AUDIENCE[family]}
      features={FAMILY_FEATURES[family]}
      price={<>
        <Price value={formatBRL(PLAN_PRICE_CENTS[plan])} period={period} strong={strong} />
        <p className={cn("mt-2 h-6 text-[15px] font-medium", strong ? "text-white" : "text-muted-foreground")}>
          {cycle === "mensal" ? "Cancele quando quiser" : <>Equivalente a R$ {monthlyEquivalent(plan)}/mês</>}
        </p>
      </>}
      deal={<CycleDeal plan={plan} cycle={cycle} strong={strong} />}
      volume={<>
        <p className="font-display text-xl font-bold">{PLAN_MONTHLY_CREDITS[plan].toLocaleString("pt-BR")} créditos por mês</p>
        <p className={cn("mt-1 text-[15px]", sub)}>≈ {monthlyDecks(plan)} apresentações por mês</p>
        <p className={cn("mt-1 text-[15px]", sub)}>Renovam todo mês, sem acumular</p>
      </>}
      // Sem oferta na Cakto não há o que abrir: o botão avisa em vez de levar a outro preço.
      cta={checkoutUrlFor(plan)
        ? <CreateCta to="/gerar?planos=1" location={`plano_${family}`} variant={strong ? undefined : "outline"} size="xl" arrow={false}
            className={cn("w-full px-4 text-[hsl(var(--primary-deep))]", strong ? "bg-white hover:bg-white/90" : "border-2 border-primary/40")}>
            Assinar {name} {cycle}
          </CreateCta>
        : <Button type="button" disabled variant="outline" size="xl" className="w-full border-2 border-border bg-muted px-4 text-muted-foreground disabled:opacity-100">
            Assinaturas em breve
          </Button>}
    />
  );
};

export const Pricing = () => {
  // Trimestral é o predefinido — melhor equilíbrio de compromisso/desconto.
  const [cycle, setCycle] = useState<BillingCycle>("trimestral");
  const toggle = useRef<HTMLDivElement>(null);
  // Só troca com o seletor de período na tela: o preço nunca muda sem a pessoa ver por quê.
  const auto = useAutoRotate(toggle, { margin: "-64px 0px 0px 0px", threshold: 0.9 });
  const next = CYCLES[(CYCLES.findIndex((c) => c.id === cycle) + 1) % CYCLES.length].id;
  const { period } = CYCLES.find((c) => c.id === cycle)!;
  // EDU e PRO têm o mesmo desconto por período (src/test/plansParity.test.ts).
  const off: Partial<Record<BillingCycle, number>> = {
    trimestral: cycleDiscountPct("trimestral"),
    anual: cycleDiscountPct("anual"),
  };

  return (
    <section id="pricing" className="bg-secondary py-12 sm:py-20 lg:py-28">
      <div className="container mx-auto px-5 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">Um plano para cada ritmo de criação</h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:mt-4 sm:text-lg">
            Do trabalho da faculdade às aulas da semana e à escola inteira. Escolha pelo quanto você cria.
          </p>
        </Reveal>

        <div {...auto.guard}>
        <div ref={toggle} className="mt-5 sm:mt-8 flex items-center justify-center gap-2">
          <div role="group" aria-label="Período da assinatura" className="grid min-w-0 flex-1 grid-cols-3 rounded-2xl bg-card p-1.5 shadow-sm sm:max-w-[30rem]">
            {CYCLES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={cycle === c.id}
                onClick={() => { auto.stop(); setCycle(c.id); }}
                className={cn(
                  "press relative flex h-[4.25rem] flex-col items-center justify-center gap-1 rounded-xl text-[15px] font-semibold leading-tight transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:h-14 sm:flex-row sm:gap-2 sm:text-base",
                  cycle === c.id ? "text-primary-foreground" : "text-foreground/75 hover:text-foreground",
                )}
              >
                {cycle === c.id && (
                  <motion.span layoutId="billing-cycle" aria-hidden className="absolute inset-0 rounded-xl bg-primary" transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} />
                )}
                <span className="relative">{c.label}</span>
                {off[c.id] && <span className="relative rounded-md bg-[hsl(42_100%_62%)] px-1.5 py-0.5 text-[13px] font-bold leading-none text-foreground sm:py-1">-{off[c.id]}%</span>}
                {cycle === c.id && <AutoProgress key={c.id} auto={auto} ms={ROTATE_MS} onDone={() => setCycle(next)} className="inset-x-3 bottom-1 bg-primary-foreground" />}
              </button>
            ))}
          </div>
          <AutoToggle auto={auto} what="do período" />
        </div>

        <div className="mx-auto mt-4 grid max-w-xl grid-cols-[minmax(0,1fr)] gap-4 lg:mt-14 lg:max-w-none lg:grid-cols-3 lg:items-stretch lg:gap-6">
          <SubscriptionCard index={0} family="edu" cycle={cycle} period={period} />
          {/* No celular o recomendado vem primeiro, junto do seletor de período que muda o preço dele. */}
          <SubscriptionCard index={1} family="pro" cycle={cycle} period={period} strong badge="Recomendado" className="max-lg:order-first" />
          <PlanCard
            index={2}
            name={FAMILY_NAMES.enterprise}
            description={FAMILY_AUDIENCE.enterprise}
            features={FAMILY_FEATURES.enterprise}
            price={<>
              <p className="font-display text-[2.25rem] font-extrabold leading-none tracking-tight lg:py-1 xl:text-[2.5rem]">{ENTERPRISE_PRICE_LABEL}</p>
              <p className="mt-2 h-6 text-[15px] font-medium text-muted-foreground">Proposta para a sua instituição</p>
            </>}
            deal={<Strip className="border border-border text-muted-foreground">Conte o que a sua equipe precisa e receba uma proposta.</Strip>}
            volume={<>
              <p className="font-display text-xl font-bold">Créditos sob medida</p>
              <p className="mt-1 text-[15px] text-foreground/75">Cota mensal definida no contrato</p>
              <p className="mt-1 text-[15px] text-foreground/75">Vigência e pagamento combinados</p>
            </>}
            cta={
              <Button asChild variant="outline" size="xl" className="w-full border-2 border-primary/40 px-4 text-[hsl(var(--primary-deep))]">
                <Link to={ENTERPRISE_CONTACT_PATH} onClick={() => trackEvent("landing_cta_click", { location: "plano_enterprise" })}>
                  <MessagesSquare aria-hidden /> Fale conosco
                </Link>
              </Button>
            }
          />
        </div>

        </div>

        {/* Avulso: um extra para quem já assina ou só tem uma entrega, fora da disputa entre os planos. */}
        <Reveal className="mx-auto mt-4 max-w-xl lg:mt-12 lg:max-w-none">
          <div className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:p-6 lg:flex-row lg:items-center lg:gap-6 lg:px-8">
            <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary lg:flex"><Coins className="h-6 w-6" aria-hidden /></span>
            <div className="min-w-0 flex-1">
              <h3 className="font-display text-lg font-bold">Precisa de créditos extras?</h3>
              <p className="mt-1 text-[15px] leading-relaxed text-muted-foreground">
                {SINGLE_PURCHASE_CREDITS} créditos por R$ {formatBRL(PLAN_PRICE_CENTS.single)}, em pagamento único: ≈ {SINGLE_PURCHASE_DECKS} apresentações,
                sem assinatura. Os créditos não expiram, e cada apresentação fica {SINGLE_HOSTING_MONTHS} meses no ar.
              </p>
            </div>
            <CreateCta to="/gerar?planos=1" location="plano_avulso" variant="outline" size="lg" arrow={false} className="w-full shrink-0 border-2 border-primary/40 px-5 text-[hsl(var(--primary-deep))] lg:w-auto">Comprar {SINGLE_PURCHASE_CREDITS} créditos</CreateCta>
          </div>
        </Reveal>

        <ul className="mt-8 grid grid-cols-2 gap-x-5 gap-y-6 sm:gap-x-8 lg:mt-16 lg:grid-cols-4">
          {GUARANTEES.map((g) => (
            <li key={g.title} className="flex flex-col gap-2 sm:flex-row sm:gap-3.5">
              <g.icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="font-display text-base font-bold">{g.title}</p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{g.text}</p>
              </div>
            </li>
          ))}
        </ul>

        {/* Decreto 7.962/2013, art. 5º: o arrependimento é informado na oferta. */}
        <p className="mt-8 max-w-4xl text-[13px] leading-relaxed sm:mt-10 sm:text-sm text-muted-foreground">
          Assinaturas renovam automaticamente; cancele quando quiser e use até o fim do período pago. Sem plano ativo, as
          apresentações saem do ar e podem ser restauradas por 30 dias; com créditos avulsos, cada uma fica no ar por 3 meses.
          7 dias para desistir com reembolso integral.{" "}
          <Link to="/termos#planos" className="underline underline-offset-2 hover:text-foreground">Condições</Link>
        </p>
      </div>
    </section>
  );
};
