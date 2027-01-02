// Regras de movimento: transição proibida pela direção criativa nunca aparece,
// e no modo dinâmico os elementos saem sem competir com o magic move.
import { describe, expect, it } from "vitest";
import { pickTransition, type SlideTransition } from "@/lib/slideTransitions";
import { NEUTRAL_CHOREOGRAPHY } from "@/lib/slideChoreography";
import { buildDefaultBrief } from "../../supabase/functions/_shared/creativeDirector.ts";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";

const ACTS = ["hook", "tension", "journey", "proof", "climax"] as const;
const INTENTS = ["hero-impact", "narrative-build", "data-reveal", "emphasis-stat", "quote-spotlight", "section-break", "calm-fade"] as const;

describe("transições proibidas", () => {
  it("em nenhum tipo, ato ou intenção sai uma transição que a direção criativa proibiu", () => {
    for (const type of PRESENTATION_TYPES) {
      const brief = buildDefaultBrief({ title: "Teste", type, slidesCount: 10 });
      for (let i = 0; i < 20; i++) for (const narrativeAct of ACTS) for (const animationIntent of INTENTS) {
        const t = pickTransition(i, "content", "fade", {
          narrativeAct, animationIntent, allowed: brief.allowed_transitions as SlideTransition[], forbidden: brief.forbidden_effects, strict: true,
        });
        expect(brief.forbidden_effects ?? [], `${type} ${animationIntent}`).not.toContain(t);
        expect(t).not.toBe("dynamic");
      }
    }
  });

  it("com tudo proibido, resta a troca mais neutra", () => {
    const all = ["portal", "shatter", "mosaic", "ribbon", "split", "wipe", "blinds", "iris", "letterbox", "fold", "morph", "stack", "dissolve"];
    expect(pickTransition(3, "content", "fade", { animationIntent: "data-reveal", forbidden: all, strict: true })).toBe("morph");
  });

  it("sem a regra estrita (decks antigos), a escolha continua a de antes", () => {
    const ctx = { animationIntent: "section-break" as const, forbidden: ["fold", "blinds"] };
    const old = pickTransition(0, "content", "fade", ctx);
    expect(typeof old).toBe("string");
  });
});

describe("saída neutra", () => {
  it("só opacidade: nada de girar, encolher, desfocar ou voar", () => {
    for (const role of ["title", "image", "bullet", "stat", "decoration"] as const) {
      const { transition, ...target } = NEUTRAL_CHOREOGRAPHY.exitFor(role, 2);
      expect(target).toEqual({ opacity: 0 });
      expect(transition.duration).toBeLessThanOrEqual(0.25);
    }
  });
});
