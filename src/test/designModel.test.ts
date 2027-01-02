// Marca de modelo de design no conteúdo do slide: quem gera escolhe entre
// Original e Estúdio; slide sem marca é de apresentação antiga.
import { describe, expect, it } from "vitest";
import {
  deckDesign, DEFAULT_DESIGN_MODEL, designMark, identityForType, IDENTITY_IDS, normalizeDesignModel, readDesign,
} from "../../supabase/functions/_shared/designModel.ts";
import { composeDeck } from "../../supabase/functions/_shared/deckComposer.ts";
import { aiSlideToContentCore } from "../../supabase/functions/_shared/slideContent.ts";
import { applyEdits } from "../../supabase/functions/_shared/editDirector.ts";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";

describe("modelo de design", () => {
  it("o formulário só aceita os dois modelos; o resto vira o padrão", () => {
    expect(normalizeDesignModel("studio")).toBe("studio");
    expect(normalizeDesignModel("original")).toBe("original");
    for (const v of [undefined, null, "", "outro", 3, {}]) expect(normalizeDesignModel(v)).toBe(DEFAULT_DESIGN_MODEL);
    expect(DEFAULT_DESIGN_MODEL).toBe("original");
  });

  it("cada tipo do formulário tem a sua identidade, e os rótulos dos templates também", () => {
    expect(PRESENTATION_TYPES.map((t) => identityForType(t))).toEqual([...IDENTITY_IDS]);
    expect(identityForType("Treinamento")).toBe("escolar");
    expect(identityForType("Vendas")).toBe("marketing");
    expect(identityForType("Pitch")).toBe("pitch");
    expect(identityForType("qualquer coisa")).toBe("corporativo");
    expect(identityForType(undefined)).toBe("corporativo");
  });

  it("a marca é estável por título e lida de volta do conteúdo", () => {
    const mark = designMark("studio", "Escolar", "Fotossíntese");
    expect(mark).toMatchObject({ v: 1, model: "studio", identity: "escolar" });
    expect(mark.seed).toBeGreaterThanOrEqual(0);
    expect(mark.seed).toBeLessThan(10000);
    expect(designMark("studio", "Escolar", "Fotossíntese")).toEqual(mark);
    expect(designMark("studio", "Escolar", "Vulcões").seed).not.toBe(mark.seed);
    expect(readDesign({ headline: "x", design: mark })).toEqual(mark);
  });

  it("conteúdo antigo ou marca estragada não tem modelo", () => {
    for (const c of [null, undefined, {}, { design: null }, { design: "studio" }, { design: { v: 1, model: "outro" } }]) {
      expect(readDesign(c)).toBeNull();
    }
    // Versão futura: o site antigo desenha com o que conhece em vez de quebrar.
    expect(readDesign({ design: { v: 2, model: "studio", identity: "nova", seed: "x" } })).toEqual({ v: 1, model: "studio", identity: "corporativo", seed: 0 });
  });

  it("o deck usa a primeira marca encontrada", () => {
    const mark = designMark("studio", "Pitch de negócios", "Rota Verde");
    expect(deckDesign([{ content: {} }, { content: { design: mark } }])).toEqual(mark);
    expect(deckDesign([{ content: { headline: "a" } }, { content: null }])).toBeNull();
  });

  it("a edição pelo chat preserva a marca", () => {
    const design = designMark("studio", "Escolar", "Fotossíntese");
    const slide = { slide_type: "content", layout_template: "title-content", headline: "Antes", body_text: "texto", design };
    const { slides } = applyEdits([slide], [{ index: 0, headline: "Depois" }], [0]);
    expect(slides[0]).toMatchObject({ headline: "Depois", design });
    expect(aiSlideToContentCore(slides[0], { headline: "Antes", design })).toMatchObject({ headline: "Depois", design });
  });
});

describe("marca na composição", () => {
  it("todos os slides de um deck novo saem com a mesma marca", () => {
    const design = designMark("studio", "Escolar", "Fotossíntese");
    const { slides } = composeDeck({
      aiSlides: [{ headline: "x" }, { headline: "a", body_text: "texto" }, { headline: "b", stat_value: "90%", stat_label: "l" }],
      beats: [{ narrative_act: "hook" }, { narrative_act: "journey" }, { narrative_act: "proof" }],
      brief: {},
      options: {
        title: "Fotossíntese", includeImages: false, includeCharts: false, preferDynamic: true, budgetMode: "economy",
        textDepth: "balanced", palette: { bg: "#ffffff", text: "#111111", accent: "#2255ff" }, design,
      },
    });
    expect(slides.map((s) => s.content.design)).toEqual([design, design, design]);
  });
});
