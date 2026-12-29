// Paleta completa do slide, derivada do tema (fixo, da IA ou do modelo Estúdio).
//
// Os temas fixos só têm fundo, texto e destaque, e o renderer misturava o resto
// na hora com transparência: texto secundário em opacidade 60%, cartões quase
// invisíveis e cores de gráfico fixas que sumiam sobre fundo branco (âmbar 2,2:1,
// verde 2,5:1). Aqui cada papel de cor sai pronto e com contraste garantido:
// textos com AA (4,5) sobre todos os fundos, formas e gráficos com 3:1, e as
// seis cores de gráfico distinguíveis das vizinhas também com daltonismo.
// Módulo puro (Deno e Vite).

import { AA_TEXT, contrastRatio, hexToRgb } from "./qualityGate.ts";
import type { ThemeColors } from "./themes.ts";

export interface DeckPalette {
  dark: boolean;
  /** Fundo do slide e a variação dele para degradês e slides de respiro. */
  bg: string;
  bg2: string;
  /** Cartões e painéis, do mais discreto ao mais marcado. */
  surface: string;
  surface2: string;
  /** Fundo dos gráficos: o do slide, ou um neutro quando o slide tem cor forte. */
  plate: string;
  /** Brilhos do fundo (um por destaque): o mais forte que o texto ainda aguenta. */
  glow: string;
  glow2: string;
  /** Texto principal e secundário, legíveis sobre os quatro fundos acima. */
  ink: string;
  muted: string;
  /** Fio e borda. */
  line: string;
  /** Destaque como preenchimento, texto sobre ele e destaque como texto. */
  accent: string;
  onAccent: string;
  accentText: string;
  accent2: string;
  onAccent2: string;
  accent2Text: string;
  /** Séries e fatias, na ordem de uso. */
  chart: string[];
}

const LIGHT = "#FFFFFF";
const DARK = "#050507";
const SHAPE = 3;

type Lab = [number, number, number];
type Vision = "protan" | "deutan";

// ── Conversões (OKLab) ──────────────────────────────────────────────
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const linear = (hex: string): Lab => (hexToRgb(hex) ?? [0, 0, 0]).map((v) => toLinear(v / 255)) as Lab;

function linearToLab([r, g, b]: Lab): Lab {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function labToLinear([L, a, b]: Lab): Lab {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const toHex = (rgb: Lab) => `#${rgb.map((v) => Math.round(Math.max(0, Math.min(1, toGamma(Math.max(0, v)))) * 255).toString(16).padStart(2, "0")).join("").toUpperCase()}`;

/** Luminosidade (0 a 1), croma e matiz (graus) → hex; a croma cede se a cor não existir na tela. */
function lch(l: number, c: number, h: number): string {
  const rad = (h * Math.PI) / 180;
  for (let chroma = c; ; chroma -= 0.01) {
    const rgb = labToLinear([l, Math.max(0, chroma) * Math.cos(rad), Math.max(0, chroma) * Math.sin(rad)]);
    if (chroma <= 0 || rgb.every((v) => v >= -0.002 && v <= 1.002)) return toHex(rgb);
  }
}

function toLch(hex: string): { l: number; c: number; h: number } {
  const [l, a, b] = linearToLab(linear(hex));
  return { l, c: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

// Simulação de daltonismo (Machado, Oliveira e Fernandes, 2009, severidade 1).
const VISION: Record<Vision, Lab[]> = {
  protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
};

/** Diferença percebida entre duas cores (OKLab × 100); com `vision`, para quem tem daltonismo. */
export function colorDistance(a: string, b: string, vision?: Vision): number {
  const see = (hex: string) => {
    const rgb = linear(hex);
    return linearToLab(vision ? VISION[vision].map((row) => Math.max(0, Math.min(1, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]))) as Lab : rgb);
  };
  const [p, q] = [see(a), see(b)];
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

// ── Contraste ───────────────────────────────────────────────────────
const ratio = (a: string, b: string) => contrastRatio(a, b) ?? 1;
const worst = (color: string, grounds: string[]) => Math.min(...grounds.map((g) => ratio(color, g)));

export function mixColors(a: string, b: string, t: number): string {
  const [p, q] = [hexToRgb(a) ?? [0, 0, 0], hexToRgb(b) ?? [0, 0, 0]];
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}

/** Preto ou branco: o que se lê melhor sobre a cor. */
export const readableOn = (fill: string): string => (ratio(LIGHT, fill) >= ratio(DARK, fill) ? LIGHT : DARK);

/** A mesma cor, clareada ou escurecida só até alcançar o contraste pedido sobre todos os fundos. */
function withContrast(color: string, grounds: string[], min: number): string {
  if (worst(color, grounds) >= min) return color;
  const { l, c, h } = toLch(color);
  const step = readableOn(grounds[0]) === LIGHT ? 0.01 : -0.01;
  for (let next = l + step; next > 0 && next < 1; next += step) {
    const candidate = lch(next, c, h);
    if (worst(candidate, grounds) >= min) return candidate;
  }
  return readableOn(grounds[0]);
}

/** Preenchimento sobre o qual preto ou branco alcança AA. */
function asFill(color: string, bg: string): string {
  // Tom médio (verde, azul, rosa vivos) escurece um pouco e leva texto branco,
  // que nele se lê melhor que preto; só se continuar visível sobre o fundo.
  const white = ratio(LIGHT, color);
  if (white >= SHAPE && white < 4.6) {
    const deeper = withContrast(color, [LIGHT], 4.6);
    if (ratio(deeper, bg) >= SHAPE) return deeper;
  }
  if (ratio(readableOn(color), color) >= AA_TEXT) return color;
  return withContrast(color, [readableOn(color)], AA_TEXT);
}

// ── Paleta ──────────────────────────────────────────────────────────
const valid = (hex: string | undefined, fallback: string): string => {
  const rgb = hex ? hexToRgb(hex) : null;
  return rgb ? `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase()}` : fallback;
};

/** Matizes de apoio, na ordem em que entram quando os dois destaques acabam. */
const CHART_HUES = [255, 50, 160, 350, 90, 300, 200, 25];

function chartColors(accent: string, accent2: string, grounds: string[], dark: boolean): string[] {
  const legal = (hex: string) => withContrast(hex, grounds, SHAPE);
  const levels = dark ? [0.72, 0.62, 0.84] : [0.55, 0.44, 0.34];
  const candidates = [...new Set([legal(accent2), ...levels.flatMap((l) => CHART_HUES.map((h) => legal(lch(l, 0.15, h))))])];
  // Vizinhas têm de se distinguir (também com daltonismo); as demais, ao menos
  // não se repetir. A última encosta também na primeira (rosca).
  const apart = (a: string, b: string) => Math.min(colorDistance(a, b) / 15, colorDistance(a, b, "protan") / 8, colorDistance(a, b, "deutan") / 8);
  const fits = (out: string[], c: string) =>
    apart(c, out[out.length - 1]) >= 1 && (out.length < 5 || apart(c, out[0]) >= 1) && out.every((o) => colorDistance(c, o) >= 11);
  // Primeira combinação válida na ordem dos matizes, voltando atrás quando o
  // caminho não fecha. O teto existe só para um tema impossível não travar.
  let steps = 0;
  const search = (out: string[]): string[] | null => {
    if (out.length === 6) return out;
    for (const c of candidates) {
      if (out.includes(c) || ++steps > 4000 || !fits(out, c)) continue;
      const done = search([...out, c]);
      if (done) return done;
    }
    return null;
  };
  const first = legal(accent);
  return search([first]) ?? [first, ...candidates.filter((c) => c !== first)].slice(0, 6);
}

export function resolvePalette(theme: ThemeColors): DeckPalette {
  // Fundo de tom médio não sustenta texto AA nem cartões: desce ou sobe até sustentar.
  const asked = valid(theme.bg, "#0F172A");
  const bg = withContrast(asked, [readableOn(asked)], 7);
  const pole = readableOn(bg);
  const dark = pole === LIGHT;
  const away = dark ? DARK : LIGHT;
  const accent = asFill(withContrast(valid(theme.accent, dark ? "#7C9CFF" : "#2F55D4"), [bg], SHAPE), bg);
  // Sem segundo destaque (temas fixos): o matiz oposto, na mesma força; num
  // tema sem cor, um cinza.
  const tone = toLch(accent);
  const facing = (tone.h + 165) % 360;
  const opposite = tone.c < 0.05 ? lch(dark ? 0.72 : 0.55, 0.03, 255)
    // Amarelo só funciona claro; escuro vira mostarda.
    : facing > 70 && facing < 135 ? lch(0.83, 0.16, 82)
    : lch(Math.max(0.62, Math.min(0.8, tone.l + 0.08)), Math.min(0.16, tone.c), facing);
  const accent2 = asFill(valid(theme.accent2, opposite), bg);

  // Cartões tingidos pelo destaque, sem sair da faixa em que o texto se lê; o
  // `surface` do tema vale quando segue a polaridade do fundo.
  const text = valid(theme.text, pole);
  const tint = (t: number) => {
    const c = mixColors(bg, accent, t);
    return ratio(pole, c) >= 6 ? c : mixColors(bg, away, t);
  };
  const given = theme.surface ? valid(theme.surface, "") : "";
  const surface = given && given !== bg && ratio(pole, given) >= 6 ? given : tint(dark ? 0.1 : 0.07);
  const bg2 = tint(dark ? 0.12 : 0.05);
  const surface2 = tint(dark ? 0.2 : 0.14);
  const shine = (c: string) => {
    const mix = mixColors(bg, c, dark ? 0.26 : 0.18);
    return ratio(pole, mix) >= 6 ? mix : bg2;
  };
  const glow = shine(accent);
  const glow2 = shine(accent2);
  const grounds = [bg, bg2, surface, surface2, glow, glow2, ...(theme.gradient?.match(/#[0-9a-f]{6}/gi) ?? [])];
  // Fundo colorido ou de tom médio deixaria pouca faixa para seis cores distintas.
  const plate = toLch(bg).c < 0.07 && ratio(pole, bg) >= 12 ? bg : mixColors(bg, away, dark ? 0.6 : 0.88);

  const ink = withContrast(text, grounds, AA_TEXT);
  return {
    dark,
    bg, bg2, surface, surface2, plate, glow, glow2,
    ink,
    muted: withContrast(mixColors(ink, bg, 0.3), grounds, 5),
    line: mixColors(bg, ink, dark ? 0.22 : 0.16),
    accent,
    onAccent: readableOn(accent),
    accentText: withContrast(accent, grounds, AA_TEXT),
    accent2,
    onAccent2: readableOn(accent2),
    accent2Text: withContrast(accent2, grounds, AA_TEXT),
    chart: chartColors(accent, accent2, plate === bg ? [bg, bg2] : [plate], dark),
  };
}

/** Versão discreta de uma cor de gráfico: o mais perto do fundo que ainda se vê. */
export function quieter(color: string, ground: string): string {
  for (let t = 0.6; t > 0; t -= 0.05) {
    const c = mixColors(color, ground, t);
    if (ratio(c, ground) >= SHAPE) return c;
  }
  return color;
}

/** Cores de texto para um bloco preenchido (cartão, faixa, painel). */
export interface Tone { bg: string; ink: string; muted: string; accent: string }

export function toneOn(fill: string, p: DeckPalette): Tone {
  const ink = ratio(p.ink, fill) >= 5 ? p.ink : readableOn(fill);
  return {
    bg: fill,
    ink,
    muted: withContrast(mixColors(ink, fill, 0.24), [fill], AA_TEXT),
    accent: [p.accentText, p.accent2Text, p.accent, p.accent2].find((c) => c !== fill && ratio(c, fill) >= AA_TEXT) ?? ink,
  };
}

/** A mesma paleta para o que fica sobre um bloco cheio: textos com AA e formas com 3:1 sobre `fill`. */
export function paletteOn(fill: string, p: DeckPalette): DeckPalette {
  const { ink, muted, accent: accentText } = toneOn(fill, p);
  const [accent, accent2 = accent] = [p.accent, p.accent2, p.bg, ink].filter((c) => ratio(c, fill) >= SHAPE);
  const tint = (t: number) => mixColors(fill, ink, t);
  return {
    ...p,
    dark: ratio(ink, DARK) > ratio(ink, LIGHT),
    bg: fill, bg2: tint(0.06), surface: tint(0.1), surface2: tint(0.18), glow: fill, glow2: fill,
    ink, muted, line: tint(0.3),
    accent, onAccent: readableOn(accent), accentText,
    accent2, onAccent2: readableOn(accent2), accent2Text: accentText,
  };
}
