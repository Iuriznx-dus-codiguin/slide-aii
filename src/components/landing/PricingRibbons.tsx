import { useRef } from "react";
import { Pause, Play, Sparkle } from "lucide-react";
import { useAutoRotate } from "@/components/landing/useAutoRotate";
import { IDEA_ITEMS, OFFER_ITEMS } from "@/components/landing/pricingOffers";
import { cn } from "@/lib/utils";

const Tape = ({ items, running, className, decorative }: { items: readonly string[]; running: boolean; className: string; decorative?: boolean }) => (
  <div className={cn("tape font-display", className)} data-running={running} aria-hidden={decorative || undefined}>
    <div className="tape-track">
      {/* A segunda cópia emenda o fim no começo; só a primeira é lida. */}
      {[false, true].map((copy) => (
        <ul key={String(copy)} className="tape-group" aria-hidden={copy || undefined}>
          {items.map((item) => (
            <li key={item} className="flex items-center gap-5 whitespace-nowrap sm:gap-7">
              <span>{item}</span>
              <Sparkle className="tape-star h-4 w-4 shrink-0 fill-current sm:h-5 sm:w-5" aria-hidden />
            </li>
          ))}
        </ul>
      ))}
    </div>
  </div>
);

/**
 * Letreiros na abertura dos planos: ofertas em cima, ideias do que criar embaixo.
 * O botão de pausa vale para todo enfeite contínuo da seção (landing.css, WCAG 2.2.2).
 */
export const PricingRibbons = () => {
  const ref = useRef<HTMLDivElement>(null);
  // Mesmo relógio das abas: para fora da tela, sob o ponteiro e com "reduzir movimento".
  const auto = useAutoRotate(ref);
  return (
    <div ref={ref} {...auto.guard} className="tapes relative" data-still={!auto.enabled}>
      <Tape items={IDEA_ITEMS} running={auto.running} decorative className="tape-back bg-primary text-primary-foreground" />
      <Tape items={OFFER_ITEMS} running={auto.running} className="tape-front bg-[hsl(42_100%_62%)] text-foreground" />
      {auto.available && (
        <button
          type="button"
          onClick={auto.toggle}
          aria-label={auto.enabled ? "Pausar animações dos planos" : "Retomar animações dos planos"}
          className="press absolute right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-xl bg-card text-foreground shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:right-6"
        >
          {auto.enabled ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
        </button>
      )}
    </div>
  );
};
