// Página da bancada: desenha um slide por vez com o mesmo componente do app,
// ocupando a janela inteira e no quadro final (sem animação), como faz o motor
// de exportação. Usa só módulos que também existem nas versões anteriores,
// para poder rodar numa cópia antiga do projeto (compare-legacy.ts).
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "framer-motion";
import "../../src/index.css";
import { SlideRendererWithChoreo } from "../../src/components/SlideRendererWithChoreo";
import { createSlideRasterizer, type SlideRasterizer } from "../../src/lib/exportRaster";
import { ensureSlideFonts, slideFontsReady } from "../../src/lib/slideFonts";

export interface BenchSlide {
  slide: { slide_type: string; layout_template: string; content: Record<string, unknown> };
  themeId: string;
  fontId: string;
  dynamicTheme: Record<string, unknown> | null;
  index: number;
  /** false = quadro final das animações, como o app mostra depois de entrar. */
  noAnimate?: boolean;
}

ensureSlideFonts();
const root = createRoot(document.getElementById("root")!);
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let key = 0;

/** Carrega cada família e peso realmente usados no slide. */
async function loadFonts() {
  const specs = new Set<string>();
  for (const el of document.querySelectorAll<HTMLElement>("#stage *")) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim())) continue;
    const cs = getComputedStyle(el);
    specs.add(`${cs.fontStyle} ${cs.fontWeight} 32px ${cs.fontFamily.split(",")[0]}`);
  }
  await Promise.race([Promise.all([...specs].map((s) => document.fonts.load(s, "AaÁçõ 0123").catch(() => []))), sleep(6000)]);
}

async function show(input: BenchSlide) {
  root.render(
    createElement(MotionConfig, { skipAnimations: true },
      createElement("div", { id: "stage", key: ++key, style: { position: "relative", width: "100vw", height: "100vh", overflow: "hidden" } },
        createElement(SlideRendererWithChoreo as never, { noAnimate: true, ...input } as never))),
  );
  await slideFontsReady();
  await frame();
  await loadFonts();
  await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => { img.onload = img.onerror = r; }))));
  // Medições do ajuste de texto e da análise de imagem acontecem depois da pintura.
  for (let i = 0; i < 4; i++) await frame();
  await sleep(90);
}

let session: { look: string; raster: SlideRasterizer } | null = null;

/** O mesmo slide como sai no PDF e nas imagens (`hideText`: só o desenho). */
async function capture({ slide, index, themeId, fontId, dynamicTheme }: BenchSlide, hideText = false) {
  const look = { themeId, fontId, dynamicTheme, creativeBrief: null };
  if (session?.look !== JSON.stringify(look)) {
    session?.raster.dispose();
    session = { look: JSON.stringify(look), raster: await createSlideRasterizer(look, [slide]) };
  }
  const { canvas } = await session.raster.capture(slide, index, { scale: devicePixelRatio, background: "#000000", hideText });
  return canvas.toDataURL("image/png");
}

(window as unknown as { bench: unknown }).bench = { show, capture };
