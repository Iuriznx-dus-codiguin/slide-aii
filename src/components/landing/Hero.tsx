import { Check, Pause, Play, Sparkles } from "lucide-react";
import { HeroStage } from "@/components/landing/HeroStage";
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

/** Separadores que só leitores de tela e buscadores leem: a frase fica completa no HTML. */
const JOIN = [", ", " ou ", ""];

/**
 * Topo da home: a Zuzu apresenta, a caixa do tema é o púlpito e os slides se
 * abrem como as asas dela. Textos sem animação de entrada: a página chega
 * pré-renderizada (scripts/prerender.ts) e o título é o maior elemento da
 * primeira tela (LCP). Depois de carregar, o fim do título, a caixa e os slides
 * trocam juntos entre aula, negócio e TCC.
 */
export const Hero = () => {
  const demo = useHeroDemo();

  return (
    <section ref={demo.root} className="pt-16 lg:px-4 lg:pt-20">
      <div className="hero-field relative overflow-hidden rounded-t-[2rem] px-5 pb-8 pt-5 text-center sm:px-6 sm:pt-7 lg:rounded-[2.5rem] lg:pb-9">
        <p className="hero-badge badge-shine inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          {MODEL_BADGE}
        </p>
        <h1 className="mx-auto mt-3 max-w-[78rem] font-display text-[clamp(1.75rem,8.5vw,2.25rem)] font-extrabold leading-[1.08] sm:text-[2.75rem] lg:text-[2.875rem] xl:text-[3.375rem] 2xl:text-[4rem]">
          Digite o tema e a IA cria a apresentação{" "}
          <span className="grid justify-items-center">
            {HERO_EXAMPLES.map((e, i) => (
              <span key={e.tab} data-on={i === demo.example} className="phrase col-start-1 row-start-1 whitespace-nowrap">
                <span className="hero-mark">{e.phrase}</span>
                <span className="sr-only">{JOIN[i]}</span>
              </span>
            ))}
          </span>
        </h1>
        <p className="mx-auto mt-2.5 max-w-[23rem] text-base font-medium leading-snug sm:max-w-[40rem] sm:text-lg lg:max-w-none">
          De 5 a 20 slides<span className="max-sm:hidden"> com roteiro, imagens e gráficos</span> em cerca de um minuto,
          para estudantes, professores e equipes.
        </p>

        <HeroStage demo={demo} />

        <div className="relative z-10 mx-auto max-w-[47rem]" onFocus={() => demo.setWriting(true)} onBlur={() => demo.setWriting(false)}>
          <ThemeForm location="topo" label="Sobre o que é a sua apresentação?" example={demo.typed} onTheme={demo.hear} wide />
        </div>

        <div role="group" aria-label="Exemplos de apresentação" className="mt-4 flex items-center justify-center gap-2">
          {HERO_EXAMPLES.map((e, i) => (
            <button key={e.tab} type="button" aria-pressed={i === demo.example} onClick={() => demo.pick(i)} className="hero-pill press h-11 rounded-full px-4 text-[15px] font-semibold sm:px-5">
              {e.tab}
            </button>
          ))}
          {!demo.reduced && (
            <button type="button" onClick={demo.toggle} aria-label={demo.auto ? "Pausar exemplos" : "Reproduzir exemplos"} className="hero-pill press inline-flex h-11 w-11 items-center justify-center rounded-full">
              {demo.auto ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            </button>
          )}
        </div>
        <ul className="mx-auto mt-4 flex w-fit gap-x-6 gap-y-1.5 text-left text-sm font-semibold max-sm:flex-col">
          {REASSURANCE.map((item) => (
            <li key={item} className="flex items-center gap-1.5">
              <Check className="h-4 w-4 shrink-0" strokeWidth={3} aria-hidden /> {item}
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[13px] font-medium">Demonstração acelerada, com apresentações de exemplo.</p>
      </div>
    </section>
  );
};
