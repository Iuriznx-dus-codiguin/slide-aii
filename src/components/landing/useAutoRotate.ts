import { useEffect, useRef, useState, type FocusEvent, type PointerEvent, type RefObject } from "react";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";

/** Quanto tempo a troca espera depois do último toque ou movimento do ponteiro. */
const RELEASE_MS = 2500;

interface Options {
  /** Parte da tela em que o elemento observado precisa estar (rootMargin). */
  margin?: string;
  threshold?: number;
}

/**
 * Troca automática de abas (usos e período dos planos). Quem marca o tempo é o
 * relógio de AutoProgress: este hook só diz quando ele anda. Ele espera fora da
 * tela, enquanto a pessoa mexe ou navega pelo teclado, e desliga de vez quando
 * alguém escolhe uma opção ou aperta pausar. Com "reduzir movimento" nunca liga.
 */
export const useAutoRotate = (watched: RefObject<HTMLElement>, { margin = "0px", threshold = 0 }: Options = {}) => {
  const reduced = usePrefersReducedMotion();
  const [on, setOn] = useState(false);
  const [visible, setVisible] = useState(false);
  const [held, setHeld] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const release = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    // Só depois de montar: o HTML pré-renderizado nasce parado.
    setOn(true);
    return () => clearTimeout(release.current);
  }, []);

  useEffect(() => {
    const update = () => setPageVisible(!document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  useEffect(() => {
    if (!watched.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting && e.intersectionRatio >= threshold), { rootMargin: margin, threshold });
    observer.observe(watched.current);
    return () => observer.disconnect();
  }, [watched, margin, threshold]);

  const hold = (e: PointerEvent) => {
    const mouse = e.pointerType === "mouse";
    // Rolar a página com o mouse parado também gera eventos; isso não é interesse.
    if (mouse && e.type === "pointermove" && !e.movementX && !e.movementY) return;
    clearTimeout(release.current);
    setHeld(true);
    // Sobre um botão ou link a troca não volta sozinha: o preço não muda debaixo do clique.
    if (mouse && (e.target as Element).closest("a, button")) return;
    release.current = setTimeout(() => setHeld(false), RELEASE_MS);
  };
  const letGo = () => { clearTimeout(release.current); setHeld(false); };

  const enabled = on && !reduced;
  return {
    /** Pode ser oferecida (mostra o botão de pausa). */
    available: !reduced,
    enabled,
    running: enabled && visible && pageVisible && !held,
    stop: () => setOn(false),
    toggle: () => { letGo(); setOn((v) => !v); },
    /** Eventos do bloco inteiro que, com atividade, seguram a troca. */
    guard: {
      onPointerMove: hold,
      onPointerDown: hold,
      onPointerLeave: (e: PointerEvent) => { if (e.pointerType === "mouse") letGo(); },
      onFocusCapture: (e: FocusEvent) => {
        if (!(e.target as Element).matches(":focus-visible")) return;
        clearTimeout(release.current);
        setHeld(true);
      },
      onBlurCapture: letGo,
    },
  };
};

export type AutoRotate = ReturnType<typeof useAutoRotate>;
