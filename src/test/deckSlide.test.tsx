import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { tie } from "@/components/deck/kit";
import { SlideRenderer, type SlideData } from "@/components/SlideRenderer";
import { designMark } from "../../supabase/functions/_shared/designModel.ts";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: vi.fn() } } }));

const TITLE = "Horta do bairro";
const original = designMark("original", "Corporativo", TITLE);
const LOOKS = [
  { look: "Original", mark: original },
  ...["Escolar", "Acadêmico", "Científico", "Corporativo", "Marketing", "Criativo", "Pitch"].map((type) => ({ look: `Estúdio ${type}`, mark: designMark("studio", type, TITLE) })),
];
const LAYOUTS = [
  "title-only", "section", "statement", "closing", "gallery", "full-image", "video", "cards", "metrics", "image-left", "image-right",
  "title-content", "two-columns", "centered", "stat-highlight", "quote", "data-chart", "diagram-full", "modelo-que-nao-existe",
];
const draw = (layout_template: string, content: Record<string, unknown>, slide_type = "content") => {
  const slide = { id: "s", position: 0, slide_type, layout_template, content: { headline: "Título do slide", ...content } } as unknown as SlideData;
  return render(<div style={{ width: 960, height: 540 }}><SlideRenderer slide={slide} themeId="corporativo-azul" fontId="modern-sans" noAnimate /></div>).container;
};

/** Sem espaços nem caixa: o Marketing quebra o título em palavra gigante e resto. */
const plain = (text: string | null) => (text ?? "").toLowerCase().replace(/\s+/g, "");

describe("quebra de linha dos títulos", () => {
  it("artigo, preposição e número não ficam sozinhos numa linha", () => {
    expect(tie("Lançamento da Linha Verão")).toBe("Lançamento da\u00a0Linha Verão");
    expect(tie("Em 3 meses a horta deu certo")).toBe("Em\u00a03 meses a\u00a0horta deu certo");
    // Palavra comprida continua livre: prender alargaria o que já é o mais largo.
    expect(tie("A sustentabilidade")).toBe("A sustentabilidade");
    expect(tie("Só")).toBe("Só");
    expect(tie("")).toBe("");
  });
});

describe("slide com marca de modelo", () => {
  it("usa o desenho novo só quando a marca existe", () => {
    expect(draw("title-content", { body_text: "Texto" }).querySelector(".deck")).toBeNull();
    expect(draw("title-content", { body_text: "Texto", design: original }).querySelector(".deck")).not.toBeNull();
    // Marca de uma versão futura ou quebrada não derruba o slide.
    const unknown = draw("title-content", { body_text: "Texto", design: { v: 99 } });
    expect(unknown.querySelector(".deck")).toBeNull();
    expect(unknown.textContent).toContain("Texto");
  });

  it("o mesmo slide tem sete desenhos diferentes no Estúdio, e o Original não muda com o tipo", () => {
    const slide = { headline: TITLE, body_text: "Texto corrido", bullets: ["Um", "Dois"] };
    const html = (design: unknown) => draw("title-content", { ...slide, design }).innerHTML;
    expect(new Set(LOOKS.map(({ mark }) => html(mark))).size).toBe(8);
    expect(html(designMark("original", "Escolar", TITLE))).toBe(html(original));
  });

  it("título no fundo, ao lado de cartões colados, não toma o lugar de uma forma que se vê", () => {
    const design = designMark("studio", "Marketing", TITLE);
    const cards = ["Um", "Dois", "Três", "Quatro"].map((label) => ({ label }));
    const slots = (layout: string, content: object) => [...draw(layout, { design, layout_variant: "a", ...content }).querySelectorAll("[data-slot]")].map((el) => el.getAttribute("data-slot"));
    expect(slots("cards", { cards })).toEqual(["item-0", "item-1", "item-2", "item-3"]);
    expect(slots("title-content", { body_text: "Texto corrido" })).toContain("panel");
  });

  it("textos fixos seguem o idioma da apresentação", () => {
    const en = designMark("original", "Escolar", "Garden", { language: "en" });
    const text = draw("title-content", { design: en, body_text: "Text", source: "Garden log", aside: "Rain matters.", references: ["Guide, 2024"] }).textContent;
    for (const shown of ["Source: Garden log", "Don't mix up", "References"]) expect(text).toContain(shown);
    expect(draw("title-content", { design: original, body_text: "Texto", source: "Dados ilustrativos" }).textContent).not.toContain("Fonte: Dados");
  });
});

describe.each(LOOKS)("$look", ({ mark }) => {
  it.each(LAYOUTS)("%s mostra tudo o que o slide tem, nos dois arranjos", (layout) => {
    for (const layout_variant of ["a", "b"]) {
      const el = draw(layout, { design: mark, layout_variant, subtitle: "Linha de apoio", body_text: "Texto corrido", bullets: ["Primeiro ponto", "Segundo ponto"], image_url: "/foto.jpg" });
      expect(el.querySelector("img")?.getAttribute("src")).toBe("/foto.jpg");
      expect(plain(el.textContent)).toContain(plain("Título do slide"));
      if (layout !== "title-only") expect(el.textContent).toContain("Primeiro ponto");
    }
  });

  it.each(LAYOUTS.filter((l) => l !== "title-only"))("%s mostra recado, fonte e referências", (layout) => {
    for (const layout_variant of ["a", "b"]) for (const extra of [
      { stat_value: "92%" }, { quote_text: "Quem planta junto conversa." }, { bullets: ["Um", "Dois"] }, { image_url: "/foto.jpg" }, {},
    ]) {
      const text = draw(layout, { design: mark, layout_variant, aside: "Vale a pena lembrar.", source: "Caderno da horta", references: ["Guia de hortas, 2024"], ...extra }).textContent;
      for (const shown of ["Vale a pena lembrar.", "Fonte: Caderno da horta", "Referências", "Guia de hortas, 2024"]) expect(text, `${layout_variant} ${Object.keys(extra)}`).toContain(shown);
    }
  });

  it.each(LAYOUTS.filter((l) => l !== "title-only"))("%s não esconde número nem citação", (layout) => {
    const el = draw(layout, { design: mark, stat_value: "92%", stat_label: "de aprovação", quote_text: "Quem planta junto conversa.", quote_author: "Moradora", body_text: "Texto corrido" });
    const shown = [el.textContent!.includes("92%"), el.textContent!.includes("Quem planta junto conversa.")];
    expect(shown).toEqual([true, true]);
  });

  it("o que acompanha um desenho nunca some, com ou sem foto (edição manual e chat)", () => {
    const steps = { intent: "EXPLAIN", command: "PROCESS_FLOW", items: [{ label: "Semear" }, { label: "Regar" }, { label: "Colher" }] };
    const blocks: [string, Record<string, unknown>][] = [
      ["visual-hero", { visual: steps }], ["diagram-full", { visual: steps }], ["data-chart", { chart: { type: "bar", labels: ["A", "B"], values: [1, 2] } }],
      ["metrics", { metrics: [{ value: "38 min", label: "de rega" }, { value: "4", label: "canteiros" }] }], ["cards", { cards: [{ label: "Água" }, { label: "Sol" }] }],
    ];
    for (const [layout, block] of blocks) for (const layout_variant of ["a", "b"]) for (const image_url of [null, "/foto.jpg"]) {
      const text = draw(layout, { design: mark, layout_variant, image_url, ...block, body_text: "Texto corrido", bullets: ["Primeiro ponto"], stat_value: "92%", stat_label: "de aprovação", quote_text: "Quem planta junto conversa.", quote_author: "Moradora" }).textContent;
      for (const shown of ["Texto corrido", "Primeiro ponto", "92%", "de aprovação", "Quem planta junto conversa.", "Moradora"]) expect(text, `${layout}/${layout_variant}${image_url ? " com foto" : ""}`).toContain(shown);
    }
  });

  it("a galeria mostra todas as fotos e o texto do slide", () => {
    const gallery = [1, 2, 3].map((n) => ({ image_query: `foto ${n}`, image_url: `/${n}.jpg`, caption: `Legenda ${n}` }));
    for (const layout of ["gallery", "image-left"]) for (const layout_variant of ["a", "b"]) {
      const el = draw(layout, { design: mark, layout_variant, gallery, subtitle: "Linha de apoio", body_text: "Texto corrido", bullets: ["Primeiro ponto"], aside: "Chove em março.", source: "Caderno, 2024", references: ["Guia da horta, 2024"] });
      expect([...el.querySelectorAll("img")].map((img) => img.getAttribute("src")).sort()).toEqual(["/1.jpg", "/2.jpg", "/3.jpg"]);
      for (const shown of ["Linha de apoio", "Texto corrido", "Primeiro ponto", "Chove em março.", "Caderno, 2024", "Guia da horta, 2024", "Legenda 1", "Legenda 2", "Legenda 3"]) expect(el.textContent, `${layout}/${layout_variant}`).toContain(shown);
    }
  });

  it("diagrama e gráfico vão junto com a foto pedida", () => {
    const visual = { command: "PROCESS_FLOW", intent: "process", items: [{ label: "Plantar" }, { label: "Regar" }, { label: "Colher" }], render_mode: "native" };
    const chart = { type: "bar", labels: ["Jan", "Fev"], values: [10, 20] };
    const withVisual = draw("diagram-full", { design: mark, visual, image_url: "/foto.jpg" });
    expect(withVisual.textContent).toContain("Regar");
    expect(withVisual.querySelector("img")).not.toBeNull();
    const withChart = draw("data-chart", { design: mark, chart, image_url: "/foto.jpg" }, "data_chart");
    expect(withChart.textContent).toContain("Fev");
    expect(withChart.querySelector("img")).not.toBeNull();
  });

  it("foto que falhou não deixa buraco e a que está a caminho guarda o lugar", () => {
    const gallery = [{ image_query: "a", image_url: "/1.jpg" }, { image_query: "b", image_url: null, asset: { status: "failed" } }, { image_query: "c", image_url: "/3.jpg" }];
    expect(draw("gallery", { design: mark, gallery }).querySelectorAll("img")).toHaveLength(2);
    const pending = draw("image-right", { design: mark, body_text: "Texto", image_url: null, asset: { status: "pending" } });
    expect(pending.querySelector("img")).toBeNull();
    expect(pending.querySelector("[data-photo]"), "lugar da foto").not.toBeNull();
  });
});
