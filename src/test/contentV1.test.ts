// Motor principal (v1): prompt enxuto e schema sem campos mortos, que
// obedecem ao formulário (gráficos, imagens, tema, falas e profundidade).
import { describe, expect, it } from "vitest";
import {
  buildSystemPromptV1,
  buildToolV1,
  elementTargets,
  userPromptV1,
  type ContentV1Request,
} from "../../supabase/functions/generate-presentation/contentV1.ts";
import { maxTokensFor } from "../../supabase/functions/generate-presentation/contentCall.ts";
import { V1_VISUAL_COMMANDS } from "../../supabase/functions/_shared/deckComposer.ts";
import { CHART_TYPES } from "../../supabase/functions/_shared/chartSpec.ts";
import { buildDefaultBrief } from "../../supabase/functions/_shared/creativeDirector.ts";
import { DESIGN_MODELS, identityForType } from "../../supabase/functions/_shared/designModel.ts";
import { DOMAINS } from "../../supabase/functions/_shared/sceneCatalog.ts";
import { buildDefaultOutline, outlinePrompt } from "../../supabase/functions/_shared/storyEngine.ts";
import { diagramsFor, outlineFor, TYPE_IDENTITIES } from "../../supabase/functions/_shared/typeIdentity.ts";
import { fontCandidates } from "../../supabase/functions/_shared/typography.ts";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";

const REQ: ContentV1Request = {
  title: "historia da espanha", type: "Escolar", language: "pt-BR", slidesCount: 10,
  includeCharts: true, includeImages: true, includeSpeeches: false, isAutoTheme: true,
  personaText: "EDUCADOR", depthText: "EQUILIBRADO", textDepth: "balanced", presenterNames: [], designModel: "original",
};

const slideSchema = (req: ContentV1Request, withTheme = true) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- árvore de JSON Schema
  const params = (buildToolV1(req, withTheme) as any)[0].function.parameters;
  return { top: params, slide: params.properties.slides.items };
};

describe("schema do v1 — só o que exige julgamento da IA", () => {
  it("sem os campos que o código sobrescrevia ou nunca lia", () => {
    const { slide } = slideSchema(REQ);
    for (const dead of ["slide_title", "animation", "animation_intent", "narrative_act", "layout_template", "layout_variant", "cover_variant", "visual_accents", "image_strategy", "ai_image_prompt", "image_style"]) {
      expect(slide.properties, dead).not.toHaveProperty(dead);
    }
    expect(slide.required).toEqual(["index", "slide_type", "headline", "speaker_notes"]);
  });

  it("diagramas do tipo e do assunto, e os tipos de gráfico", () => {
    const { slide } = slideSchema(REQ);
    expect(slide.properties.visual.properties.command.enum).toEqual(diagramsFor("escolar"));
    expect(slide.properties.chart.properties.type.enum).toEqual([...CHART_TYPES]);
    expect(slide.properties.chart.properties).toHaveProperty("source");
  });

  it("o formulário manda: sem gráficos não há chart; sem imagens não há image_query", () => {
    const { slide } = slideSchema({ ...REQ, includeCharts: false, includeImages: false });
    expect(slide.properties).not.toHaveProperty("chart");
    expect(slide.properties).not.toHaveProperty("image_query");
    expect(slide.properties).not.toHaveProperty("gallery");
    expect(slide.properties).not.toHaveProperty("video");
    // Diagrama de dados também é gráfico: some junto.
    expect(slideSchema(REQ).slide.properties.visual.properties.command.enum).toContain("SCALE_COMPARISON");
    expect(slide.properties.visual.properties.command.enum).not.toContain("SCALE_COMPARISON");
    const prompt = buildSystemPromptV1({ ...REQ, includeCharts: false, includeImages: false }, buildDefaultBrief({ title: REQ.title, type: REQ.type, slidesCount: 10 }), buildDefaultOutline({ title: REQ.title, type: REQ.type, slidesCount: 10 }));
    expect(prompt).not.toContain("image_query");
    expect(prompt).not.toContain("video: true");
    expect(prompt).not.toContain("- chart:");
    expect(prompt).not.toContain("SCALE_COMPARISON");
  });

  it("par de fontes obrigatório, só entre os que combinam com o tipo e o assunto", () => {
    for (const designModel of DESIGN_MODELS) for (const type of PRESENTATION_TYPES) {
      const req = { ...REQ, type, designModel };
      const { top } = slideSchema(req);
      expect(top.required).toContain("font_pairing");
      expect(top.properties.font_pairing.enum).toEqual(fontCandidates({ type, title: REQ.title, model: designModel }));
    }
    expect(slideSchema(REQ, false).top.required).not.toContain("font_pairing");
  });

  it("no Estúdio a paleta vem do tipo: a IA não devolve uma", () => {
    const studio = { ...REQ, designModel: "studio" as const };
    expect(slideSchema(studio).top.properties).not.toHaveProperty("dynamic_theme");
    expect(userPromptV1(studio, { from: 1, to: 10 }, true)).toContain("Inclua deck_title e font_pairing.");
  });

  it("tema fixo: a IA não devolve paleta; falas só quando pagas", () => {
    expect(slideSchema({ ...REQ, isAutoTheme: false }).top.properties).not.toHaveProperty("dynamic_theme");
    expect(slideSchema(REQ).top.properties).toHaveProperty("dynamic_theme");
    expect(slideSchema(REQ).slide.properties).not.toHaveProperty("presenters_data");
    expect(slideSchema({ ...REQ, includeSpeeches: true, presenterNames: ["Ana"] }).slide.properties).toHaveProperty("presenters_data");
  });

  it("deck_title obrigatório só na chamada que traz os campos de topo", () => {
    expect(slideSchema(REQ, true).top.required).toContain("deck_title");
    expect(slideSchema(REQ, false).top.properties).not.toHaveProperty("deck_title");
    expect(userPromptV1(REQ, { from: 1, to: 10 }, true)).toContain("deck_title");
    expect(userPromptV1(REQ, { from: 6, to: 10 }, false)).toContain("SOMENTE os slides S6 a S10");
  });
});

describe("prompt do v1", () => {
  const brief = buildDefaultBrief({ title: REQ.title, type: REQ.type, slidesCount: 10 });
  const outline = buildDefaultOutline({ title: REQ.title, type: REQ.type, slidesCount: 10 });

  it("só o modo dinâmico pede slides vizinhos com os mesmos itens", () => {
    const input = { title: REQ.title, type: REQ.type, slidesCount: 10 };
    const prompt = (extra: Partial<ContentV1Request>) => buildSystemPromptV1({ ...REQ, ...extra }, buildDefaultBrief(input), buildDefaultOutline(input));
    expect(prompt({ preferDynamic: true })).toContain("o elemento viaja de um slide ao outro");
    expect(prompt({ preferDynamic: false })).not.toContain("viaja");
    expect(prompt({ preferDynamic: true, slidesCount: 4 })).not.toContain("viaja");
  });

  it("fidelidade ao título e capa com o símbolo literal do tema", () => {
    const p = buildSystemPromptV1(REQ, brief, outline);
    expect(p).toContain("deck_title");
    expect(p).toContain("MESMAS palavras");
    expect(p).toContain("LITERAL");
  });

  it("enxuto: bem menor que o prompt antigo (~15 mil caracteres), em todos os tipos e assuntos", () => {
    let prompt = 0, tool = 0;
    for (const type of PRESENTATION_TYPES) for (const domain of DOMAINS) {
      const req = { ...REQ, type };
      const p = buildSystemPromptV1(req, { ...buildDefaultBrief({ title: REQ.title, type, slidesCount: 10 }), domain }, buildDefaultOutline({ title: REQ.title, type, slidesCount: 10 }));
      prompt = Math.max(prompt, p.length);
      tool = Math.max(tool, JSON.stringify(buildToolV1(req, true, domain)).length);
    }
    expect(prompt).toBeLessThan(8000);
    expect(tool).toBeLessThan(4500);
  });

  it("metas de distribuição seguem o formulário e o tipo", () => {
    const at = (type: string, on = true) => elementTargets({ type, slidesCount: 10, includeCharts: on, includeImages: on });
    expect(at("Escolar")).toMatchObject({ photos: 4, charts: 1 });
    expect(at("Científico")).toMatchObject({ charts: 3 });
    expect(new Set(PRESENTATION_TYPES.map((t) => JSON.stringify(at(t)))).size).toBeGreaterThanOrEqual(5);
    for (const type of PRESENTATION_TYPES) {
      // Pediu gráficos: ao menos um, mesmo em tipo que quase não usa.
      expect(at(type).charts).toBeGreaterThanOrEqual(1);
      expect(at(type, false)).toMatchObject({ photos: 0, charts: 0 });
    }
  });

  it("cada tipo pede o seu texto, os seus diagramas e o seu roteiro", () => {
    const guides = new Set<string>(), catalogs = new Set<string>(), jobs = new Set<string>();
    for (const type of PRESENTATION_TYPES) {
      const id = identityForType(type);
      const input = { title: REQ.title, type, slidesCount: 10 };
      const plan = buildDefaultOutline(input);
      const p = buildSystemPromptV1({ ...REQ, type }, buildDefaultBrief(input), plan);
      expect(p, type).toContain(TYPE_IDENTITIES[id].guidance);
      expect(p, type).toContain(TYPE_IDENTITIES[id].palette);
      for (const s of outlineFor(id, 9)) expect(outlinePrompt(input), type).toContain(s.job);
      expect(plan.beats).toHaveLength(10);
      expect(plan.beats[9].narrative_act).toBe("climax");
      guides.add(TYPE_IDENTITIES[id].guidance);
      catalogs.add(diagramsFor(id).join());
      jobs.add(plan.beats.map((b) => b.function).join());
    }
    expect([guides.size, catalogs.size, jobs.size]).toEqual([7, 7, 7]);
  });

  it("os 18 diagramas chegam à IA: cada um é oferecido em algum tipo ou assunto", () => {
    const offered = new Set(PRESENTATION_TYPES.flatMap((t) => DOMAINS.flatMap((d) => diagramsFor(identityForType(t), d))));
    expect([...offered].sort()).toEqual([...V1_VISUAL_COMMANDS].sort());
  });

  it("o motor de testes (v2) não recebe as seções do tipo", () => {
    const p = outlinePrompt({ title: REQ.title, type: "Escolar", slidesCount: 10, withVisualPlan: true });
    expect(p).not.toContain("Palavras novas");
    expect(p).toContain("visual_intent");
  });

  it("teto de saída com piso para o fallback de raciocínio e limite do modelo", () => {
    expect(maxTokensFor(5, 680, 8000)).toBe(8000);
    expect(maxTokensFor(20, 1220, 8000)).toBe(24400);
    expect(maxTokensFor(40, 1220, 8000)).toBe(32000);
  });
});
