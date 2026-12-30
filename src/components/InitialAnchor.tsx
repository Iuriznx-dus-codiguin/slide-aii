import { useLayoutEffect } from "react";

/** Sinais de que a pessoa assumiu a rolagem. */
const USER_INPUT = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

const anchorTarget = (): HTMLElement | null => {
  try {
    return document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
  } catch {
    return null; // "%" solto na âncora
  }
};

/** A seção já está onde a âncora a deixaria, logo abaixo do menu fixo (scroll-margin-top)? */
const inPlace = (el: HTMLElement) =>
  Math.abs(el.getBoundingClientRect().top - (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)) < 2;

/** Página carregada e fontes aplicadas: daqui em diante a altura do conteúdo não muda mais sozinha. */
const pageSettled = async () => {
  if (document.readyState !== "complete") {
    await new Promise((resolve) => window.addEventListener("load", resolve, { once: true }));
  }
  await document.fonts?.ready;
};

/**
 * Refaz a rolagem até a âncora da URL (/#features) quando o app monta.
 *
 * O navegador escolhe o alvo da âncora ao terminar de ler o HTML, ainda na
 * página pré-renderizada, e só rola um pouco depois. Se o React troca o
 * conteúdo do #root nesse intervalo, o alvo deixa de existir e o navegador
 * desiste: a página ficava no topo, principalmente vindo de outra página do
 * site.
 *
 * Como o navegador faria, segura a seção no lugar enquanto a página carrega
 * (uma fonte que chega depois muda a altura do que vem antes) e solta assim
 * que a pessoa mexe nela. Roda uma vez por carregamento: os links de seção na
 * própria home e o voltar continuam por conta do navegador.
 */
export const InitialAnchor = () => {
  useLayoutEffect(() => {
    // Ao recarregar ou voltar, o navegador devolve a posição em que a pessoa estava.
    const [navigation] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    if (navigation && navigation.type !== "navigate") return;
    const target = anchorTarget();
    if (!target) return;
    // A página já rolou para outro ponto: a pessoa começou a ler.
    if (window.scrollY > 0 && !inPlace(target)) return;

    // Sem animação: a rolagem suave do site erraria o ponto se a altura mudasse no caminho.
    const align = () => target.scrollIntoView({ behavior: "instant" });
    let active = true;
    const resize = new ResizeObserver(align);
    const release = () => {
      active = false;
      resize.disconnect();
      USER_INPUT.forEach((type) => window.removeEventListener(type, release));
    };

    align();
    resize.observe(document.body);
    USER_INPUT.forEach((type) => window.addEventListener(type, release, { passive: true }));
    pageSettled().then(() => {
      if (!active) return;
      align();
      release();
    });
    return release;
  }, []);
  return null;
};
