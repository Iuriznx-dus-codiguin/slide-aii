import { Check, Sparkles } from "lucide-react";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { HERO_EXAMPLES, useHeroDemo } from "@/components/landing/useHeroDemo";
import { PLAN_PRICES } from "@/lib/cakto";

/**
 * Selo do modelo de IA no topo. É uma afirmação ao consumidor: precisa bater
 * com o modelo que gera o conteúdo (TEXT_STAGES em
 * supabase/functions/_shared/modelRegistry.ts).
 */
const MODEL_BADGE = "Powered By ChatGPT Astra 6.3";

const REASSURANCE = [
  `A partir de ${PLAN_PRICES.single}, sem assinatura`,
  "Você vê o custo antes de pagar",
  "7 dias para desistir",
];

/** Temas prontos para quem só quer experimentar: um clique preenche a caixa. */
const SUGGESTIONS = ["Fotossíntese", "Revolução Francesa"];

/** Separadores que só leitores de tela e buscadores leem: a frase fica completa no HTML. */
const JOIN = [", ", " ou ", ""];

/**
 * Topo da home. Textos sem animação de entrada: a página chega pré-renderizada
 * (scripts/prerender.ts) e o título é o maior elemento da primeira tela (LCP).
 * Depois de carregar, o fim do título, a caixa do tema e a demonstração trocam
 * juntos entre aula, negócio e TCC.
 */
export const Hero = () => {
  const demo = useHeroDemo();

  return (
    <section ref={demo.root} className="relative overflow-hidden pt-20 lg:pt-24">
      <div className="container relative mx-auto px-5 sm:px-6">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
          <div className="lg:pb-14">
            <p className="badge-shine inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-4 py-1.5 text-sm font-semibold text-[hsl(var(--primary-deep))]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {MODEL_BADGE}
            </p>
            <h1 className="mt-4 font-display text-[clamp(2rem,10vw,2.5rem)] font-extrabold leading-[1.08] sm:text-[3.25rem] lg:text-5xl xl:text-[3.5rem]">
              Digite o tema e a IA cria a apresentação{" "}
              <span className="grid text-primary">
                {HERO_EXAMPLES.map((e, i) => (
                  <span key={e.tab} data-on={i === demo.example} className="phrase col-start-1 row-start-1 justify-self-start whitespace-nowrap">
                    <span className="phrase-mark">{e.phrase}</span>
                    <span className="sr-only">{JOIN[i]}</span>
                  </span>
                ))}
              </span>
            </h1>
            <p className="mt-3 max-w-[36rem] sm:mt-4 text-[17px] leading-relaxed text-muted-foreground sm:text-lg">
              O SlideAI é para estudantes, professores e quem apresenta no trabalho: de 5 a 20
              slides<span className="max-sm:hidden"> com roteiro, imagens e gráficos</span> em cerca de um minuto.
            </p>
            <div className="mt-5 sm:mt-6">
              <ThemeForm location="topo" label="Sobre o que é a sua apresentação?" example={demo.typed} suggestions={SUGGESTIONS} />
            </div>
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-foreground/80 sm:mt-5">
              {REASSURANCE.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-primary" strokeWidth={3} aria-hidden /> {item}
                </li>
              ))}
            </ul>
          </div>

          {/* Campo violeta da marca: faixa inteira no celular, bloco que sangra à direita no computador. */}
          <div className="relative -mx-5 px-5 pb-8 pt-6 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0 lg:pb-14 lg:pt-12">
            <div aria-hidden className="absolute inset-0 overflow-hidden bg-primary lg:-left-10 lg:right-[calc(50%-50vw)] lg:rounded-bl-[3rem] lg:rounded-tl-[3rem]">
              <div className="float-a absolute -right-24 -top-28 h-80 w-[34rem] rounded-[2.5rem] border-2 border-white/15" />
              <div className="float-b absolute -right-10 -top-10 h-80 w-[34rem] rounded-[2.5rem] border-2 border-white/15" />
              <div className="float-c absolute -bottom-40 -left-20 h-80 w-[34rem] rounded-[2.5rem] bg-white/5" />
            </div>
            <div className="relative">
              <HeroDemo demo={demo} />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
