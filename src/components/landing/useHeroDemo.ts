import { useCallback, useEffect, useRef, useState } from "react";
import { HERO_SLIDES } from "@/components/landing/screens";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

/** Os três públicos do topo. `phrase` completa o título; `theme` é o que aparece escrito na caixa. */
export const HERO_EXAMPLES = [
  { tab: "Aula", phrase: "da sua aula", theme: "Por que o céu é azul?", slides: HERO_SLIDES.aula },
  { tab: "Negócio", phrase: "do seu negócio", theme: "Entregas de bicicleta", slides: HERO_SLIDES.negocio },
  { tab: "TCC", phrase: "do seu TCC", theme: "Leitura na graduação", slides: HERO_SLIDES.tcc },
];
/** Quanto a apresentação fica aberta antes de o próximo público entrar. */
export const HERO_HOLD_MS = 5200;
const FOLD_MS = 320;
const TYPING_MS = 15;
/** Tempo do balão, entre o tema escrito e os slides abertos. */
const ECHO_MS = 800;
/** Espera depois do carregamento para começar: a primeira pintura vem antes. */
const START_MS = 1600;

/** Arara repete: a última palavra do tema, duas vezes. Palavra comprida não cabe no balão. */
export const echoOf = (text: string) => {
  const words = text.match(/[\p{L}\p{N}]{3,}/gu) ?? [];
  const last = words[words.length - 1];
  if (!last) return "";
  const word = last.length > 13 ? "Anotado" : last[0].toUpperCase() + last.slice(1);
  return `${word}! ${word}!`;
};

/**
 * Demonstração do topo: a Zuzu recolhe os slides, o tema é escrito na caixa,
 * ela repete e a apresentação do próximo público se abre. O estado mora aqui
 * porque o título, a caixa e os slides acompanham a mesma troca. Nasce aberta
 * (SSR e primeira pintura) e tem botão de pausa. Quando a pessoa usa a caixa, a
 * demonstração espera e a Zuzu repete o tema dela. Com "reduzir movimento",
 * nada anda sozinho.
 */
export const useHeroDemo = () => {
  const reduced = usePrefersReducedMotion();
  const root = useRef<HTMLElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [example, setExample] = useState(0);
  const [typed, setTyped] = useState(HERO_EXAMPLES[0].theme);
  const [open, setOpen] = useState(true);
  /** O tema que a pessoa escreveu e a parte dele que a Zuzu já repetiu. */
  const [heard, setHeard] = useState("");
  const [echo, setEcho] = useState("");
  const [auto, setAuto] = useState(false);
  /** A pessoa está com o cursor na caixa do tema. */
  const [writing, setWriting] = useState(false);
  const [visible, setVisible] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  /** Os slides dos outros públicos só baixam depois que a página carregou. */
  const [warm, setWarm] = useState(false);

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);

  const play = useCallback((next: number, animated: boolean) => {
    clear();
    const { theme } = HERO_EXAMPLES[next];
    setExample(next);
    setEcho("");
    if (!animated) { setTyped(theme); setOpen(true); return; }
    setTyped("");
    setOpen(false);
    for (let i = 1; i <= theme.length; i++) {
      timers.current.push(setTimeout(() => setTyped(theme.slice(0, i)), FOLD_MS + i * TYPING_MS));
    }
    const spoken = FOLD_MS + theme.length * TYPING_MS + 60;
    timers.current.push(setTimeout(() => setEcho(echoOf(theme)), spoken));
    timers.current.push(setTimeout(() => { setEcho(""); setOpen(true); }, spoken + ECHO_MS));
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

  // Espera a pessoa respirar para repetir, em vez de piscar a cada letra.
  const listening = heard.trim().length > 2;
  useEffect(() => {
    if (!listening) return;
    const timer = setTimeout(() => setEcho(echoOf(heard)), 450);
    return () => clearTimeout(timer);
  }, [heard, listening]);

  const running = auto && visible && pageVisible && !reduced && !writing && !listening;
  useEffect(() => {
    if (!running || !open) return;
    const timer = setTimeout(() => play((example + 1) % HERO_EXAMPLES.length, true), HERO_HOLD_MS);
    return () => clearTimeout(timer);
  }, [running, open, example, play]);

  return {
    root, reduced, example, typed, auto, running, warm, writing, setWriting, echo,
    open: open && !listening,
    /** O que está escrito na caixa. Apagou tudo: a apresentação de exemplo volta. */
    hear: (value: string) => {
      setHeard(value);
      if (value.trim().length < 3) setEcho("");
      else if (!open) play(example, false);
    },
    /** Escolha da pessoa: mostra o exemplo e para de trocar sozinho. */
    pick: (next: number) => { setAuto(false); setWarm(true); play(next, !reduced); },
    toggle: () => { setWarm(true); setAuto((v) => !v); },
  };
};

export type HeroDemoState = ReturnType<typeof useHeroDemo>;
