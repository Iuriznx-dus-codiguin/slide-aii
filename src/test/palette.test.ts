// Paleta completa derivada do tema: contraste AA em todo texto e cores de
// gráfico distinguíveis, em qualquer tema (fixo, da IA ou do modelo Estúdio).
import { describe, expect, it } from "vitest";
import { colorDistance, resolvePalette, toneOn, type DeckPalette } from "../../supabase/functions/_shared/palette.ts";
import { contrastRatio } from "../../supabase/functions/_shared/qualityGate.ts";
import { THEMES, type ThemeColors } from "../../supabase/functions/_shared/themes.ts";
import { TYPE_IDENTITIES } from "../../supabase/functions/_shared/typeIdentity.ts";

const ratio = (a: string, b: string) => contrastRatio(a, b) ?? 0;

// Temas que a IA poderia devolver: 200 combinações determinísticas, inclusive ruins.
const random = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const hex = () => `#${Math.floor(random() * 0xffffff).toString(16).padStart(6, "0")}`;
const AI_THEMES: ThemeColors[] = Array.from({ length: 200 }, (_, i) => ({ name: `ia-${i}`, bg: hex(), text: hex(), accent: hex(), accent2: i % 3 ? hex() : undefined, surface: i % 4 ? hex() : undefined }));

const CASES: ThemeColors[] = [
  ...Object.values(THEMES),
  ...Object.values(TYPE_IDENTITIES).flatMap((t) => t.palettes),
  ...AI_THEMES,
];

const grounds = (p: DeckPalette) => [p.bg, p.bg2, p.surface, p.surface2, p.plate, p.glow, p.glow2];

describe("contraste", () => {
  it("texto principal, secundário e destaque legíveis sobre todos os fundos", () => {
    for (const theme of CASES) {
      const p = resolvePalette(theme);
      for (const g of grounds(p)) {
        for (const t of [p.ink, p.muted, p.accentText, p.accent2Text]) expect(ratio(t, g), `${theme.name}: ${t} sobre ${g}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(ratio(p.onAccent, p.accent), theme.name).toBeGreaterThanOrEqual(4.5);
      expect(ratio(p.onAccent2, p.accent2), theme.name).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("bloco preenchido com qualquer cor da paleta tem texto legível", () => {
    for (const theme of CASES) {
      const p = resolvePalette(theme);
      for (const fill of [p.accent, p.accent2, p.surface, p.surface2, p.ink, ...p.chart]) {
        const t = toneOn(fill, p);
        // As cores de gráfico só recebem o texto principal, sem tom secundário garantido.
        for (const c of [t.ink, t.muted, t.accent]) if (!p.chart.includes(fill)) expect(ratio(c, fill), `${theme.name}: ${c} sobre ${fill}`).toBeGreaterThanOrEqual(4.5);
        expect(ratio(t.ink, fill), `${theme.name}: ${t.ink} sobre ${fill}`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it("o destaque aparece sobre o fundo", () => {
    for (const theme of CASES) {
      const p = resolvePalette(theme);
      expect(ratio(p.accent, p.bg), theme.name).toBeGreaterThanOrEqual(3);
    }
  });

  it("tema já legível mantém as cores escolhidas", () => {
    expect(resolvePalette(THEMES["profissional-azul"])).toMatchObject({ bg: "#0F172A", ink: "#F1F5F9", dark: true });
    expect(resolvePalette(TYPE_IDENTITIES.academico.palettes[0])).toMatchObject({ bg: "#FCFCFA", ink: "#1B1F24", accent: "#7A1F2B", dark: false });
  });

  it("destaque vivo de meio-tom escurece só o bastante para levar texto branco", () => {
    for (const id of ["profissional-azul", "vibrante-colorido"]) {
      const p = resolvePalette(THEMES[id]);
      expect(p.onAccent, id).toBe("#FFFFFF");
      expect(ratio("#FFFFFF", p.accent), id).toBeLessThan(5);
      expect(ratio("#FFFFFF", THEMES[id].accent), id).toBeLessThan(4.5);
      expect(colorDistance(THEMES[id].accent, p.accent), id).toBeLessThan(12);
    }
    // Claro demais para virar fundo de texto branco: continua como veio.
    expect(resolvePalette(THEMES["verde-natureza"])).toMatchObject({ accent: "#34D399", onAccent: "#050507" });
  });

  it("cor inválida vinda da IA não quebra", () => {
    const p = resolvePalette({ name: "x", bg: "azul", text: "", accent: "rgb(1,2,3)" } as ThemeColors);
    expect(ratio(p.ink, p.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("cores de gráfico", () => {
  it("seis cores visíveis sobre o fundo e distinguíveis das vizinhas, também com daltonismo", () => {
    for (const theme of CASES) {
      const { chart, plate } = resolvePalette(theme);
      expect(new Set(chart).size, theme.name).toBe(6);
      for (const c of chart) expect(ratio(c, plate), `${theme.name}: ${c} sobre ${plate}`).toBeGreaterThanOrEqual(3);
      // Rosca: a última fatia também encosta na primeira.
      chart.forEach((c, i) => {
        const next = chart[(i + 1) % chart.length];
        expect(colorDistance(c, next), `${theme.name}: ${c} ao lado de ${next}`).toBeGreaterThanOrEqual(15);
        for (const kind of ["protan", "deutan"] as const) expect(colorDistance(c, next, kind), `${theme.name} (${kind}): ${c} ao lado de ${next}`).toBeGreaterThanOrEqual(8);
      });
    }
  });

  it("a primeira série é o destaque da apresentação", () => {
    expect(resolvePalette(THEMES["verde-natureza"]).chart[0]).toBe("#34D399");
  });
});
