// Página da bancada de movimento: passa um deck inteiro pelo SlideStage, o
// mesmo palco do visualizador, do Editor e da geração.
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { visualElementStore } from "framer-motion";
import "../../src/index.css";
import { SlideStage } from "../../src/components/SlideStage";
import { ensureSlideFonts, slideFontsReady } from "../../src/lib/slideFonts";

interface Deck { slug: string; theme: string; fontId: string; dynamicTheme: Record<string, unknown> | null; slides: never[]; /** Toca os vídeos, como no visualizador. */ playing?: boolean }

ensureSlideFonts();
let api: { load(deck: Deck): void; go(i: number): void };

function Player() {
  const [{ deck, i }, set] = useState<{ deck: Deck | null; i: number }>({ deck: null, i: 0 });
  const prev = useRef(0);
  api = { load: (d) => { prev.current = 0; set({ deck: d, i: 0 }); }, go: (to) => set((s) => ({ ...s, i: to })) };
  return (
    <div id="stage" key={deck?.slug}>
      {deck && <SlideStage slideId={`${deck.slug}-${i}`} slide={deck.slides[i]} themeId={deck.theme} fontId={deck.fontId} dynamicTheme={deck.dynamicTheme} idx={i} prevIdxRef={prev} layoutGroupId={deck.slug} enableVideo={deck.playing} />}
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

/** Vídeo de um segundo e meio gravado na hora, e o primeiro quadro como capa. */
async function clip() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 1280, height: 720 });
  const g = canvas.getContext("2d")!;
  const paint = (t: number) => {
    g.fillStyle = "#0b3d5c"; g.fillRect(0, 0, 1280, 720);
    g.fillStyle = "#f4b860"; g.beginPath(); g.arc(200 + t * 0.55, 220, 90, 0, 7); g.fill();
    g.fillStyle = "#1f7a8c"; g.beginPath(); g.moveTo(0, 720);
    for (let x = 0; x <= 1280; x += 20) g.lineTo(x, 470 + Math.sin(x / 120 + t / 180) * 50);
    g.lineTo(1280, 720); g.fill();
  };
  paint(0);
  const poster = canvas.toDataURL("image/jpeg", 0.9);
  const recorder = new MediaRecorder(canvas.captureStream(30), { mimeType: "video/webm;codecs=vp8" });
  const parts: Blob[] = [];
  recorder.ondataavailable = (e) => { parts.push(e.data); };
  const stopped = new Promise((done) => { recorder.onstop = done; });
  recorder.start();
  const start = performance.now();
  await new Promise<void>((done) => {
    const tick = () => { const t = performance.now() - start; paint(t); if (t < 1500) requestAnimationFrame(tick); else done(); };
    tick();
  });
  recorder.stop();
  await stopped;
  const url = await new Promise<string>((done) => { const reader = new FileReader(); reader.onload = () => done(reader.result as string); reader.readAsDataURL(new Blob(parts, { type: "video/webm" })); });
  return { url, poster };
}

/** Por forma que cresce, a distância das duas pontas até a caixa dela, instante a instante. */
const ends = new Map<HTMLElement, number[][]>();

/** Um instante da troca: anota as formas que crescem e devolve as que viajam dentro de um bloco ainda apagado. */
function watch(): string[] {
  const deck = [...document.querySelectorAll<HTMLElement>("#stage .deck")].pop();
  const hidden: string[] = [];
  // Nas trocas clássicas o slide inteiro gira e se desloca: só dá para medir dentro dele quando está no lugar.
  const at = deck?.getBoundingClientRect(), stage = document.getElementById("stage")!.getBoundingClientRect();
  const settled = !!at && [at.left - stage.left, at.top - stage.top, at.width - stage.width, at.height - stage.height].every((d) => Math.abs(d) < 0.5);
  for (const el of deck?.querySelectorAll<HTMLElement>("*") ?? []) {
    const r = el.getBoundingClientRect(), box = el.parentElement!.getBoundingClientRect();
    if (el.dataset.grow && settled) ends.set(el, [...(ends.get(el) ?? []), el.dataset.grow === "x" ? [r.left - box.left, box.right - r.right] : [r.top - box.top, box.bottom - r.bottom]]);
    const linked = (at: Element) => visualElementStore.get(at)?.props as { layoutId?: string; initial?: unknown } | undefined;
    const own = linked(el);
    // O título e o número viajam sempre; uma forma, só se veio do slide anterior.
    if (!own?.layoutId || (own.initial !== false && !el.matches("[data-title]"))) continue;
    let opacity = 1;
    // A imagem de uma foto vai com a moldura, que é uma forma ligada e surge do jeito dela.
    for (let a = el.parentElement; a && a !== deck && !linked(a)?.layoutId; a = a.parentElement) opacity *= +getComputedStyle(a).opacity;
    if (opacity < 0.99) hidden.push(`forma viaja dentro de um bloco apagado (${opacity.toFixed(2)}): ${el.dataset.slot ?? el.parentElement!.textContent!.trim().slice(0, 24)}`);
  }
  return hidden;
}

/** Quem cresce parte sempre da mesma linha: uma das pontas, ou o meio, não sai do lugar. */
function strayed(): string[] {
  // No modo clássico o slide antigo sai antes de o novo entrar: as peças dele, já fora da página, não contam.
  const out = [...ends].filter(([el]) => el.isConnected).flatMap(([el, all]) => {
    const rest = all[all.length - 1];
    const fixed = [(at: number[]) => at[0], (at: number[]) => at[1], (at: number[]) => (at[0] - at[1]) / 2];
    const off = Math.min(...fixed.map((point) => Math.max(...all.map((at) => Math.abs(point(at) - point(rest))))));
    return off > 1.5 ? [`forma cresce fora da linha (${off.toFixed(0)} px): ${el.dataset.slot ?? el.parentElement!.textContent!.trim().slice(0, 24)}`] : [];
  });
  ends.clear();
  return out;
}

(window as unknown as { bench: unknown }).bench = {
  clip, watch, strayed,
  load: (deck: Deck) => flushSync(() => api.load(deck)),
  go: (i: number) => flushSync(() => api.go(i)),
  timed: (i: number, ms: number) => { const f = frames(ms); flushSync(() => api.go(i)); return f; },
  fonts: slideFontsReady,
};
