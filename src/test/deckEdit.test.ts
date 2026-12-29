// Edição dos slides com marca de modelo de design: numeração, modelos de página
// oferecidos e patches do chat.
import { describe, expect, it } from "vitest";
import { mergeAiEdits, type EditableSlide } from "@/lib/aiEditMerge";
import { arrangementOf, numberSlides, shapeOf } from "../../supabase/functions/_shared/arrangement.ts";
import { designMark, type DesignModel } from "../../supabase/functions/_shared/designModel.ts";
import { applyEdits, compactSlide, editSystemPrompt, editTool, normalizeSceneEdits, summarizeDeck } from "../../supabase/functions/_shared/editDirector.ts";
import { pageKey, pageOptions } from "../../supabase/functions/_shared/layoutPicker.ts";
import { DECK_LAYOUTS, SLIDE_LAYOUTS } from "../../supabase/functions/_shared/slideComposition.ts";

const design = designMark("original", "Científico", "Horta");
const studio = designMark("studio", "Científico", "Horta");
type Content = Record<string, unknown>;
const row = (layout_template: string, content: Content, slide_type = "content") => ({ slide_type, layout_template, content: { headline: "Título", design, ...content } });
const chart = { type: "bar", labels: ["A", "B", "C"], values: [1, 2, 3] };
const timeline = { intent: "EXPLAIN", command: "TIMELINE", items: [{ label: "1900" }, { label: "1950" }, { label: "2000" }] };

describe("numeração de partes e figuras", () => {
  const section = row("section", { body_text: "Começo" });
  const deck = [row("split-hero", {}, "title_slide"), section, row("data-chart", { chart }), row("title-content", { body_text: "Texto" }), section, row("image-right", { body_text: "Foto", image_url: "https://img/a.jpg" })];
  const numbers = (slides: { content: Content }[]) => slides.map((s) => [s.content.section, s.content.figure]);

  it("segue a ordem atual e devolve a mesma lista quando nada muda", () => {
    const done = numberSlides(deck);
    expect(numbers(done)).toEqual([[undefined, undefined], [1, undefined], [undefined, 1], [undefined, undefined], [2, undefined], [undefined, 2]]);
    expect(numberSlides(done)).toBe(done);
    const moved = numberSlides([done[0], done[5], done[1], done[2], done[4], done[3]]);
    expect(numbers(moved)).toEqual([[undefined, undefined], [undefined, 1], [1, undefined], [undefined, 2], [2, undefined], [undefined, undefined]]);
    // Uma parte só não leva número; foto que não veio deixa de ser figura.
    expect(numbers(numberSlides(done.slice(0, 4)))[1]).toEqual([undefined, undefined]);
    const lost = { ...done[5], content: { ...done[5].content, image_url: null, asset: { status: "failed" } } };
    expect(numberSlides([lost])[0].content).not.toHaveProperty("figure");
  });

  it("não toca em apresentação antiga", () => {
    const old = [{ slide_type: "content", layout_template: "data-chart", content: { headline: "x", chart } }];
    expect(numberSlides(old)).toBe(old);
  });
});

describe("modelos de página oferecidos", () => {
  const cases: [string, ReturnType<typeof row>][] = [
    ["lista", row("two-columns", { bullets: ["Um", "Dois", "Três"] })],
    ["texto", row("title-content", { body_text: "Uma frase sobre o tema do slide." })],
    ["diagrama", row("visual-hero", { visual: timeline })],
    ["gráfico", row("data-chart", { chart })],
    ["cartões", row("cards", { cards: [{ label: "A" }, { label: "B" }] })],
    ["foto", row("image-left", { image_url: "https://img/a.jpg", body_text: "Texto" })],
    ["citação", row("quote", { quote_text: "Frase", quote_author: "Ana Lima" })],
    ["número", row("stat-highlight", { stat_value: "42%", stat_label: "dos lares" })],
  ];
  it.each(cases)("%s: cada opção desenha algo diferente, e a atual está na lista", (_name, slide) => {
    const options = pageOptions(shapeOf(slide));
    const keys = options.map((o) => o.arrangement.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain(pageKey(shapeOf(slide)));
    for (const o of options) {
      const next = { ...slide, layout_template: o.layout, content: { ...slide.content, ...o.patch } };
      expect(pageKey(shapeOf(next))).toBe(o.arrangement.key);
      // Trocar de modelo nunca esconde o protagonista.
      expect(arrangementOf(shapeOf(next)).scene).not.toBe("cover");
    }
  });

  it("capa: seis no Original, duas no Estúdio", () => {
    expect(pageOptions(shapeOf(row("split-hero", {}, "title_slide")))).toHaveLength(6);
    expect(pageOptions(shapeOf(row("split-hero", { design: studio }, "title_slide")))).toHaveLength(2);
  });
});

describe("chat: slides com marca", () => {
  const flat = (r: ReturnType<typeof row>) => ({ slide_type: r.slide_type, layout_template: r.layout_template, ...r.content }) as Record<string, unknown>;
  const edit = (slide: ReturnType<typeof row>, patch: Content, instruction = "") => {
    const { slides, changed } = applyEdits([flat(slide)], [{ index: 0, ...patch }], [0], instruction);
    return normalizeSceneEdits(slides, changed, {})[0] as Record<string, unknown>;
  };
  const list = row("two-columns", { bullets: ["Um", "Dois", "Três"] });

  it("esquema: só o que estes slides desenham, sem fundo nem movimento; o das antigas não muda", () => {
    const props = (deck: boolean) => (editTool(deck)[0].function.parameters.properties.edits as unknown as { items: { properties: Record<string, { enum?: string[]; items?: { enum?: string[] } }> } }).items.properties;
    expect(props(true).layout_template.enum).toEqual([...DECK_LAYOUTS]);
    expect(props(true).remove.items!.enum).toEqual(expect.arrayContaining(["image", "cards", "references"]));
    expect(props(true)).not.toHaveProperty("background");
    expect(props(false).layout_template.enum).toEqual([...SLIDE_LAYOUTS]);
    expect(props(false)).not.toHaveProperty("cards");
    expect(editSystemPrompt(true).startsWith(editSystemPrompt(false))).toBe(true);
  });

  it("a IA lê os campos novos, sem endereços de imagem", () => {
    const slide = flat(row("gallery", { cards: [{ label: "A" }], source: "IBGE, 2022", gallery: [{ image_query: "garden", image_url: "https://img/a.jpg", caption: "Horta" }] }));
    expect(compactSlide(slide)).toMatchObject({ cards: [{ label: "A" }], source: "IBGE, 2022", gallery: [{ image_query: "garden", caption: "Horta" }] });
    expect(JSON.stringify(compactSlide(slide))).not.toContain("https://");
    expect(summarizeDeck([slide])).toContain("[cards×1]");
  });

  it("cartões: aplica, valida e troca o modelo de página", () => {
    const s = edit(list, { remove: ["bullets"], cards: [{ label: "Água", detail: "Todo dia", icon: "Droplet" }, { label: "Sol", icon: "Inventado" }, { detail: "" }] });
    expect(s.cards).toEqual([{ label: "Água", detail: "Todo dia", icon: "Droplet" }, { label: "Sol" }]);
    expect(s).toMatchObject({ layout_template: "cards", bullets: null });
  });

  it("um protagonista: o novo entra e o antigo segue nas notas", () => {
    const s = edit(row("cards", { cards: [{ label: "Água", detail: "Todo dia" }, { label: "Sol" }] }), { visual: timeline });
    expect(s.visual).toMatchObject({ command: "TIMELINE", render_mode: "native" });
    expect(s.cards).toBeNull();
    expect(s.speaker_notes).toBe("• Água: Todo dia\n• Sol");
  });

  it("diagrama que estes slides não desenham vira um irmão ou tópicos; a foto do slide continua", () => {
    const withPhoto = row("image-right", { body_text: "Texto", asset: { status: "pending", source: "pexels" }, image_query: "garden" });
    const s = edit(withPhoto, { visual: { command: "EXPLODED_VIEW", subject: "motor", items: [{ label: "Pistão" }, { label: "Biela" }, { label: "Virabrequim" }] } });
    expect(s.asset).toMatchObject({ status: "pending" });
    expect((s.visual as { render_mode?: string } | null)?.render_mode ?? "native").toBe("native");
    expect(JSON.stringify(s)).toContain("Virabrequim");
    expect(edit(row("visual-hero", { visual: timeline, image_url: "https://img/a.jpg", asset: { status: "ready" } }), { remove: ["visual"] })).toMatchObject({ visual: null, image_url: "https://img/a.jpg", bullets: ["1900", "1950", "2000"] });
  });

  it("galeria: foto com a mesma busca fica; a nova é pedida; tirar a imagem tira todas", () => {
    const photo = (q: string) => ({ image_query: q, image_url: `https://img/${q}.jpg`, asset: { status: "ready" } });
    const gallery = row("gallery", { gallery: [photo("garden"), photo("market"), photo("street")] });
    const s = edit(gallery, { gallery: [{ image_query: "garden", caption: "Horta" }, { image_query: "school kids planting" }, { image_query: "street" }] });
    expect(s.gallery).toMatchObject([
      { image_url: "https://img/garden.jpg", caption: "Horta" },
      { image_url: null, asset: { status: "pending", query: "school kids planting", allow_ai_fallback: false } },
      { image_url: "https://img/street.jpg" },
    ]);
    expect(edit(gallery, { remove: ["image"] }).gallery).toBeNull();
  });

  it("mudar o layout muda o desenho, mesmo quando a IA escolhe um que daria no mesmo", () => {
    const before = pageKey(shapeOf(list));
    const asRow = (s: Record<string, unknown>) => shapeOf({ slide_type: "content", layout_template: s.layout_template as string, content: s });
    for (const patch of [{ layout_template: "cards" }, { layout_template: "two-columns" }, { layout_variant: "b" }, { layout_template: "centered" }]) {
      expect(pageKey(asRow(edit(list, patch))), JSON.stringify(patch)).not.toBe(before);
    }
    const cover = edit(row("split-hero", { design: studio, layout_variant: "a" }, "title_slide"), { cover_variant: "gradient-mesh" });
    expect(cover.layout_variant).toBe("b");
  });

  it("nada inventado: gráfico sem fonte é ilustrativo, número pede conferência, frase sem autor não é citação", () => {
    expect(edit(list, { chart }).chart).toMatchObject({ source: "Dados ilustrativos" });
    expect((edit(list, { chart }, "faça um gráfico com 1, 2 e 3").chart as { source?: string }).source).toBeUndefined();
    const sourced = row("data-chart", { chart: { ...chart, source: "IBGE, 2022" } });
    // Mudar só o tipo mantém a fonte; valores novos não herdam a antiga.
    expect(edit(sourced, { chart: { type: "pie" } }).chart).toMatchObject({ type: "pie", values: [1, 2, 3], source: "IBGE, 2022" });
    expect(edit(sourced, { chart: { ...chart, values: [7, 8, 9] } }).chart).toMatchObject({ source: "Dados ilustrativos" });

    expect(edit(list, { stat_value: "87%", stat_label: "das famílias" }).speaker_notes).toContain("confira 87%");
    expect(edit(list, { stat_value: "87%", stat_label: "das famílias" }, "coloque 87% das famílias").speaker_notes).toBeUndefined();
    expect(edit(list, { stat_value: "87%", stat_label: "das famílias", source: "IBGE, 2022" }).speaker_notes).toBeUndefined();

    expect(edit(list, { quote_text: "Plantar é cuidar", quote_author: "Autor desconhecido" })).toMatchObject({ quote_text: null, body_text: "Plantar é cuidar" });
    expect(edit(row("statement", {}), { quote_text: "Plantar é cuidar", quote_author: "Ana Lima" })).toMatchObject({ quote_text: "Plantar é cuidar", layout_template: "quote" });
  });

  it("referência só entra quando o usuário a escreveu", () => {
    const last = row("closing", { body_text: "Obrigado.", references: ["IBGE, 2022"] }, "conclusion");
    const s = edit(last, { references: ["IBGE, 2022", "SILVA, João. Hortas urbanas. 2019", "PEREIRA, M. Livro que não existe. 2020"] }, "adicione a referência João Silva, Hortas urbanas, 2019");
    expect(s.references).toEqual(["IBGE, 2022", "SILVA, João. Hortas urbanas. 2019"]);
  });

  it("o resultado chega ao slide do editor com os campos novos e a marca", () => {
    const saved = { id: "a", animation_transition: "fade", speaker_notes: null, ...list } as unknown as EditableSlide;
    const returned = JSON.parse(JSON.stringify(edit(list, { remove: ["bullets"], cards: [{ label: "Água" }, { label: "Sol" }], aside: "Regue cedo" })));
    const [merged] = mergeAiEdits([saved], ["a"], [returned], [0]);
    expect(merged.content).toMatchObject({ design, cards: [{ label: "Água" }, { label: "Sol" }], aside: "Regue cedo" });
    expect(merged.content).not.toHaveProperty("bullets");
    const back = JSON.parse(JSON.stringify(edit({ ...list, content: merged.content as Content & typeof list.content }, { remove: ["aside"] })));
    expect(mergeAiEdits([merged], ["a"], [back], [0])[0].content).not.toHaveProperty("aside");
  });
});

describe("chat: apresentação antiga", () => {
  it("continua com os modelos, os campos e as regras de antes", () => {
    const old = { slide_type: "content", layout_template: "title-content", headline: "Antigo", bullets: ["a"] };
    const { slides } = applyEdits([old], [{ index: 0, cards: [{ label: "A" }], aside: "x", layout_template: "statement", chart }], [0], "");
    expect(slides[0]).toMatchObject({ layout_template: "data-chart", chart: { values: [1, 2, 3] } });
    expect(slides[0]).not.toHaveProperty("cards");
    expect(slides[0]).not.toHaveProperty("aside");
    expect(slides[0].chart.source).toBeUndefined();
  });
  const models: DesignModel[] = ["original", "studio"];
  it.each(models)("a marca %s não muda com a edição", (model) => {
    const mark = designMark(model, "Escolar", "x");
    const { slides } = applyEdits([{ slide_type: "content", layout_template: "title-content", design: mark }], [{ index: 0, headline: "Novo" }], [0]);
    expect(slides[0].design).toEqual(mark);
  });
});
