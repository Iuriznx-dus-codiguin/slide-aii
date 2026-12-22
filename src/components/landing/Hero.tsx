import { Check } from "lucide-react";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { PLAN_PRICES } from "@/lib/cakto";

const REASSURANCE = [
  `A partir de ${PLAN_PRICES.single}, sem assinatura`,
  "Você vê o custo antes de pagar",
  "7 dias para desistir",
];

/**
 * Topo da home. Textos sem animação de entrada: a página chega pré-renderizada
 * (scripts/prerender.ts) e o título é o maior elemento da primeira tela (LCP).
 */
export const Hero = () => (
  <section className="relative overflow-hidden pt-24 lg:pt-32">
    <div className="container relative mx-auto px-5 sm:px-6">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] lg:items-center lg:gap-16">
        <div className="lg:pb-16">
          <h1 className="font-display text-[2.5rem] font-extrabold leading-[1.06] sm:text-6xl lg:text-[3.5rem] xl:text-[4rem]">
            Digite o tema e a IA cria a apresentação
          </h1>
          <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-muted-foreground">
            Em cerca de um minuto você recebe de 5 a 20 slides com roteiro, imagens e gráficos. Depois é só editar,
            apresentar por link ou baixar em PowerPoint e PDF.
          </p>
          <div className="mt-8 max-w-[34rem]">
            <ThemeForm location="topo" label="Sobre o que é a sua apresentação?" />
          </div>
          <ul className="mt-5 flex flex-col gap-2 text-sm font-medium text-foreground/80 sm:flex-row sm:flex-wrap sm:gap-x-5">
            {REASSURANCE.map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={3} aria-hidden /> {item}
              </li>
            ))}
          </ul>
        </div>

        {/* Campo violeta da marca: faixa inteira no celular, bloco que sangra à direita no computador. */}
        <div className="relative -mx-5 px-5 pb-10 pt-8 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:pb-16 lg:pt-12">
          <div aria-hidden className="absolute inset-0 overflow-hidden bg-primary lg:-left-10 lg:right-[calc(50%-50vw)] lg:rounded-bl-[3rem] lg:rounded-tl-[3rem] xl:-left-14">
            <div className="absolute -right-24 -top-28 h-80 w-[34rem] rotate-[-14deg] rounded-[2.5rem] border-2 border-white/15" />
            <div className="absolute -right-10 -top-10 h-80 w-[34rem] rotate-[-8deg] rounded-[2.5rem] border-2 border-white/15" />
            <div className="absolute -bottom-40 -left-20 h-80 w-[34rem] rotate-[10deg] rounded-[2.5rem] bg-white/5" />
          </div>
          <div className="relative">
            <HeroDemo />
          </div>
        </div>
      </div>
    </div>
  </section>
);
