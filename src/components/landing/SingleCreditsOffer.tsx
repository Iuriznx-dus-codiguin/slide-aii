import type { CSSProperties } from "react";
import { Check, Sparkles } from "lucide-react";
import { CreateCta } from "@/components/landing/CreateCta";
import { Reveal } from "@/components/landing/Reveal";
import { PLAN_PRICE_CENTS, SINGLE_PURCHASE_CREDITS, MIN_DECK_LABEL, formatBRL, maxDecks } from "@/lib/cakto";
import { SINGLE_HOSTING_MONTHS } from "@/lib/hosting";

const DECKS = maxDecks(SINGLE_PURCHASE_CREDITS);

const FACTS = [
  `${SINGLE_PURCHASE_CREDITS} créditos que não expiram`,
  `Até ${DECKS} apresentações de ${MIN_DECK_LABEL}`,
  "Sem mensalidade nem renovação",
  `Cada apresentação fica ${SINGLE_HOSTING_MONTHS} meses no ar`,
];

/** Quantas telinhas saem da moeda: é ilustração, não a conta de apresentações. */
const SCENE_SLIDES = 3;

/** A moeda vira apresentações, em desenho. */
const CreditScene = () => (
  <div aria-hidden className="credit-scene relative mx-auto h-36 w-60 shrink-0 lg:h-44 lg:max-xl:-mr-2">
    {Array.from({ length: SCENE_SLIDES }, (_, i) => (
      <span key={i} className="credit-slide pop" style={{ "--i": i, "--pop-index": i + 2 } as CSSProperties}>
        <span className="credit-slide-face">
          <span className="h-1.5 w-3/5 rounded-full bg-primary" />
          <span className="h-1 w-4/5 rounded-full bg-foreground/15" />
          <span className="mt-auto flex items-end gap-1">
            {[40, 70, 55, 90].map((h) => <span key={h} className="w-2 rounded-sm bg-[hsl(42_100%_62%)]" style={{ height: `${(h * (i + 2)) / 400}rem` }} />)}
          </span>
        </span>
      </span>
    ))}
    <span className="credit-coin">
      <span className="credit-coin-face">{SINGLE_PURCHASE_CREDITS}</span>
      <span className="credit-coin-face credit-coin-back"><Sparkles className="h-7 w-7" /></span>
    </span>
  </div>
);

/** Porta de entrada sem assinatura: um bilhete, para não disputar com os três planos. */
export const SingleCreditsOffer = () => (
  <Reveal className="mx-auto mt-10 max-w-xl lg:mt-16 lg:max-w-none">
    <div className="ticket lift flex flex-col rounded-3xl bg-card shadow-md lg:flex-row lg:items-stretch">
      <div className="flex min-w-0 flex-1 flex-col gap-5 p-6 sm:p-8 lg:flex-row lg:items-center lg:gap-8">
        <CreditScene />
        <div className="min-w-0">
          <h3 className="font-display text-2xl font-bold leading-tight sm:text-[1.75rem]">Não quer começar com uma assinatura?</h3>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">
            Experimente com créditos avulsos. Você paga uma vez, cria no seu tempo e só assina se gostar.
          </p>
          <ul className="mt-4 grid gap-x-6 gap-y-2 text-[15px] sm:grid-cols-2 lg:max-xl:grid-cols-1">
            {FACTS.map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <Check className="mt-0.5 h-[18px] w-[18px] shrink-0 text-primary" strokeWidth={3} aria-hidden />{f}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="ticket-stub flex flex-col items-center justify-center rounded-b-3xl bg-[hsl(42_100%_62%)] p-6 text-center text-foreground sm:p-8 lg:w-72 lg:shrink-0 xl:w-80 lg:rounded-b-none lg:rounded-r-3xl">
        <p className="text-[15px] font-semibold">Pagamento único</p>
        <p className="mt-1 flex items-baseline gap-1.5">
          <span className="text-lg font-semibold">R$</span>
          <span className="font-display text-5xl font-extrabold leading-none tracking-tight">{formatBRL(PLAN_PRICE_CENTS.single)}</span>
        </p>
        <CreateCta to="/gerar?planos=1" location="plano_avulso" size="lg" className="mt-5 w-full px-5">Comprar {SINGLE_PURCHASE_CREDITS} créditos</CreateCta>
      </div>
    </div>
  </Reveal>
);
