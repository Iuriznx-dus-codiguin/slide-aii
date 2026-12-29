// Diferenças entre as fontes de destaque que a tela precisa conhecer: peso
// disponível (fonte de um peso só vira negrito falso), largura e entrelinha.
import type { FontPair } from "./look";

/** [peso do título, peso em textos menores, escala do corpo, entrelinha] */
const DISPLAY: Record<string, [weight: number, strong: number, scale: number, leading: number]> = {
  "Archivo Black": [400, 400, 0.88, 1.04],
  "DM Serif Display": [400, 400, 1.04, 1.08],
  "Instrument Serif": [400, 400, 1.2, 1.02],
  Unbounded: [700, 700, 0.76, 1.12],
  Syne: [800, 700, 0.96, 1.06],
  "Space Mono": [700, 700, 0.8, 1.12],
  "Space Grotesk": [700, 700, 0.98, 1.06],
  Fraunces: [600, 600, 1, 1.08],
  Newsreader: [500, 600, 1.08, 1.08],
  Fredoka: [600, 600, 1.02, 1.08],
  "IBM Plex Sans": [600, 600, 0.98, 1.1],
  "Plus Jakarta Sans": [800, 700, 0.98, 1.08],
};
/** Fontes de texto miúdas ganham corpo para ler igual às outras. */
const TEXT_SCALE: Record<string, number> = { "Cormorant Garamond": 1.16 };

const nameOf = (stack: string) => stack.split(",")[0].replace(/['"]/g, "").trim();

export function fontMetrics(font: FontPair) {
  const display = font.display ?? font.family;
  const [weight, strong, scale, leading] = DISPLAY[nameOf(display)] ?? [800, 700, 1, 1.08];
  return {
    faces: { display, body: font.family, mono: "'IBM Plex Mono', 'Space Mono', monospace" },
    weight, strong, scale, leading,
  };
}

export const textScale = (font: FontPair) => TEXT_SCALE[nameOf(font.family)] ?? 1;
