import { Reveal } from "@/components/landing/Reveal";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { PLAN_PRICES } from "@/lib/cakto";

/** Fechamento: a mesma ação do topo, já com o campo do tema. */
export const CTA = () => (
  <section className="pb-16 sm:pb-20 lg:pb-28">
    <div className="mx-auto max-w-[1280px] sm:px-6">
      <Reveal>
        <div className="relative overflow-hidden bg-primary px-5 py-14 text-primary-foreground sm:rounded-[2.5rem] sm:px-10 lg:px-16 lg:py-20">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -right-32 -top-24 h-80 w-[34rem] rotate-[-14deg] rounded-[2.5rem] border-2 border-white/15" />
            <div className="absolute -right-20 -top-6 h-80 w-[34rem] rotate-[-8deg] rounded-[2.5rem] border-2 border-white/15" />
          </div>
          <div className="relative max-w-2xl">
            <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">Qual é o tema da sua próxima apresentação?</h2>
            <p className="mt-4 text-lg leading-relaxed text-white">
              Escreva abaixo e continue de onde parou depois de entrar. A partir de {PLAN_PRICES.single}, sem assinatura.
            </p>
            <div className="mt-8">
              <ThemeForm location="final" label="Tema da apresentação" onBrand />
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  </section>
);
