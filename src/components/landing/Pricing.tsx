import { useRef, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import { Check, CreditCard, Eye, RotateCcw, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { AutoProgress, AutoToggle } from "@/components/landing/AutoRotateControls";
import { CreateCta } from "@/components/landing/CreateCta";
import { Reveal } from "@/components/landing/Reveal";
import { useAutoRotate } from "@/components/landing/useAutoRotate";
import { cn } from "@/lib/utils";
import {
  MAX_USAGE_MULTIPLIER, PLAN_MONTHLY_CREDITS, PLAN_PREVIOUS_PRICE_CENTS, PLAN_PRICE_CENTS, SINGLE_PURCHASE_CREDITS,
  cycleDiscountPct, cycleSavings, estimatedDecks, formatBRL, maxPlanFor, monthlyEquivalent, previousPriceDiscountPct, proPlanFor,
  type BillingCycle, type PaidPlan,
} from "@/lib/cakto";
import { SINGLE_HOSTING_MONTHS } from "@/lib/hosting";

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

/** Tempo de cada período na troca automática. */
const ROTATE_MS = 7000;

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
        <span className={cn("rounded-md px-1.5 py-0.5 text-[13px] font-bold", strong ? "bg-white text-[hsl(var(--primary-deep))]" : "bg-primary/10 text-[hsl(var(--primary-deep))]")}>-{cut}%</span>
      )}
    </p>
  );
};

/** Faixa logo abaixo do preço: neutra por padrão, amarela quando há desconto do período. */
const Strip = ({ children, className }: { children: ReactNode; className: string }) => (
  <div className={cn("flex items-center gap-3 rounded-2xl px-4 py-2.5 lg:min-h-[4.5rem] text-[15px] leading-snug", className)}>{children}</div>
);

/** Desconto do trimestral e do anual em relação a pagar o mensal pelo mesmo tempo. */
const CycleDeal = ({ plan, cycle, strong }: { plan: PaidPlan; cycle: BillingCycle; strong?: boolean }) => {
  if (cycle === "mensal") {
    return (
      <Strip className={strong ? "border border-white/35 text-white" : "border border-border text-muted-foreground"}>
        No anual, o mesmo plano sai {cycleDiscountPct("anual", "anual")}% mais barato.
      </Strip>
    );
  }
  return (
    // key: a faixa entra de novo a cada troca de período.
    <Strip key={cycle} className="deal-pop bg-[hsl(42_100%_62%)] text-foreground">
      <span className="font-display text-[2rem] font-extrabold leading-none tracking-tight sm:text-4xl">-{cycleDiscountPct(plan, cycle)}%</span>
      <span>
        <strong className="block whitespace-nowrap text-[15px] font-bold sm:text-base">Economize R${"\u00a0"}{cycleSavings(plan, cycle)}</strong>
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
  /** Quanto rende: a única diferença entre os planos. */
  volume: ReactNode;
  cta: ReactNode;
  strong?: boolean;
  badge?: string;
  index: number;
  className?: string;
}

const PlanCard = ({ name, description, price, deal, volume, cta, strong, badge, index, className }: PlanCardProps) => (
  <Reveal index={index} className={cn("h-full", strong && "lg:-my-4 lg:h-[calc(100%+2rem)]", className)}>
    <article className={cn(
      "lift flex h-full flex-col rounded-3xl p-5 sm:p-8",
      strong ? "bg-primary text-primary-foreground shadow-elegant lg:py-12" : "border border-border bg-card",
    )}>
      <div className="flex min-h-8 items-center justify-between gap-3">
        <h3 className="font-display text-2xl font-bold">{name}</h3>
        {badge && <span className="rounded-lg bg-white px-2.5 py-1 text-[13px] font-bold text-[hsl(var(--primary-deep))]">{badge}</span>}
      </div>
      <p className={cn("mt-1 text-[15px] leading-relaxed sm:mt-2 lg:min-h-[4.5rem] xl:min-h-[3.25rem]", strong ? "text-white" : "text-muted-foreground")}>{description}</p>
      <div className="mt-3 sm:mt-5 lg:min-h-[7rem]">{price}</div>
      <div className="mt-3 lg:mt-4">{deal}</div>
      <div className={cn("mt-3 flex flex-col justify-center rounded-2xl px-4 py-3 lg:mt-4 lg:min-h-[7.75rem]", strong ? "bg-[hsl(250_80%_20%/0.28)]" : "bg-secondary")}>{volume}</div>
      <div className="mt-4 lg:mt-6">{cta}</div>
      {/* Iguais em todos: em telas menores aparecem uma vez só, depois dos cartões. */}
      <ul className={cn("mt-6 hidden space-y-3 border-t pt-6 text-[15px] lg:block", strong ? "border-white/25" : "border-border")}>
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
  const toggle = useRef<HTMLDivElement>(null);
  // Só troca com o seletor de período na tela: o preço nunca muda sem a pessoa ver por quê.
  const auto = useAutoRotate(toggle, { margin: "-64px 0px 0px 0px", threshold: 0.9 });
  const next = CYCLES[(CYCLES.findIndex((c) => c.id === cycle) + 1) % CYCLES.length].id;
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
    <section id="pricing" className="bg-secondary py-12 sm:py-20 lg:py-28">
      <div className="container mx-auto px-5 sm:px-6">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">Pague uma vez ou assine</h2>
          <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:mt-4 sm:text-lg">
            Todos os planos têm os mesmos recursos. Muda só quanto você cria.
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
          <PlanCard
            index={0}
            name="Pagamento único"
            description="Para uma entrega pontual, sem assinatura."
            price={<>
              <p className="h-6 text-[15px] text-muted-foreground max-lg:hidden">uma vez só</p>
              <div className="mt-1"><Price value={formatBRL(PLAN_PRICE_CENTS.single)} /></div>
              <p className="mt-1.5 h-6 text-[15px] font-medium text-muted-foreground lg:mt-2">Sem renovação</p>
            </>}
            deal={<Strip className="border border-border text-muted-foreground">Cada apresentação fica {SINGLE_HOSTING_MONTHS} meses no ar.</Strip>}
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
            // No celular o recomendado vem primeiro, junto do seletor de período que muda o preço dele.
            className="max-lg:order-first"
            badge="Recomendado"
            name="Plano PRO"
            description="Para quem cria todo mês e quer pagar menos por apresentação."
            price={<>
              <PreviousPrice plan={proId} strong />
              <div className="mt-1"><Price value={formatBRL(PLAN_PRICE_CENTS[proId])} period={period} strong /></div>
              <p className="mt-2 h-6 text-[15px] font-medium text-white">
                {cycle === "mensal" ? "Cancele quando quiser" : <>Equivalente a R$ {monthlyEquivalent(proId, cycle)}/mês</>}
              </p>
            </>}
            deal={<CycleDeal plan={proId} cycle={cycle} strong />}
            volume={<>
              <p className="font-display text-lg font-bold">≈ {monthlyDecks} apresentações por mês</p>
              <p className="mt-1 text-[15px] text-white">{PLAN_MONTHLY_CREDITS[proId].toLocaleString("pt-BR")} créditos por mês</p>
              <p className="mt-1 text-[15px] text-white">Renovam todo mês, sem acumular</p>
            </>}
            cta={<CreateCta to="/gerar?planos=1" location="plano_pro" size="xl" arrow={false} className="w-full bg-white px-4 text-[hsl(var(--primary-deep))] hover:bg-white/90">Assinar PRO {cycle}</CreateCta>}
          />

          <PlanCard
            index={2}
            name="Plano MAX"
            description={<>Para quem cria muito, toda semana. Vale a <Link to="/termos#uso-justo" className="underline underline-offset-2 hover:text-foreground">política de uso justo</Link>.</>}
            price={<>
              <PreviousPrice plan={maxId} />
              <div className="mt-1"><Price value={formatBRL(PLAN_PRICE_CENTS[maxId])} period={period} /></div>
              <p className="mt-2 h-6 text-[15px] font-medium text-muted-foreground">
                {cycle === "mensal" ? "Cancele quando quiser" : <>Equivalente a R$ {monthlyEquivalent(maxId, cycle)}/mês</>}
              </p>
            </>}
            deal={<CycleDeal plan={maxId} cycle={cycle} />}
            volume={<p className="font-display text-xl font-bold leading-snug">Até {MAX_USAGE_MULTIPLIER}x mais uso que o plano PRO</p>}
            cta={<CreateCta to="/gerar?planos=1" location="plano_max" variant="outline" size="xl" arrow={false} className="w-full border-2 border-primary/40 px-4 text-[hsl(var(--primary-deep))]">Assinar MAX {cycle}</CreateCta>}
          />
        </div>

        </div>

        <div className="mx-auto mt-4 max-w-xl rounded-3xl border border-border p-5 lg:hidden">
          <h3 className="font-display text-lg font-bold">Incluso em todos os planos</h3>
          <ul className="mt-3 space-y-2.5 text-[15px]">
            {SHARED_BENEFITS.map((f) => (
              <li key={f} className="flex items-center gap-3">
                <Check className="h-[18px] w-[18px] shrink-0 text-primary" strokeWidth={3} aria-hidden /> {f}
              </li>
            ))}
          </ul>
        </div>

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
