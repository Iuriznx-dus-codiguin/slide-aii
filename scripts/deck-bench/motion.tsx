// Página da bancada de movimento: passa um deck inteiro pelo SlideStage, o
// mesmo palco do visualizador, do Editor e da geração.
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import "../../src/index.css";
import { SlideStage } from "../../src/components/SlideStage";
import { ensureSlideFonts, slideFontsReady } from "../../src/lib/slideFonts";

interface Deck { slug: string; theme: string; fontId: string; dynamicTheme: Record<string, unknown> | null; slides: never[] }

ensureSlideFonts();
let api: { load(deck: Deck): void; go(i: number): void };

function Player() {
  const [{ deck, i }, set] = useState<{ deck: Deck | null; i: number }>({ deck: null, i: 0 });
  const prev = useRef(0);
  api = { load: (d) => { prev.current = 0; set({ deck: d, i: 0 }); }, go: (to) => set((s) => ({ ...s, i: to })) };
  return (
    <div id="stage" key={deck?.slug}>
      {deck && <SlideStage slideId={`${deck.slug}-${i}`} slide={deck.slides[i]} themeId={deck.theme} fontId={deck.fontId} dynamicTheme={deck.dynamicTheme} idx={i} prevIdxRef={prev} layoutGroupId={deck.slug} />}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Player />);

/** Intervalos entre quadros, em ms, durante `ms`. O primeiro inclui a montagem do slide. */
const frames = (ms: number) => new Promise<number[]>((done) => {
  const gaps: number[] = [];
  const start = performance.now();
  let last = start;
  const tick = () => {
    const t = performance.now();
    gaps.push(t - last);
    last = t;
    if (t - start < ms) requestAnimationFrame(tick);
    else done(gaps);
  };
  requestAnimationFrame(tick);
});

(window as unknown as { bench: unknown }).bench = {
  load: (deck: Deck) => flushSync(() => api.load(deck)),
  go: (i: number) => flushSync(() => api.go(i)),
  timed: (i: number, ms: number) => { const f = frames(ms); flushSync(() => api.go(i)); return f; },
  fonts: slideFontsReady,
};
