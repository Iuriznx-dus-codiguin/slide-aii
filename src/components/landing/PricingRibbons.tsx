import { Sparkle } from "lucide-react";
import { IDEA_ITEMS, OFFER_ITEMS } from "@/components/landing/pricingOffers";
import { cn } from "@/lib/utils";

const Tape = ({ items, className, decorative }: { items: readonly string[]; className: string; decorative?: boolean }) => (
  <div className={cn("tape font-display", className)} aria-hidden={decorative || undefined}>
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
 * Movimento contínuo em CSS, independente do ponteiro e do relógio das abas.
 * Rola também com "reduzir movimento" ligado (só as estrelas param): veja landing.css.
 */
export const PricingRibbons = () => {
  return (
    <div className="tapes relative">
      <Tape items={IDEA_ITEMS} decorative className="tape-back bg-primary text-primary-foreground" />
      <Tape items={OFFER_ITEMS} className="tape-front bg-[hsl(42_100%_62%)] text-foreground" />
    </div>
  );
};
