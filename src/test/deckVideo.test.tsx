// Vídeo como conteúdo do slide: o quadro de capa é a foto do slide (editor,
// celular, PDF e PowerPoint) e o vídeo só toca ao apresentar no computador.
import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeckVideo } from "@/components/editor/DeckPanels";
import { SlideRenderer, type SlideData } from "@/components/SlideRenderer";
import { useProgressiveAssets, type AssetPatch, type AssetSlide } from "@/hooks/useProgressiveAssets";
import { pageLabels } from "@/lib/pageLabels";
import { arrangementOf, shapeOf, videoOf } from "../../supabase/functions/_shared/arrangement.ts";
import { composeDeck, type ComposeOptions } from "../../supabase/functions/_shared/deckComposer.ts";
import { designMark } from "../../supabase/functions/_shared/designModel.ts";
import { applyEdits } from "../../supabase/functions/_shared/editDirector.ts";
import { pageOptions } from "../../supabase/functions/_shared/layoutPicker.ts";
import type { SlideAsset } from "../../supabase/functions/_shared/sceneMedia.ts";

const invoke = vi.fn();
let stored: unknown = null;
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invoke(...a) },
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: stored ? { content: stored } : null }) }) }) }),
  },
}));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const design = designMark("original", "Corporativo", "Mar");
const video = { url: "https://videos.pexels.com/mar.mp4", poster: "https://images.pexels.com/videos/1/mar.jpg" };
const filmed = { headline: "O mar", design, image_url: video.poster, video };
type Content = Record<string, unknown>;
const row = (layout_template: string, content: Content, slide_type = "content") => ({ slide_type, layout_template, content: { headline: "O mar", design, ...content } });
const drawn = (layout: string, content: Content) => arrangementOf(shapeOf(row(layout, content)));

beforeEach(() => { invoke.mockReset(); stored = null; });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("modelo de página do vídeo", () => {
  it("o vídeo vale enquanto a foto do slide for a capa dele", () => {
    expect(videoOf(filmed)).toEqual(video);
    expect(videoOf({ ...filmed, image_url: "/outra.jpg" })).toBeNull();
    expect(videoOf({ ...filmed, image_url: null })).toBeNull();
    expect(videoOf({ image_url: "/a.jpg" })).toBeNull();
  });

  it("dois arranjos; sem foto ou com um bloco, o conteúdo decide", () => {
    expect(drawn("video", { ...filmed, layout_variant: "a" }).key).toBe("video/beside");
    expect(drawn("video", { ...filmed, layout_variant: "b" }).key).toBe("video/under");
    // A foto de reserva ocupa a mesma tela.
    expect(drawn("video", { image_url: "/a.jpg", bullets: ["Um", "Dois"] }).block).toBe("video");
    expect(drawn("video", { body_text: "Texto" }).block).toBe("text");
    expect(drawn("video", { ...filmed, cards: [{ label: "Um" }, { label: "Dois" }] }).block).toBe("cards");
  });

  it("o editor só oferece o modelo quando há vídeo, com nome próprio", () => {
    const keys = (content: Content) => pageOptions(shapeOf(row("image-right", content))).map((o) => o.arrangement.key).filter((k) => k.startsWith("video"));
    expect(keys(filmed)).toEqual(["video/beside", "video/under"]);
    expect(keys({ image_url: null, asset: { status: "pending", video: true } })).toHaveLength(2);
    expect(keys({ image_url: "/a.jpg" })).toEqual([]);
    const names = pageLabels(pageOptions(shapeOf(row("video", filmed))).map((o) => o.arrangement));
    expect(names).toEqual(expect.arrayContaining(["Vídeo, título ao lado", "Vídeo, título em cima"]));
  });
});

describe("composição", () => {
  const OPTS: ComposeOptions = {
    title: "Mar", includeImages: true, includeCharts: true, preferDynamic: true, budgetMode: "balanced", textDepth: "balanced",
    palette: { bg: "#0B0B12", text: "#F8FAFC", accent: "#E11D48", accent2: "#F59E0B" },
  };
  const wave = { headline: "Ondas", subtitle: "A força do vento vira movimento", image_query: "ocean waves", video: true };
  const deck = (slides: Content[], opts: Partial<ComposeOptions> = {}) => composeDeck({
    aiSlides: slides, beats: slides.map((_, i) => ({ narrative_act: "journey" as const, key_message: `Mensagem ${i}` })), brief: { domain: "science" }, options: { ...OPTS, ...opts },
  });
  const flagged = (slides: { content: Content }[]) => slides.flatMap((s, i) => ((s.content.asset as SlideAsset | undefined)?.video ? [i] : []));
  const text = (i: number) => ({ headline: `Texto ${i}`, body_text: "Uma frase curta sobre o mar." });

  it("cena com movimento e texto curto pede vídeo e ganha um modelo em que ele é o conteúdo", () => {
    const { slides, report } = deck([{}, wave, text(1), text(2)]);
    expect(flagged(slides)).toEqual([1]);
    expect(slides[1].content.asset).toMatchObject({ status: "pending", source: "pexels", query: "ocean waves" });
    expect(["video", "full-image"]).toContain(slides[1].layout_template);
    expect(report.videos).toBe(1);
  });

  it("um por apresentação, dois a partir de 12 slides; o resto segue com foto", () => {
    const many = (n: number) => [{}, ...Array.from({ length: n - 1 }, (_, i) => (i % 2 ? text(i) : { ...wave, headline: `Onda ${i}`, image_query: `wave ${i}` }))];
    const short = deck(many(9)).slides, long = deck(many(16)).slides;
    expect(flagged(short)).toHaveLength(1);
    expect(flagged(long)).toHaveLength(2);
    expect(short.filter((s) => s.content.asset).length).toBeGreaterThan(2);
  });

  it("texto longo ou lista fica com a foto; sem imagens, nada", () => {
    const list = deck([{}, { ...wave, bullets: ["Vento", "Maré", "Corrente"] }, text(1)]).slides;
    expect(flagged(list)).toEqual([]);
    expect(list[1].content.asset).toBeTruthy();
    expect(flagged(deck([{}, { ...wave, body_text: "palavra ".repeat(60) }, text(1)]).slides)).toEqual([]);
    expect(deck([{}, wave, text(1)], { includeImages: false }).slides.every((s) => !s.content.asset)).toBe(true);
  });
});

describe("busca", () => {
  const ask = { status: "pending", source: "pexels", query: "ocean waves", video: true };
  const run = (content: Content) => {
    const saves: AssetPatch[] = [];
    renderHook(() => useProgressiveAssets({ presentationId: "p", slides: [{ id: "s", content }] as AssetSlide[], enabled: true, onResolved: (_id, patch) => { saves.push(patch); } }));
    return saves;
  };
  const strategies = () => invoke.mock.calls.map(([, { body }]) => body.strategy);

  it("o quadro de capa, sem corte, vira a foto do slide", async () => {
    invoke.mockResolvedValue({ data: { url: video.url, poster: `${video.poster}?fit=crop&w=1200&h=630&auto=compress&cs=tinysrgb` } });
    const saves = run({ image_url: null, asset: ask });
    await waitFor(() => expect(saves).toHaveLength(1));
    const [patch] = saves;
    expect(patch.asset).toMatchObject({ status: "ready", video: true });
    expect(patch.video!.url).toBe(video.url);
    expect(patch.image_url).toBe(patch.video!.poster);
    // A capa vem cortada em outra proporção: o vídeo daria um salto ao começar.
    const params = new URL(patch.image_url!).searchParams;
    expect([params.get("fit"), params.get("h"), params.get("auto")]).toEqual([null, null, "compress"]);
    expect(strategies()).toEqual(["video"]);
  });

  it("sem vídeo, a foto de sempre é buscada", async () => {
    invoke.mockImplementation(async (_fn: string, { body }: { body: { strategy: string } }) => ({ data: { url: body.strategy === "video" ? null : "/foto.jpg" } }));
    const saves = run({ image_url: null, asset: ask });
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]).toMatchObject({ image_url: "/foto.jpg", asset: { status: "ready" } });
    expect(saves[0].video).toBeFalsy();
    expect(strategies()).toEqual(["video", "pexels"]);
  });

  it("o vídeo que outra aba já gravou não se perde", async () => {
    stored = { ...filmed, asset: { ...ask, status: "ready" } };
    const saves = run({ image_url: null, asset: ask });
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0]).toMatchObject({ image_url: video.poster, video });
    expect(invoke).not.toHaveBeenCalled();
  });
});

describe("slide na tela", () => {
  const draw = (content: Content, props: { noAnimate?: boolean; enableVideo?: boolean } = {}, layout = "video") => render(
    <div style={{ width: 960, height: 540 }}>
      <SlideRenderer slide={{ id: "s", position: 1, ...row(layout, content) } as unknown as SlideData} themeId="corporativo-azul" fontId="modern-sans" {...props} />
    </div>,
  ).container;
  const later = () => act(() => { vi.advanceTimersByTime(3000); });
  const pointer = (coarse: boolean) => vi.stubGlobal("matchMedia", (q: string) => ({ matches: coarse && q.includes("coarse"), addEventListener() {}, removeEventListener() {} }));

  beforeEach(() => { vi.useFakeTimers(); pointer(false); });

  it("toca por cima da capa só ao apresentar, depois que o slide entrou", () => {
    const el = draw(filmed, { enableVideo: true });
    expect(el.querySelector("img")!.getAttribute("src")).toBe(video.poster);
    expect(el.querySelector("video")).toBeNull();
    later();
    const player = el.querySelector("video")!;
    expect(player.getAttribute("src")).toBe(video.url);
    expect([player.muted, player.loop, player.style.opacity]).toEqual([true, true, "0"]);
    fireEvent.playing(player);
    expect(player.style.opacity).toBe("1");
  });

  it("vale em qualquer modelo que mostre a foto", () => {
    for (const layout of ["full-image", "image-left", "statement", "closing"]) {
      const el = draw(filmed, { enableVideo: true }, layout);
      later();
      expect(el.querySelector("video"), layout).not.toBeNull();
    }
  });

  it("editor, exportação, celular e foto trocada mostram só a imagem", () => {
    const cases: [string, Content, { noAnimate?: boolean; enableVideo?: boolean }][] = [
      ["editor", filmed, {}], ["exportação", filmed, { enableVideo: true, noAnimate: true }], ["foto trocada", { ...filmed, image_url: "/outra.jpg" }, { enableVideo: true }],
    ];
    for (const [name, content, props] of cases) {
      const el = draw(content, props);
      later();
      expect(el.querySelector("video"), name).toBeNull();
      expect(el.querySelector("img")!.getAttribute("src"), name).toBe(content.image_url);
    }
    pointer(true);
    const phone = draw(filmed, { enableVideo: true });
    later();
    expect(phone.querySelector("video")).toBeNull();
    expect(phone.querySelector("img")).not.toBeNull();
  });
});

describe("edição", () => {
  const change = vi.fn();
  beforeEach(() => change.mockReset());
  const panel = (layout: string, content: Content) => render(<DeckVideo slide={row(layout, content) as never} change={change} />);

  it("buscar troca a foto pela capa e guarda o vídeo; slide sem foto ganha o modelo", async () => {
    invoke.mockResolvedValue({ data: { url: video.url, poster: video.poster } });
    const { unmount } = panel("image-right", { image_url: "/a.jpg", image_query: "ocean waves" });
    fireEvent.click(screen.getByRole("button", { name: "Buscar vídeo" }));
    await waitFor(() => expect(change).toHaveBeenCalledTimes(1));
    expect(change).toHaveBeenLastCalledWith({ image_url: video.poster, video, asset: null }, undefined);
    unmount();
    panel("statement", { image_query: "ocean waves" });
    fireEvent.click(screen.getByRole("button", { name: "Buscar vídeo" }));
    await waitFor(() => expect(change).toHaveBeenCalledTimes(2));
    expect(change.mock.calls[1][1]).toBe("video");
  });

  it("dá para voltar a usar só a foto", () => {
    panel("video", filmed);
    fireEvent.click(screen.getByRole("button", { name: "Usar só a imagem" }));
    expect(change).toHaveBeenCalledWith({ video: null });
  });

  it("chat: vídeo pedido entra na busca; foto nova ou retirada tira o vídeo", () => {
    const edit = (content: Content, patch: Content) => applyEdits([{ slide_type: "content", layout_template: "image-right", ...row("image-right", content).content }], [{ index: 0, ...patch }], [0], "peça do usuário").slides[0];
    const asked = edit({ image_url: "/a.jpg" }, { replace_image: true, image_query: "ocean waves", video: true });
    expect(asked).toMatchObject({ image_url: null, asset: { status: "pending", video: true, query: "ocean waves" } });
    const swapped = edit(filmed, { replace_image: true, image_query: "beach sand" });
    expect(swapped.video).toBeNull();
    expect(swapped.asset.video).toBeUndefined();
    expect(edit(filmed, { remove: ["image"] }).video).toBeNull();
    expect(edit(filmed, { headline: "O mar de perto" }).video).toEqual(video);
  });
});
