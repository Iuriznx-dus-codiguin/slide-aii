import { useCallback, useEffect, useRef, useState } from "react";
import { EXAMPLE_SLIDES } from "@/components/landing/screens";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

/** Os três públicos do topo. `phrase` completa o título; `theme` é o que a demonstração digita. */
export const HERO_EXAMPLES = [
  { tab: "Aula", phrase: "da sua aula", theme: "Sistema Solar", slides: EXAMPLE_SLIDES.sistemaSolar },
  { tab: "Negócio", phrase: "do seu negócio", theme: "Plano de negócios de uma cafeteria", slides: EXAMPLE_SLIDES.cafeDoBairro },
  { tab: "TCC", phrase: "do seu TCC", theme: "Hábitos de estudo no ensino superior", slides: EXAMPLE_SLIDES.defesaTcc },
];
export const DEMO_SLIDES = 4;
export const DEMO_SLIDE_MS = 1350;
const TYPING_MS = 24;
const THUMB_MS = 170;
/** Espera depois do carregamento para começar: a primeira pintura vem antes. */
const START_MS = 1600;

/**
 * Demonstração do topo: o tema é digitado, os slides entram um a um, a
 * apresentação passa e o próximo público assume. O estado mora aqui porque o
 * título e a caixa do tema acompanham a mesma troca. Nasce pronta (SSR e
 * primeira pintura), para quando a pessoa interage e tem botão de pausa. Com
 * "reduzir movimento", nada anda sozinho.
 */
export const useHeroDemo = () => {
  const reduced = usePrefersReducedMotion();
  /** A seção inteira do topo: no celular, o título e a caixa trocam antes de a demonstração aparecer. */
  const root = useRef<HTMLElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [example, setExample] = useState(0);
  const [typed, setTyped] = useState(HERO_EXAMPLES[0].theme);
  const [built, setBuilt] = useState(DEMO_SLIDES);
  /** O que está no palco: o exemplo anterior fica até o novo ter o primeiro slide. */
  const [stage, setStage] = useState({ example: 0, slide: 0 });
  const [auto, setAuto] = useState(false);
  const [visible, setVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  /** Os outros slides só baixam depois que a página carregou. */
  const [warm, setWarm] = useState(false);

  const typing = typed.length < HERO_EXAMPLES[example].theme.length;
  const ready = !typing && built === DEMO_SLIDES;
  const slide = stage.example === example ? stage.slide : -1;

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);

  const play = useCallback((next: number, animated: boolean) => {
    clear();
    const { theme } = HERO_EXAMPLES[next];
    setExample(next);
    if (!animated) { setTyped(theme); setBuilt(DEMO_SLIDES); setStage({ example: next, slide: 0 }); return; }
    setTyped("");
    setBuilt(0);
    for (let i = 1; i <= theme.length; i++) {
      timers.current.push(setTimeout(() => setTyped(theme.slice(0, i)), 200 + i * TYPING_MS));
    }
    for (let i = 1; i <= DEMO_SLIDES; i++) {
      timers.current.push(setTimeout(() => {
        setBuilt(i);
        if (i === 1) setStage({ example: next, slide: 0 });
      }, 450 + theme.length * TYPING_MS + i * THUMB_MS));
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      setWarm(true);
      if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setAuto(true);
    }, START_MS);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // Com o topo fora da tela, a demonstração espera.
  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting));
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  const running = auto && visible && pageVisible && !reduced;
  useEffect(() => {
    if (!running || !ready) return;
    const timer = setTimeout(() => {
      if (slide < DEMO_SLIDES - 1) setStage({ example, slide: slide + 1 });
      else play((example + 1) % HERO_EXAMPLES.length, true);
    }, DEMO_SLIDE_MS);
    return () => clearTimeout(timer);
  }, [running, ready, slide, example, play]);

  return {
    root, reduced, example, typed, typing, built, ready, stage, slide, auto, running, warm,
    /** Escolha da pessoa: a demonstração mostra o exemplo e para de trocar sozinha. */
    pick: (next: number) => { setAuto(false); setWarm(true); play(next, !reduced); },
    show: (next: number) => { setAuto(false); setStage({ example, slide: next }); },
    toggle: () => { setWarm(true); setAuto((v) => !v); },
  };
};

export type HeroDemoState = ReturnType<typeof useHeroDemo>;
