import { useRef, useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { HeroStage } from "@/components/landing/HeroStage";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { COVER_TYPES } from "@/components/landing/screens";
import { useHeroScroll } from "@/components/landing/useHeroScroll";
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

/** Textos que acompanham a rolagem no computador, um por ato. */
const ACTS = [
  { title: "Modelo Original", text: "O visual do SlideAI, com brilho suave e as cores do seu assunto." },
  { title: "Modelo Estúdio", text: "Um visual próprio para cada tipo de apresentação." },
  { title: "Qual é o tema da sua?", text: "Escreva o título. A capa e os slides são com a IA." },
];

/**
 * Topo da home: a Zuzu apresenta, a caixa do tema é o púlpito e as capas se
 * abrem como as asas dela. Textos sem animação de entrada: a página chega
 * pré-renderizada (scripts/prerender.ts) e o título é o maior elemento da
 * primeira tela (LCP). No computador, o topo fica preso enquanto a rolagem
 * conta a história das capas (heroScene.ts).
 */
export const Hero = () => {
  const root = useRef<HTMLElement>(null);
  const [writing, setWriting] = useState(false);
  const extras = useHeroScroll(root);

  return (
    <section ref={root} className="hero">
      <div className="hero-pin pt-16 lg:px-4 lg:pb-4 lg:pt-20">
        <div className="hero-field relative overflow-hidden rounded-t-[2rem] px-5 pb-9 pt-5 text-center sm:px-6 sm:pt-7 lg:rounded-[2.5rem]">
          <div aria-hidden className="hero-night" />
          <div aria-hidden className="hero-dawn" />

          <div className="hero-copy relative">
            <p className="hero-badge badge-shine inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold">
              <Sparkles className="h-3.5 w-3.5" aria-hidden />
              {MODEL_BADGE}
            </p>
            <h1 className="hero-title mx-auto mt-3 font-display font-extrabold leading-[1.08]">
              Digite o tema e a IA cria a apresentação{" "}
              <span className="hero-mark block max-sm:mt-1">da sua aula, do seu negócio ou do seu TCC</span>
            </h1>
            <p className="mx-auto mt-2.5 max-w-[23rem] text-base font-medium leading-snug sm:max-w-[40rem] sm:text-lg lg:max-w-none 2xl:text-xl">
              De 5 a 20 slides<span className="max-sm:hidden"> com roteiro, imagens e gráficos</span> em cerca de um minuto,
              para estudantes, professores e equipes.
            </p>
          </div>

          <div className="hero-acts">
            {ACTS.map((act) => (
              <div key={act.title} className="hero-act">
                <p className="font-display text-[clamp(1.75rem,5.6vh,3.75rem)] font-extrabold leading-tight tracking-tight">{act.title}</p>
                <p className="mt-1 text-lg font-medium 2xl:text-xl">{act.text}</p>
              </div>
            ))}
            <ul aria-hidden className="hero-types">{COVER_TYPES.map((type) => <li key={type}>{type}</li>)}</ul>
          </div>

          <HeroStage extras={extras} attentive={writing} />

          <div className="hero-box relative z-10 mx-auto max-w-[47rem] 2xl:max-w-[54rem]" onFocus={() => setWriting(true)} onBlur={() => setWriting(false)}>
            <ThemeForm location="topo" label="Sobre o que é a sua apresentação?" example="Por que o céu é azul?" wide />
          </div>

          <ul className="hero-notes relative mt-6 hidden justify-center gap-x-6 text-sm font-semibold md:flex">
            {REASSURANCE.map((item) => (
              <li key={item} className="flex items-center gap-1.5">
                <Check className="h-4 w-4 shrink-0" strokeWidth={3} aria-hidden /> {item}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};
