import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { COVER_COUNT, coverPose, sceneAt } from "@/components/landing/heroScene";
import { COVER_TYPES, HERO_COVERS } from "@/components/landing/screens";
import { PIN_QUERY } from "@/components/landing/useHeroScroll";
import { render } from "@/entry-server";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";

const home = render("/").html;
const hero = home.slice(home.indexOf('class="hero"'), home.indexOf("</section>", home.indexOf('class="hero"')));
const css = readFileSync("src/components/landing/landing.css", "utf8");
const steps = Array.from({ length: 201 }, (_, i) => i / 200);
const covers = Array.from({ length: COVER_COUNT }, (_, i) => i);
/** A capa mais perto de quem vê. */
const front = (p: number) => covers.reduce((a, b) => (coverPose(b, p).z > coverPose(a, p).z ? b : a));

describe("topo da home — capas", () => {
  it("mostra só capas, uma de cada tipo no modelo Original e no Estúdio", () => {
    expect(new Set(COVER_TYPES)).toEqual(new Set(PRESENTATION_TYPES));
    expect(HERO_COVERS).toHaveLength(COVER_COUNT);
    expect(new Set(HERO_COVERS.map((c) => c.alt)).size).toBe(COVER_COUNT);
    expect(HERO_COVERS.map((c) => c.orbit).sort((a, b) => a - b)).toEqual(covers);
    for (const c of HERO_COVERS) {
      expect(c.src, c.alt).toMatch(c.orbit < COVER_TYPES.length ? /capa-original-.+\.webp$/ : /capa-estudio-.+\.webp$/);
      expect(c.srcSet, c.alt).not.toContain("undefined");
    }
  });

  it("os dois modelos já aparecem no celular, que só mostra as quatro primeiras", () => {
    const models = HERO_COVERS.slice(0, 4).map((c) => c.orbit < COVER_TYPES.length);
    expect(models.filter(Boolean)).toHaveLength(2);
  });

  it("o HTML traz só o leque; as outras capas esperam a página carregar", () => {
    expect(hero.match(/data-orbit=/g)).toHaveLength(6);
    expect(hero).toContain("Zuzu, a arara-azul do SlideAI");
  });

  it("não troca de tema sozinho e a lista de garantias não aparece no celular", () => {
    expect(hero).not.toMatch(/aria-pressed|Pausar|Demonstração acelerada/);
    expect(hero).toMatch(/<ul class="hero-notes [^"]*\bhidden\b[^"]*\bmd:flex\b/);
  });
});

describe("topo da home — cena da rolagem", () => {
  it("prende o topo no CSS exatamente quando o script anima", () => {
    expect(css).toContain(`@media ${PIN_QUERY} {\n  .landing-page .hero { height:`);
  });

  it("liga em notebook com a tela ampliada", () => {
    const [width, height] = [...PIN_QUERY.matchAll(/min-(?:width|height): (\d+)px/g)].map((m) => Number(m[1]));
    // 1920x1080 a 150% e 1366x768 a 125%, já sem as barras do navegador.
    for (const [w, h] of [[1280, 585], [1093, 480]]) expect(w >= width && h >= height, `${w}x${h}`).toBe(true);
  });

  it("começa no leque, sem mexer em nada da primeira tela", () => {
    const fan = { x: -0.84, y: 0.05, tilt: -5 };
    expect(coverPose(3, 0, fan)).toMatchObject({ ...fan, z: 0, turn: 0, scale: 1, opacity: 1 });
    expect(coverPose(3, 0).opacity).toBe(0);
    expect(sceneAt(0)).toMatchObject({ copy: 1, acts: [0, 0, 0], types: 0, orbiting: 0, dawn: 0, folded: false, bright: false });
  });

  it("passa cada capa pela frente, primeiro as do Original e depois as do Estúdio, sob o título certo", () => {
    const seen = [...new Set(steps.filter((p) => p >= 0.22 && p <= 0.7).map(front))];
    expect(seen).toEqual(covers.slice(seen[0]));
    expect(seen[0]).toBeLessThanOrEqual(1);
    for (const p of steps.filter((p) => p >= 0.22 && p <= 0.7)) {
      const { acts, type } = sceneAt(p);
      expect(type, `tipo em ${p}`).toBe(front(p) % COVER_TYPES.length);
      if (acts[0] === 1) expect(front(p), `Original em ${p}`).toBeLessThan(COVER_TYPES.length);
      if (acts[1] === 1) expect(front(p), `Estúdio em ${p}`).toBeGreaterThanOrEqual(COVER_TYPES.length);
    }
  });

  it("nunca mostra dois títulos ao mesmo tempo nem uma capa espelhada", () => {
    for (const p of steps) {
      const { copy, acts } = sceneAt(p);
      expect([copy, ...acts].filter((v) => v > 0).length, `títulos em ${p}`).toBeLessThanOrEqual(1);
      for (const i of covers) expect(Math.abs(coverPose(i, p).turn), `capa ${i} em ${p}`).toBeLessThan(90);
    }
  });

  it("termina com as capas abertas em duas asas, um modelo de cada lado", () => {
    for (const i of covers) {
      const { x, opacity } = coverPose(i, 1);
      expect(opacity).toBe(1);
      expect(i < COVER_TYPES.length ? x : -x, `capa ${i}`).toBeGreaterThan(0.8);
    }
    expect(sceneAt(1)).toMatchObject({ copy: 0, acts: [0, 0, 1], orbiting: 0, dawn: 1, folded: false, bright: true });
  });
});
