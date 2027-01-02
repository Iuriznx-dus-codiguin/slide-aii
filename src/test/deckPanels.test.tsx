// Painéis do editor para os slides com marca de modelo de design.
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DeckBlock, DeckGallery, DeckTexts, PagePicker } from "@/components/editor/DeckPanels";
import { LinesField } from "@/components/editor/fields";
import { VisualPanel } from "@/components/editor/VisualPanel";
import { pageLabels } from "@/lib/pageLabels";
import { shapeOf } from "../../supabase/functions/_shared/arrangement.ts";
import { designMark } from "../../supabase/functions/_shared/designModel.ts";
import { pageKey, pageOptions } from "../../supabase/functions/_shared/layoutPicker.ts";

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.hasPointerCapture ??= () => false;

const invoke = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke: (...a: unknown[]) => invoke(...a) } } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

type Content = Record<string, unknown>;
interface Row { slide_type: string; layout_template: string; content: Content }
const design = designMark("studio", "Escolar", "Horta");
const row = (layout_template: string, content: Content, slide_type = "content"): Row => ({ slide_type, layout_template, content: { headline: "Título", design, ...content } });

/** Mantém o slide como o editor: cada mudança passa por cima do conteúdo atual. */
let now: Row;
function Host({ start, children }: { start: Row; children: (p: { slide: never; change: never }) => ReactNode }) {
  const [slide, setSlide] = useState(start);
  now = slide;
  const change = (patch: Content | ((c: Content) => Content), layout?: string) => setSlide((s) => ({
    ...s, ...(layout ? { layout_template: layout } : {}), content: { ...s.content, ...(typeof patch === "function" ? patch(s.content) : patch) },
  }));
  return <>{children({ slide: slide as never, change: change as never })}</>;
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const block = (start: Row) => render(<Host start={start}>{(p) => <DeckBlock {...p} diagram={<p>painel do diagrama</p>} />}</Host>);

beforeEach(() => invoke.mockReset());

describe("modelo da página", () => {
  const look = { themeId: "auto", fontId: "modern-sans", index: 1 };
  const list = row("title-content", { bullets: ["Um", "Dois", "Três"] });

  it("mostra o próprio slide em cada modelo, com nome e a opção atual marcada", () => {
    render(<Host start={list}>{(p) => <PagePicker {...p} look={look} />}</Host>);
    const options = screen.getAllByRole("radio") as HTMLInputElement[];
    // O leitor de tela ouve o nome do modelo, e não o slide inteiro a cada opção.
    expect(screen.getByRole("radio", { checked: true })).toHaveAccessibleName(pageLabels([pageOptions(shapeOf(list))[0].arrangement])[0]);
    expect(options.length).toBe(pageOptions(shapeOf(list)).length);
    expect(options.filter((o) => o.checked)).toHaveLength(1);
    const before = pageKey(shapeOf(now));
    fireEvent.click(options.find((o) => !o.checked)!);
    expect(pageKey(shapeOf(now))).not.toBe(before);
    // A ordem não muda quando se escolhe: a miniatura clicada continua no lugar.
    expect((screen.getAllByRole("radio") as HTMLInputElement[]).findIndex((o) => o.checked)).toBe(options.findIndex((o) => o.checked));
  });

  it("os nomes não se repetem", () => {
    for (const s of [list, row("statement", {}), row("image-left", { image_url: "/a.jpg", body_text: "x" }), row("split-hero", {}, "title_slide"),
      row("split-hero", { design: designMark("original", "Escolar", "x") }, "title_slide"), row("gallery", { gallery: [{ image_query: "a", image_url: "/a" }, { image_query: "b", image_url: "/b" }] })]) {
      const names = pageLabels(pageOptions(shapeOf(s)).map((o) => o.arrangement));
      expect(new Set(names).size, names.join(" | ")).toBe(names.length);
      expect(names.join()).not.toMatch(/undefined|Diagrama/);
    }
  });
});

describe("bloco do slide", () => {
  it("cartões nascem dos tópicos e voltam a ser lista sem perder nada", () => {
    block(row("title-content", { bullets: ["Água: todo dia", "Sol", "Terra", "Ar", "Luz", "Calor", "Tempo"] }));
    click("Cartões");
    expect(now).toMatchObject({ layout_template: "cards", content: { cards: [{ label: "Água", detail: "todo dia" }, { label: "Sol" }, {}, {}, {}, { label: "Calor" }], bullets: ["Tempo"] } });
    type("Título do cartão 2", "Sol forte");
    click("Descer cartão 1");
    click("Remover cartão 3");
    expect((now.content.cards as { label: string }[]).map((c) => c.label)).toEqual(["Sol forte", "Água", "Ar", "Luz", "Calor"]);
    click("Transformar em lista");
    expect(now).toMatchObject({ layout_template: "title-content", content: { cards: undefined, bullets: ["Tempo", "Sol forte", "Água: todo dia", "Ar", "Luz", "Calor"] } });
  });

  it("diagrama nasce dos tópicos; dois tópicos viram uma sequência", () => {
    block(row("title-content", { bullets: ["Plantar", "Regar"] }));
    click("Diagrama");
    expect(now.content.visual).toMatchObject({ command: "SEQUENCE", items: [{ label: "Plantar" }, { label: "Regar" }] });
    expect(screen.getByText("painel do diagrama")).toBeInTheDocument();
  });

  it("gráfico: números em português, com vírgula em digitação", () => {
    block(row("data-chart", { chart: { type: "bar", labels: ["A", "B"], values: [1, 2] } }));
    type("Número do valor 1", "4,");
    expect(screen.getByLabelText("Número do valor 1")).toHaveValue("4,");
    type("Número do valor 1", "4,25");
    type("Número do valor 2", "1.840");
    type("Fonte dos números", "IBGE, 2022");
    click("Adicionar valor");
    expect(now.content.chart).toMatchObject({ labels: ["A", "B", "Item 3"], values: [4.25, 1840, 0], source: "IBGE, 2022" });
  });

  it("indicadores e capa", () => {
    const { unmount } = block(row("title-content", {}));
    click("Indicadores");
    type("Número do indicador 1", "38 min");
    expect((now.content.metrics as { value: string }[])[0].value).toBe("38 min");
    unmount();
    block(row("split-hero", {}, "title_slide"));
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("diagrama nos slides com marca", () => {
  const visual = { intent: "EXPLAIN", command: "PROCESS_FLOW", items: [{ label: "Plantar" }, { label: "Regar" }, { label: "Colher", detail: "no fim" }] };
  const panel = (start: Row) => render(<Host start={start}>{({ slide, change }: { slide: Row; change: (p: Content, l?: string) => void }) => (
    <VisualPanel slide={{ id: "s", ...slide }} theme={{ bg: "#fff", text: "#000", accent: "#00f", accent2: "#0ff" } as never}
      onContentChange={change} onLayoutChange={(l) => change({}, l)} onRequestMedia={() => { throw new Error("não pede imagem"); }} />
  )}</Host>);

  it("só o que o slide desenha: sem imagem do diagrama, fundo nem movimento", () => {
    panel(row("visual-hero", { visual }));
    expect(screen.getByRole("combobox", { name: "Diagrama" })).toHaveTextContent("Fluxo");
    for (const gone of ["Fundo", "Movimento", "Imagem do visual", "Nota do visual"]) expect(screen.queryByText(gone)).toBeNull();
  });

  it("virar lista mantém a foto do slide e os tópicos que já existiam", () => {
    panel(row("visual-hero", { visual, bullets: ["Antes"], image_url: "/a.jpg", asset: { status: "ready" } }));
    click("Transformar em lista");
    expect(now).toMatchObject({ layout_template: "title-content", content: { visual: undefined, asset: { status: "ready" }, bullets: ["Antes", "Plantar", "Regar", "Colher: no fim"] } });
  });
});

describe("textos de apoio e galeria", () => {
  it("recado com o nome do tipo; referências no último slide", () => {
    const { rerender } = render(<Host start={row("title-content", {})}>{(p) => <DeckTexts {...p} last={false} />}</Host>);
    type("Recado: Não confunda", "Cenoura é raiz.");
    type("Fonte", "Caderno, 2024");
    expect(now.content).toMatchObject({ aside: "Cenoura é raiz.", source: "Caderno, 2024" });
    expect(screen.queryByLabelText(/Referências/)).toBeNull();
    rerender(<Host start={row("closing", {})}>{(p) => <DeckTexts {...p} last />}</Host>);
    type("Referências (uma por linha)", "Guia, 2024\n");
    expect(now.content.references).toEqual(["Guia, 2024"]);
  });

  it("uma linha nova pode ser aberta no fim da lista", () => {
    render(<Host start={row("title-content", { bullets: ["Um"] })}>{({ slide, change }: { slide: Row; change: (p: Content) => void }) => (
      <LinesField id="l" label="Tópicos" value={slide.content.bullets as string[]} onChange={(bullets) => change({ bullets })} />
    )}</Host>);
    type("Tópicos", "Um\n");
    expect(screen.getByLabelText("Tópicos")).toHaveValue("Um\n");
    type("Tópicos", "Um\nDois");
    expect(now.content.bullets).toEqual(["Um", "Dois"]);
  });

  it("a segunda foto vira galeria; a busca não repete fotos e acerta a linha", async () => {
    invoke.mockResolvedValue({ data: { url: "/nova.jpg" } });
    render(<Host start={row("image-right", { image_url: "/a.jpg", body_text: "Texto" })}>{(p) => <DeckGallery {...p} taken={["/a.jpg"]} />}</Host>);
    click("Adicionar foto");
    expect(within(screen.getByRole("group", { name: "Fotos da galeria" })).getByRole("button", { name: "Buscar foto" })).toBeDisabled();
    type("Busca da foto 1", "school garden");
    click("Buscar foto");
    await waitFor(() => expect(now.content.gallery).toMatchObject([{ image_query: "school garden", image_url: "/nova.jpg" }]));
    expect(invoke.mock.calls[0][1].body).toMatchObject({ query: "school garden", avoid_urls: ["/a.jpg"] });
    expect(pageKey(shapeOf(now))).toMatch(/^gallery/);
  });

  it("slide com bloco não oferece segunda foto", () => {
    render(<Host start={row("cards", { image_url: "/a.jpg", cards: [{ label: "A" }, { label: "B" }] })}>{(p) => <DeckGallery {...p} taken={[]} />}</Host>);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
