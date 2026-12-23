import { Reveal } from "@/components/landing/Reveal";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { EXAMPLE_SLIDES } from "@/components/landing/screens";
import { SlideFan } from "@/components/landing/SlideFan";
import { PLAN_PRICES } from "@/lib/cakto";

/** Fechamento: a mesma ação do topo, já com o campo do tema. */
export const CTA = () => (
  <section className="sm:pb-20 lg:pb-28">
    <div className="mx-auto max-w-[1280px] sm:px-6">
      <Reveal>
        <div className="relative overflow-hidden bg-primary px-5 py-10 sm:py-14 text-primary-foreground sm:rounded-[2.5rem] sm:px-10 lg:px-16 lg:py-20">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="float-a absolute -right-32 -top-24 h-80 w-[34rem] rounded-[2.5rem] border-2 border-white/15" />
            <div className="float-b absolute -right-20 -top-6 h-80 w-[34rem] rounded-[2.5rem] border-2 border-white/15" />
          </div>
          <div className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div>
              <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">Qual é o tema da sua próxima apresentação?</h2>
              <p className="mt-3 text-base leading-relaxed text-white sm:mt-4 sm:text-lg">
                <span className="max-sm:hidden">Escreva abaixo e continue de onde parou depois de entrar. </span>A partir de{" "}
                <span className="whitespace-nowrap">{PLAN_PRICES.single}</span>, sem assinatura.
              </p>
              <div className="mt-5 sm:mt-8">
                <ThemeForm location="final" label="Tema da apresentação" />
              </div>
            </div>
            <SlideFan slides={[EXAMPLE_SLIDES.cafeDoBairro[2], EXAMPLE_SLIDES.defesaTcc[2], EXAMPLE_SLIDES.sistemaSolar[0]]} className="hidden lg:block" />
          </div>
        </div>
      </Reveal>
    </div>
  </section>
);
