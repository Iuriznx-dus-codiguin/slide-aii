import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, CreditCard, Eye, GraduationCap, MessagesSquare, RotateCcw, ShieldCheck, Star } from "lucide-react";
import { Link } from "react-router-dom";
import { AutoProgress, AutoToggle } from "@/components/landing/AutoRotateControls";
import { CreateCta } from "@/components/landing/CreateCta";
import { PricingRibbons } from "@/components/landing/PricingRibbons";
import { Reveal } from "@/components/landing/Reveal";
import { SingleCreditsOffer } from "@/components/landing/SingleCreditsOffer";
import { Button } from "@/components/ui/button";
import { useAutoRotate } from "@/components/landing/useAutoRotate";
import { cn } from "@/lib/utils";
import {
  ENTERPRISE_CONTACT_PATH, ENTERPRISE_PRICE_LABEL, FAMILY_AUDIENCE, FAMILY_BADGES, FAMILY_FEATURES, FAMILY_NAMES, PLAN_MONTHLY_CREDITS,
  PLAN_PRICE_CENTS, SINGLE_PURCHASE_CREDITS, checkoutUrlFor, cycleDiscountLabel, cycleDiscountPct, cycleSavings, formatBRL, maxDecks, MIN_DECK_LABEL,
  monthlyEquivalent, planFor, type BillingCycle, type SubscriptionFamily, type SubscriptionPlan,
} from "@/lib/cakto";
import { trackEvent } from "@/lib/analytics";

const GUARANTEES = [
  { icon: Eye, title: "Custo à vista", text: "O total em créditos aparece antes de cada criação." },
  { icon: RotateCcw, title: "Falhou, voltou", text: "Se a criação falhar por um problema nosso, os créditos são devolvidos." },
  { icon: ShieldCheck, title: "7 dias para desistir", text: "Reembolso integral, contado a partir da compra." },
  { icon: CreditCard, title: "Pagamento na Cakto", text: "Os dados do cartão não passam pelo SlideAI." },
];

/** Apresentações que a compra avulsa rende, como divulgado no card dela (500 → até 10). */
const SINGLE_PURCHASE_DECKS = maxDecks(SINGLE_PURCHASE_CREDITS);

const CYCLES: { id: BillingCycle; label: string; period: string }[] = [
  { id: "mensal", label: "Mensal", period: "por mês" },
  { id: "trimestral", label: "Trimestral", period: "por trimestre" },
  { id: "anual", label: "Anual", period: "por ano" },
];

/** Tempo de cada período na troca automática. */
const ROTATE_MS = 7000;

/** Preço que rola dígito a dígito na troca de período. O texto fica inteiro para leitores e buscadores. */
const RollingValue = ({ value }: { value: string }) => (
  <span key={value} className="font-display text-[2.75rem] font-extrabold leading-none tracking-tight xl:text-5xl">
    <span className="sr-only">{value}</span>
    <span aria-hidden className="inline-flex">
      {[...value].map((char, i) => <span key={i} data-char={char} className="roll-char" style={{ "--i": i } as CSSProperties} />)}
    </span>
  </span>
);

const Price = ({ value, period, strong }: { value: string; period?: string; strong?: boolean }) => (
  <p className="flex flex-wrap items-baseline gap-x-1.5">
    <span className={cn("text-lg font-semibold", strong ? "text-white" : "text-muted-foreground")}>R$</span>
    <RollingValue value={value} />
    {period && <span className={cn("text-[15px]", strong ? "text-white" : "text-muted-foreground")}>{period}</span>}
  </p>
);

/**
 * Apresentações por mês divulgadas: a cota mensal na mesma proporção da compra
 * avulsa (500 créditos → até 10), sem contar bônus. EDU 1.000 → 20; PRO 2.000 → 40.
 */
const monthlyDecks = (plan: SubscriptionPlan) =>
  Math.floor((PLAN_MONTHLY_CREDITS[plan] * SINGLE_PURCHASE_DECKS) / SINGLE_PURCHASE_CREDITS);

/** Uma telinha por apresentação do mês: a diferença de volume se vê antes de ler. */
const DeckMeter = ({ count, strong, open }: { count: number; strong?: boolean; open?: boolean }) => (
  <span aria-hidden className={cn("mt-2.5 grid grid-cols-[repeat(20,minmax(0,1fr))] gap-[3px]", open && "deck-meter-open")}>
    {Array.from({ length: count }, (_, i) => (
      <span key={i} className="pop" style={{ "--pop-index": i / 4 } as CSSProperties}>
        <span className={cn("deck-tile block aspect-[16/11] rounded-[2px]", strong ? "bg-[hsl(42_100%_62%)]" : "bg-primary")} style={{ "--i": i } as CSSProperties} />
      </span>
    ))}
  </span>
);

/** Confete curto quando o desconto do período aparece. */
const Burst = () => (
  <span aria-hidden className="burst">{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</span>
);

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
    <div key={cycle} className="relative">
    <Burst />
    <Strip className={cn("deal-pop cta-shine text-foreground max-[359px]:gap-2 max-[359px]:px-3 lg:max-xl:gap-2 lg:max-xl:px-3", strong ? "bg-[hsl(42_100%_62%)]" : "bg-[hsl(42_100%_62%/0.55)]")}>
      <span className="font-display text-[2rem] font-extrabold leading-none tracking-tight max-[359px]:text-2xl sm:text-4xl lg:max-xl:text-2xl">-{cycleDiscountPct(plan)}%</span>
      <span>
        <strong className="block whitespace-nowrap text-[15px] font-bold sm:text-base">Economize R${"\u00a0"}{cycleSavings(plan)}</strong>
        em relação ao mensal
      </span>
    </Strip>
    </div>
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
  /** Selo sobre a borda de cima. */
  badge?: { text: string; icon: ReactNode; className: string };
  accent?: boolean;
  index: number;
  className?: string;
}

const PlanCard = ({ name, description, price, deal, volume, cta, features, strong, badge, accent, index, className }: PlanCardProps) => (
  <Reveal index={index} className={cn("h-full", strong && "lg:-my-4 lg:h-[calc(100%+2rem)]", className)}>
    <div className="lift relative isolate h-full rounded-3xl">
    {strong && <span aria-hidden className="pro-ring" />}
    {badge && (
      <div className={cn("absolute left-1/2 top-0 z-10 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-bold leading-none shadow-md sm:px-3.5 lg:max-xl:px-2.5 xl:text-sm", badge.className)}>
        {badge.icon}{badge.text}
      </div>
    )}
    <article className={cn(
      "flex h-full flex-col rounded-3xl p-5 pt-8 sm:p-8 sm:pt-9",
      strong ? "bg-primary text-primary-foreground shadow-elegant lg:py-[3.25rem]" : accent ? "border-2 border-[hsl(42_100%_62%)] bg-card" : "border-2 border-border bg-card",
    )}>
      <h3 className="font-display text-2xl font-bold">Plano {name}</h3>
      <p className={cn("mt-1 text-[15px] leading-relaxed sm:mt-2 lg:min-h-[4.5rem] xl:min-h-[3.25rem]", strong ? "text-white" : "text-muted-foreground")}>{description}</p>
      <div className="mt-3 sm:mt-5 lg:min-h-[7rem] xl:min-h-[5.5rem]">{price}</div>
      <div className="mt-3 lg:mt-4">{deal}</div>
      <div className={cn("mt-3 flex flex-col justify-center rounded-2xl px-4 py-3 lg:mt-4 lg:min-h-[10.25rem]", strong ? "bg-[hsl(250_80%_20%/0.28)]" : "bg-secondary")}>{volume}</div>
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
    </div>
  </Reveal>
);

/** Cartão de assinatura (EDU ou PRO): tudo vem da tabela de planos. */
const SubscriptionCard = ({ family, cycle, period, ...card }: {
  family: SubscriptionFamily; cycle: BillingCycle; period: string;
} & Pick<PlanCardProps, "strong" | "badge" | "accent" | "index" | "className">) => {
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
        <DeckMeter count={monthlyDecks(plan)} strong={strong} />
        <p className={cn("mt-2 text-[15px] font-medium", sub)}>Até {monthlyDecks(plan)} apresentações por mês</p>
        <p className={cn("mt-1 text-[15px]", sub)}>De {MIN_DECK_LABEL}. Os créditos renovam todo mês, sem acumular.</p>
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
  const off: Partial<Record<BillingCycle, string>> = {
    trimestral: cycleDiscountLabel("trimestral"),
    anual: cycleDiscountLabel("anual"),
  };

  return (
    <section id="pricing" className="bg-secondary pb-12 pt-4 sm:pb-20 lg:pb-28 lg:pt-8">
      <PricingRibbons />
      <div className="container mx-auto px-5 pt-6 sm:px-6 sm:pt-8 lg:pt-10">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">Um plano para cada <span className="mark">ritmo de criação</span></h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:mt-4 sm:text-lg">
            Do trabalho da faculdade às aulas da semana e à escola inteira. Escolha pelo quanto você cria.
          </p>
        </Reveal>

        <div {...auto.guard}>
        <div ref={toggle} className="mt-5 sm:mt-8 flex items-center justify-center gap-2">
          <div role="group" aria-label="Período da assinatura" className="grid min-w-0 flex-1 grid-cols-3 rounded-2xl bg-card p-1.5 shadow-sm sm:max-w-[34rem]">
            {CYCLES.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-pressed={cycle === c.id}
                onClick={() => { auto.stop(); setCycle(c.id); }}
                className={cn(
                  "press relative flex h-[4.25rem] flex-col items-center justify-center gap-1 rounded-xl text-[15px] font-semibold leading-tight transition-colors max-[359px]:text-[13px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:h-14 sm:flex-row sm:gap-2 sm:text-base",
                  cycle === c.id ? "text-primary-foreground" : "text-foreground/75 hover:text-foreground",
                )}
              >
                {cycle === c.id && (
                  <motion.span layoutId="billing-cycle" aria-hidden className="absolute inset-0 rounded-xl bg-primary" transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} />
                )}
                <span className="relative">{c.label}</span>
                {off[c.id] && <span className="relative rounded-md bg-[hsl(42_100%_62%)] px-1.5 py-0.5 text-[13px] font-bold leading-none text-foreground sm:py-1">{off[c.id]!.startsWith("até") ? off[c.id] : `-${off[c.id]}`}</span>}
                {cycle === c.id && <AutoProgress key={c.id} auto={auto} ms={ROTATE_MS} onDone={() => setCycle(next)} className="inset-x-3 bottom-1 bg-primary-foreground" />}
              </button>
            ))}
          </div>
          <AutoToggle auto={auto} what="do período" />
        </div>

        <div className="mx-auto mt-9 grid max-w-xl grid-cols-[minmax(0,1fr)] gap-9 lg:mt-16 lg:max-w-none lg:grid-cols-3 lg:items-stretch lg:gap-6">
          <SubscriptionCard index={0} family="edu" cycle={cycle} period={period} accent badge={{
            text: FAMILY_BADGES.edu, icon: <GraduationCap className="badge-cap h-[18px] w-[18px] shrink-0" aria-hidden />, className: "bg-[hsl(42_100%_62%)] text-foreground",
          }} />
          {/* No celular o recomendado vem primeiro, junto do seletor de período que muda o preço dele. */}
          <SubscriptionCard index={1} family="pro" cycle={cycle} period={period} strong className="max-lg:order-first" badge={{
            text: FAMILY_BADGES.pro, icon: <Star className="badge-star h-4 w-4 shrink-0 fill-current" aria-hidden />, className: "bg-white text-[hsl(var(--primary-deep))]",
          }} />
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
              <DeckMeter count={40} open />
              <p className="mt-2 text-[15px] font-medium text-foreground/75">Cota mensal definida no contrato</p>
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

        <SingleCreditsOffer />

        <Reveal className="mt-10 lg:mt-16">
        <ul className="grid grid-cols-2 gap-x-5 gap-y-6 sm:gap-x-8 lg:grid-cols-4">
          {GUARANTEES.map((g, i) => (
            <li key={g.title} style={{ "--pop-index": i } as CSSProperties} className="pop flex flex-col gap-2 sm:flex-row sm:gap-3.5">
              <g.icon className="mt-0.5 h-6 w-6 shrink-0 text-primary" aria-hidden />
              <div>
                <p className="font-display text-base font-bold">{g.title}</p>
                <p className="mt-0.5 text-[15px] leading-relaxed text-muted-foreground">{g.text}</p>
              </div>
            </li>
          ))}
        </ul>
        </Reveal>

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
