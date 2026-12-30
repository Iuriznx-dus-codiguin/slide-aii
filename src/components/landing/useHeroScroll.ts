import { useEffect, useState, type RefObject } from "react";
import { coverPose, sceneAt } from "@/components/landing/heroScene";

/** Computador, inclusive notebook com a tela ampliada (150% deixa cerca de 1280x585), sem "reduzir movimento". A mesma condição está em landing.css. */
export const PIN_QUERY = "(min-width: 900px) and (min-height: 440px) and (prefers-reduced-motion: no-preference)";
/** As capas que não aparecem no leque só baixam depois da primeira pintura. */
const EXTRA_COVERS_MS = 1200;
/** Tempo de acomodação: junta os degraus da roda do mouse sem parecer atrasado. */
const SETTLE_MS = 90;

/**
 * Liga a cena do topo à rolagem. Escreve direto no estilo dos elementos, sem
 * passar pelo React, e o laço para assim que a rolagem se acomoda. Devolve se
 * as capas extras da órbita já podem ser montadas.
 */
export const useHeroScroll = (root: RefObject<HTMLElement>) => {
  const [extras, setExtras] = useState(false);

  useEffect(() => {
    const media = window.matchMedia?.(PIN_QUERY);
    if (!media) return;
    const load = () => { if (media.matches) setExtras(true); };
    const timer = setTimeout(load, EXTRA_COVERS_MS);
    window.addEventListener("scroll", load, { passive: true, once: true });
    media.addEventListener("change", load);
    return () => { clearTimeout(timer); window.removeEventListener("scroll", load); media.removeEventListener("change", load); };
  }, []);

  useEffect(() => {
    const section = root.current;
    const media = window.matchMedia?.(PIN_QUERY);
    if (!section || !media) return;
    const one = (name: string) => section.querySelector<HTMLElement>(`.${name}`)!;
    const field = one("hero-field");
    const [copy, bird, box, notes, sun, night, dawn, list] = ["hero-copy", "hero-bird", "hero-box", "hero-notes", "hero-sun", "hero-night", "hero-dawn", "hero-types"].map(one);
    const zuzu = section.querySelector<SVGElement>(".zuzu")!;
    const acts = [...section.querySelectorAll<HTMLElement>(".hero-act")];
    const types = [...list.children];
    const covers = [...section.querySelectorAll<HTMLElement>(".hero-fan > li")];
    const touched = [copy, bird, box, notes, sun, night, dawn, list, zuzu, ...acts, ...covers];

    let frame = 0;
    let last = 0;
    let shown = -1;
    let leaf = 0;
    let reach = 0;
    let drop = 0;
    let fan: ({ x: number; y: number; tilt: number } | undefined)[] = [];

    const progress = () => {
      const run = section.offsetHeight - window.innerHeight;
      return Math.min(1, Math.max(0, (window.scrollY - section.offsetTop) / run));
    };

    const draw = (p: number) => {
      const s = sceneAt(p);
      covers.forEach((el, i) => {
        const c = coverPose(Number(el.dataset.orbit), p, fan[i]);
        el.style.transform = `translate3d(${c.x * leaf}px, ${c.y * leaf}px, ${c.z * leaf}px) rotateY(${c.turn}deg) rotate(${c.tilt}deg) scale(${c.scale})`;
        el.style.opacity = String(c.opacity);
        el.style.filter = c.light < 0.995 ? `brightness(${c.light})` : "";
      });
      copy.style.opacity = String(s.copy);
      copy.style.transform = `translateY(${(s.copy - 1) * 48}px)`;
      copy.style.visibility = s.copy === 0 ? "hidden" : "";
      acts.forEach((el, i) => {
        el.style.opacity = String(s.acts[i]);
        el.style.transform = `translateY(${(1 - s.acts[i]) * 22}px)`;
      });
      list.style.opacity = String(s.types);
      types.forEach((el, i) => el.toggleAttribute("data-on", i === s.type));
      bird.style.transform = `translateY(${(-0.31 * s.orbiting - 0.12 * s.hop) * leaf}px)`;
      box.style.transform = `translateY(${drop * s.orbiting}px) scale(${1 + 0.03 * s.dawn})`;
      notes.style.opacity = String(1 - s.orbiting);
      sun.style.transform = `translateY(${s.sunset * 100}%)`;
      night.style.opacity = String(s.orbiting);
      dawn.style.clipPath = `circle(${s.dawn * reach}px at 50% var(--dawn-y))`;
      zuzu.style.setProperty("--look-x", `${-s.look * 11}px`);
      zuzu.dataset.mood = s.folded ? "acompanhando" : "apresentando";
      field.toggleAttribute("data-moving", p > 0.02);
      field.toggleAttribute("data-bright", s.bright);
    };

    const tick = (now: number) => {
      const goal = progress();
      const step = 1 - Math.exp(-Math.min(64, now - last) / SETTLE_MS);
      last = now;
      shown = Math.abs(goal - shown) < 0.0004 ? goal : shown + (goal - shown) * step;
      draw(shown);
      frame = shown === goal ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const measure = () => {
      leaf = covers[0].offsetWidth;
      fan = covers.map((el) => {
        const css = getComputedStyle(el);
        const x = css.getPropertyValue("--x");
        return x ? { x: parseFloat(x), y: parseFloat(css.getPropertyValue("--y")), tilt: parseFloat(css.getPropertyValue("--r")) } : undefined;
      });
      const y = box.offsetTop + box.offsetHeight / 2;
      reach = Math.hypot(field.offsetWidth / 2, Math.max(y, field.offsetHeight - y)) + 4;
      drop = field.offsetHeight - box.offsetTop - box.offsetHeight - 20;
      dawn.style.setProperty("--dawn-y", `${y}px`);
      shown = progress();
      draw(shown);
    };

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      window.removeEventListener("scroll", wake);
      window.removeEventListener("resize", measure);
      touched.forEach((el) => el.removeAttribute("style"));
      field.removeAttribute("data-moving");
      field.removeAttribute("data-bright");
      zuzu.dataset.mood = "apresentando";
    };
    const start = () => {
      stop();
      if (!media.matches) return;
      window.addEventListener("scroll", wake, { passive: true });
      window.addEventListener("resize", measure);
      measure();
    };
    start();
    media.addEventListener("change", start);
    return () => { media.removeEventListener("change", start); stop(); };
  }, [root, extras]);

  return extras;
};
