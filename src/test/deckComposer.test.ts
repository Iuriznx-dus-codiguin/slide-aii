// Motor principal (v1): composição do deck pelo conteúdo, com o que o v2
// trouxe de melhor (diagramas nativos, gráficos saneados, capa fiel ao tema)
// e obedecendo ao formulário (gráficos, imagens, slide dinâmico, profundidade).
import { describe, expect, it } from "vitest";
import { arrangementOf, photosOf } from "../../supabase/functions/_shared/arrangement.ts";
import { chartHighlight, sanitizeChart } from "../../supabase/functions/_shared/chartSpec.ts";
import { composeDeck, v1DiagramSpecs, V1_VISUAL_COMMANDS, type ComposedSlide, type ComposeOptions } from "../../supabase/functions/_shared/deckComposer.ts";
import { isV1Diagram } from "../../supabase/functions/_shared/deckContent.ts";
import { designMark, IDENTITY_IDS } from "../../supabase/functions/_shared/designModel.ts";
import { assetsOf, slideDisplaysMedia } from "../../supabase/functions/_shared/sceneMedia.ts";
import { COVER_VARIANTS } from "../../supabase/functions/_shared/sceneResolver.ts";
import { splitHeadline } from "../../supabase/functions/_shared/textMetrics.ts";
import { TYPE_IDENTITIES } from "../../supabase/functions/_shared/typeIdentity.ts";
import { countAssets } from "../../supabase/functions/generate-presentation/persist.ts";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";

const OPTS: ComposeOptions = {
  title: "História da Espanha",
  includeImages: true,
  includeCharts: true,
  preferDynamic: true,
  budgetMode: "balanced",
  textDepth: "balanced",
  palette: { bg: "#0B0B12", text: "#F8FAFC", accent: "#E11D48", accent2: "#F59E0B" },
};

const beats = (n: number) => Array.from({ length: n }, (_, i) => ({
  narrative_act: (i === 0 ? "hook" : i === n - 1 ? "climax" : "journey") as "hook" | "journey" | "climax",
  key_message: `Mensagem ${i + 1}`,
}));

const timeline = {
  command: "TIMELINE",
  items: [
    { label: "711", detail: "Muçulmanos atravessam o estreito" },
    { label: "1492", detail: "Queda de Granada e fim da Reconquista" },
    { label: "1978", detail: "Constituição democrática" },
  ],
};

function deck(slides: Record<string, unknown>[], opts: Partial<ComposeOptions> = {}) {
  return composeDeck({ aiSlides: slides, beats: beats(slides.length), brief: { domain: "history", element_density: "moderate" }, options: { ...OPTS, ...opts } });
}

/** Chave do arranjo de cada slide: vizinhos com a mesma chave parecem o mesmo slide. */
const keysOf = (slides: ComposedSlide[]) => slides.map((s) => arrangementOf({ type: s.slide_type, layout: s.layout_template, c: s.content }).key);

describe("capa — título do usuário e imagem do tema", () => {
  it("o headline da capa é o título da apresentação, nunca o da IA", () => {
    const { slides } = deck([{ slide_type: "content", headline: "Espanha: séculos de glória", subtitle: "De Roma à democracia", image_query: "alhambra granada spain" }, { headline: "x", body_text: "y" }]);
    expect(slides[0].slide_type).toBe("title_slide");
    expect(slides[0].content.headline).toBe("História da Espanha");
    expect(slides[0].content.subtitle).toBe("De Roma à democracia");
  });

  it("com imagens, a capa sempre exibe a foto do símbolo do tema", () => {
    const { slides } = deck([{ cover_variant: "minimal-centered", image_query: "alhambra granada spain" }, { headline: "x", body_text: "y" }]);
    expect(COVER_VARIANTS).toContain(slides[0].content.cover_variant);
    expect((slides[0].content.asset as { query: string }).query).toBe("alhambra granada spain");
    expect(slideDisplaysMedia(slides[0])).toBe(true);
  });

  it("a capa vem das favoritas do tipo e muda com a semente; as seis são usadas", () => {
    const used = new Set<unknown>();
    for (const type of PRESENTATION_TYPES) {
      const seen = new Set<unknown>();
      for (let k = 0; k < 24; k++) {
        const design = designMark("original", type, "Mesmo título", { salt: String(k) });
        const v = deck([{ image_query: "x" }, { headline: "a", body_text: "b" }], { design }).slides[0].content.cover_variant;
        expect(TYPE_IDENTITIES[design.identity].covers).toContain(v);
        seen.add(v);
        used.add(v);
      }
      expect(seen.size, type).toBeGreaterThanOrEqual(3);
    }
    expect([...used].sort()).toEqual([...COVER_VARIANTS].sort());
  });

  it("sem imagens, nada é buscado", () => {
    const { slides } = deck([{ cover_variant: "split-hero", image_query: "spain" }, { headline: "x", body_text: "y", image_query: "madrid" }], { includeImages: false });
    expect(slides.every((s) => !s.content.asset)).toBe(true);
    expect(slides[1].layout_template).not.toMatch(/image|full-image/);
  });
});

describe("elemento protagonista → layout coerente com o conteúdo", () => {
  it("linha do tempo vira cena com diagrama nativo, sem custo de imagem", () => {
    const { slides, report } = deck([{}, { headline: "Marcos", body_text: "Cronologia.", visual: timeline }]);
    const s = slides[1];
    expect(s.content.engine_version).toBe(2);
    expect((s.content.visual as { command: string; render_mode: string })).toMatchObject({ command: "TIMELINE", render_mode: "native" });
    expect(s.layout_template).toBe("diagram-full");
    expect(s.content.asset).toBeUndefined();
    expect(report.visuals[1]).toBe("TIMELINE");
  });

  it("diagrama sem dado suficiente desce a cadeia; sem saída, vira bullets", () => {
    const short = deck([{}, { headline: "Etapas", visual: { command: "PROCESS_FLOW", items: [{ label: "A" }, { label: "B" }] } }]);
    expect((short.slides[1].content.visual as { command: string }).command).toBe("SEQUENCE");
    const broken = deck([{}, { headline: "Conceito", visual: { command: "CONCEPTUAL_MODEL", items: [{ label: "A", detail: "um" }, { label: "B", detail: "dois" }, { label: "C", detail: "três" }] } }]);
    expect(broken.slides[1].content.visual).toBeUndefined();
    expect(broken.slides[1].content.bullets).toEqual(["A: um", "B: dois", "C: três"]);
    expect(broken.report.dropped.invalid_visuals).toBe(1);
  });

  it("comandos que dependem de mídia ou de IA nunca entram pelo v1", () => {
    const { slides } = deck([{}, { headline: "Motor", visual: { command: "EXPLODED_VIEW", subject: "motor", items: [{ label: "a" }, { label: "b" }, { label: "c" }] } }]);
    const v = slides[1].content.visual as { command: string; render_mode: string } | undefined;
    if (v) expect(v.render_mode).toBe("native");
    expect(slides[1].content.asset).toBeUndefined();
  });

  it("gráfico saneado em data-chart; com 'Gráficos & dados' desligado, nenhum gráfico", () => {
    const chart = { type: "line", labels: ["2019", "2020", "2021"], values: ["10%", 12, 15], source: "INE, 2022" };
    const on = deck([{}, { headline: "Turismo", chart }]);
    expect(on.slides[1].layout_template).toBe("data-chart");
    expect(on.slides[1].slide_type).toBe("data_chart");
    expect(on.slides[1].content.chart).toMatchObject({ type: "line", values: [10, 12, 15], unit: "%", source: "INE, 2022" });
    const off = deck([{}, { headline: "Turismo", chart, bullets: ["a", "b", "c"] }], { includeCharts: false });
    expect(off.slides[1].content.chart).toBeUndefined();
    expect(off.slides[1].layout_template).not.toBe("data-chart");
    expect(off.report.dropped.charts_disabled).toBe(1);
  });

  it("citação só com citação; o texto extra vai para as notas", () => {
    const { slides } = deck([{}, { slide_type: "quote", headline: "Voz", quote_text: "Frase real", quote_author: "Miguel de Cervantes", body_text: "Contexto da frase." }]);
    expect(slides[1].layout_template).toBe("quote");
    expect(slides[1].content.body_text).toBeUndefined();
    expect(slides[1].speaker_notes).toContain("Contexto da frase.");
  });

  it("número em destaque com e sem texto de apoio, sem esconder nada", () => {
    const rich = deck([{}, { headline: "Turistas", stat_value: "85 mi", stat_label: "visitantes em 2023", bullets: ["um", "dois"] }]);
    expect(rich.slides[1]).toMatchObject({ layout_template: "stat-highlight", content: { stat_value: "85 mi", bullets: ["um", "dois"] } });
    const bare = deck([{}, { headline: "Turistas", stat_value: "85 mi", stat_label: "visitantes em 2023" }]);
    expect(bare.slides[1].layout_template).toBe("stat-highlight");
  });

  it("foto só onde o layout a exibe (pedidas = exibidas) e dentro do teto", () => {
    const content = Array.from({ length: 10 }, (_, i) => ({ headline: `S${i}`, body_text: "Texto de apoio do slide.", image_query: `query ${i}` }));
    const { slides, report } = deck([{ image_query: "spain" }, ...content]);
    for (const s of slides) {
      if (s.content.asset) expect(slideDisplaysMedia(s), s.layout_template).toBe(true);
    }
    const contentPhotos = slides.slice(1).filter((s) => s.content.asset).length;
    expect(contentPhotos).toBeLessThanOrEqual(Math.round(10 * 0.45));
    expect(report.dropped.photos_over_cap).toBe(10 - contentPhotos);
  });

  it("foto sem texto de apoio vira slide de impacto; com tópicos, troca de lado a cada vez", () => {
    const bullets = ["Primeiro ponto do assunto", "Segundo ponto do assunto"];
    const filler = Array.from({ length: 7 }, (_, i) => ({ headline: `T${i}`, body_text: "Texto sem foto." }));
    const { slides } = deck([{}, { headline: "Alhambra", image_query: "alhambra" }, { headline: "Madri", bullets, image_query: "madrid" }, { headline: "Sevilha", bullets, image_query: "seville" }, { headline: "Toledo", bullets, image_query: "toledo" }, ...filler]);
    expect(slides[1].layout_template).toBe("full-image");
    const sides = slides.slice(2, 5).map((s) => s.layout_template);
    expect(sides).toEqual(sides[0] === "image-left" ? ["image-left", "image-right", "image-left"] : ["image-right", "image-left", "image-right"]);
  });

  it("galeria só com duas fotos ou mais, uma por deck, e cada foto entra na cota", () => {
    const gallery = [{ image_query: "a", caption: "Pátio" }, { image_query: "b" }, { image_query: "c" }];
    const { slides, report } = deck([{ image_query: "spain" }, { headline: "Palácios", gallery }, { headline: "Mais fotos", body_text: "Texto do slide.", gallery }, { headline: "x", body_text: "y" }]);
    expect(slides[1].layout_template).toBe("gallery");
    expect(slides[1].content.gallery).toHaveLength(3);
    expect((slides[1].content.gallery as { asset: { allow_ai_fallback: boolean } }[]).every((g) => g.asset.allow_ai_fallback === false)).toBe(true);
    expect(slides[2].content.gallery).toBeUndefined();
    const all = slides.flatMap((s) => assetsOf(s.content));
    expect(report.photos).toBe(all.length);
    expect(countAssets(slides as never).photo).toBe(all.length);
    const off = deck([{}, { headline: "Palácios", body_text: "Texto.", gallery }], { includeImages: false });
    expect(off.slides.some((s) => photosOf(s.content).length)).toBe(false);
  });

  it("cartões e indicadores têm modelo próprio; um indicador sozinho é número de destaque", () => {
    const cards = [{ label: "Rei", detail: "Chefe de Estado", icon: "Star" }, { label: "Governo", detail: "Executivo" }, { label: "Cortes", detail: "Legislativo", icon: "nao-existe" }];
    const metrics = [{ value: "17", label: "comunidades" }, { value: "50", label: "províncias" }];
    const { slides } = deck([{}, { headline: "Poderes", cards, bullets: ["Tópico extra"] }, { headline: "Mapa", metrics }, { headline: "Um só", metrics: metrics.slice(0, 1) }, { headline: "fim", body_text: "x" }]);
    expect(slides[1]).toMatchObject({ layout_template: "cards", content: { cards: [{ label: "Rei", icon: "Star" }, { label: "Governo" }, { label: "Cortes" }] } });
    expect((slides[1].content.cards as { icon?: string }[])[2].icon).toBeUndefined();
    expect(slides[1].speaker_notes).toContain("Tópico extra");
    expect(slides[2]).toMatchObject({ layout_template: "metrics", content: { metrics } });
    expect(slides[3]).toMatchObject({ layout_template: "stat-highlight", content: { stat_value: "17", stat_label: "comunidades" } });
  });

  it("'seção' só no layout centralizado — nunca esconde bullets", () => {
    const { slides } = deck([{}, { slide_type: "section_divider", headline: "Parte 2", bullets: ["a", "b", "c"] }]);
    expect(slides[1].slide_type).not.toBe("section_divider");
    expect(slides[1].layout_template).not.toBe("centered");
  });

  it("slide vazio recebe a mensagem do roteiro", () => {
    const { slides } = deck([{}, { headline: "Só título" }]);
    expect(slides[1].content.body_text).toBe("Mensagem 2");
  });
});

describe("sequência com memória", () => {
  const kinds: Record<string, unknown>[] = [
    { headline: "Texto", body_text: "Uma frase curta sobre o assunto do slide." },
    { headline: "Tópicos", bullets: ["Um ponto", "Outro ponto", "Mais um ponto"] },
    { headline: "Tópicos longos", bullets: ["Um ponto explicado com calma, com causa e consequência para quem está na plateia e precisa decidir", "Outro ponto explicado com o mesmo cuidado, com exemplo e o que muda no dia a dia da equipe"] },
    { headline: "Foto", body_text: "Texto de apoio da foto.", image_query: "city" },
    { headline: "Linha do tempo", visual: timeline },
    { headline: "Fluxo", visual: { command: "PROCESS_FLOW", items: [{ label: "A", detail: "um" }, { label: "B", detail: "dois" }, { label: "C", detail: "três" }] } },
    { headline: "Gráfico", chart: { type: "bar", labels: ["a", "b", "c"], values: [1, 2, 3], source: "INE, 2022" } },
    { headline: "Número", stat_value: "85 mi", stat_label: "visitantes em 2023" },
    { headline: "Citação", quote_text: "Frase real.", quote_author: "Miguel de Cervantes" },
    { headline: "Parte nova", slide_type: "section_divider" },
  ];

  it("nenhum slide repete o arranjo do anterior, nos sete tipos, com qualquer ordem e semente", () => {
    for (const type of PRESENTATION_TYPES) for (let seed = 0; seed < 40; seed++) {
      const slides = [{ image_query: "x" }, ...Array.from({ length: 11 }, (_, i) => kinds[(seed * 7 + i * (1 + (seed % 3)) + (i % 4 === 3 ? 0 : 1)) % kinds.length])];
      const out = deck(slides, { design: designMark("original", type, "Deck", { salt: String(seed) }), includeImages: seed % 2 === 0 }).slides;
      const keys = keysOf(out);
      keys.forEach((k, i) => { if (i) expect(k, `${type} semente ${seed} slide ${i + 1}: ${keys.join(" | ")}`).not.toBe(keys[i - 1]); });
    }
  });

  it("o mesmo conteúdo sai com composição diferente em cada geração", () => {
    const slides = [{ image_query: "x" }, ...kinds];
    const looks = new Set(Array.from({ length: 12 }, (_, k) => keysOf(deck(slides, { design: designMark("original", "Corporativo", "Deck", { salt: String(k) }) }).slides).join("|")));
    expect(looks.size).toBeGreaterThanOrEqual(8);
    const mark = designMark("original", "Corporativo", "Deck", { salt: "1" });
    expect(deck(slides, { design: mark })).toEqual(deck(slides, { design: mark }));
  });

  it("diagrama repetido troca de desenho sem mudar de sentido", () => {
    const flow = kinds[5];
    const { report } = deck([{}, flow, kinds[0], flow, kinds[1], flow, kinds[0]]);
    const drawn = [report.visuals[1], report.visuals[3], report.visuals[5]];
    expect(drawn[0]).toBe("PROCESS_FLOW");
    expect(new Set(drawn).size).toBe(3);
    // Linha do tempo com datas não vira outra coisa.
    expect(deck([{}, kinds[4], kinds[0], kinds[4], kinds[0]]).report.visuals.filter(Boolean)).toEqual(["TIMELINE", "TIMELINE"]);
  });

  it("a decoração vem do tipo e nunca repete a do slide anterior", () => {
    for (const id of IDENTITY_IDS) {
      const mark = { ...designMark("original", "Corporativo", "Deck"), identity: id };
      const { slides } = deck([{}, ...Array.from({ length: 8 }, () => kinds[0])], { design: mark, includeImages: false });
      const names = slides.map((s) => s.content.visual_accents as string[]);
      names.forEach((list, i) => {
        for (const a of list) expect(TYPE_IDENTITIES[id].accents.pool).toContain(a);
        expect(list.length).toBeLessThanOrEqual(TYPE_IDENTITIES[id].accents.max);
        if (i) for (const a of list) expect(names[i - 1]).not.toContain(a);
      });
    }
  });

  it("partes são numeradas quando há mais de uma; o fecho usa o modelo de encerramento", () => {
    const section = kinds[9], text = kinds[0];
    const two = deck([{}, section, text, { ...section, headline: "Outra parte" }, text, { slide_type: "conclusion", headline: "Fim", body_text: "Obrigado." }]).slides;
    expect(two.filter((s) => s.layout_template === "section").map((s) => s.content.section)).toEqual([1, 2]);
    expect(two[5]).toMatchObject({ layout_template: "closing", slide_type: "conclusion" });
    expect(deck([{}, section, text, text]).slides[1].content.section).toBeUndefined();
  });
});

describe("honestidade", () => {
  const chart = { type: "bar", labels: ["A", "B"], values: [40, 60] };

  it("gráfico sem fonte sai identificado como ilustrativo, a não ser com os números do pedido", () => {
    const made = deck([{}, { headline: "Vendas", chart }, { headline: "x", body_text: "y" }]);
    expect(made.slides[1].content.chart).toMatchObject({ source: "Dados ilustrativos" });
    expect(made.slides[1].speaker_notes).toContain("ilustrativos");
    const mine = deck([{}, { headline: "Vendas", chart }, { headline: "x", body_text: "y" }], { userText: "Vendemos 40 no primeiro mês e 60 no segundo" });
    expect((mine.slides[1].content.chart as { source?: string }).source).toBeUndefined();
    const english = deck([{}, { headline: "Sales", chart }, { headline: "x", body_text: "y" }], { design: designMark("original", "Marketing", "Sales", { language: "en" }) });
    expect(english.slides[1].content.chart).toMatchObject({ source: "Illustrative data" });
  });

  it("número sem origem pede conferência nas notas; com ano, fonte ou vindo do pedido, não", () => {
    const note = (s: Record<string, unknown>, opts: Partial<ComposeOptions> = {}) => deck([{}, { headline: "Turismo", ...s }, { headline: "x", body_text: "y" }], opts).slides[1].speaker_notes ?? "";
    expect(note({ stat_value: "85%", stat_label: "voltariam ao país" })).toContain("confira 85%");
    expect(note({ stat_value: "85%", stat_label: "voltariam ao país em 2023" })).toBe("");
    expect(note({ stat_value: "85%", stat_label: "voltariam ao país", source: "INE" })).toBe("");
    expect(note({ stat_value: "85%", stat_label: "voltariam ao país" }, { userText: "85% voltariam" })).toBe("");
    expect(note({ metrics: [{ value: "12", label: "cidades" }, { value: "85%", label: "voltariam" }] })).toContain("confira 12, 85%");
  });

  it("citação sem autor identificado vira texto do slide", () => {
    const { slides } = deck([{}, { slide_type: "quote", headline: "Voz", quote_text: "O país mudou depressa.", quote_author: "Autor desconhecido" }, { headline: "x", body_text: "y" }]);
    expect(slides[1].layout_template).not.toBe("quote");
    expect(slides[1].content.quote_text).toBeUndefined();
    expect(slides[1].content.body_text).toBe("O país mudou depressa.");
  });

  it("acadêmico e científico fecham com as fontes citadas; sem fonte, pedem nas notas", () => {
    const slides = [{}, { headline: "Dado", chart: { ...chart, source: "INE, 2022" } }, { slide_type: "conclusion", headline: "Fim", body_text: "Resposta." }];
    const design = designMark("original", "Acadêmico", "Deck");
    expect(deck(slides, { design, userText: "Fontes: Atlas da Espanha; INE, 2022" }).slides[2].content.references).toEqual(["Atlas da Espanha", "INE, 2022"]);
    const none = deck([{}, slides[2]], { design }).slides[1];
    expect(none.content.references).toBeUndefined();
    expect(none.speaker_notes).toContain("referências");
    expect(deck(slides, { design: designMark("original", "Marketing", "Deck") }).slides[2].content.references).toBeUndefined();
  });
});

describe("texto que cabe", () => {
  it("título longo termina numa pausa natural e o resto vira linha de apoio", () => {
    expect(splitHeadline("Curto", 60)).toEqual({ kept: "Curto", rest: "" });
    expect(splitHeadline("A reforma mudou o país inteiro: indústria, comércio e escolas passaram a funcionar de outro jeito", 60))
      .toEqual({ kept: "A reforma mudou o país inteiro", rest: "Indústria, comércio e escolas passaram a funcionar de outro jeito" });
    expect(splitHeadline("A transformação do ensino superior espanhol depois da chegada das universidades", 48).kept).toBe("A transformação do ensino superior espanhol");
  });

  it("corpo e tópicos dividem o mesmo espaço; o excedente vai para as notas, nada some", () => {
    const body_text = Array.from({ length: 30 }, (_, i) => `Frase de número ${i} do texto corrido.`).join(" ");
    const bullets = Array.from({ length: 8 }, (_, i) => `Tópico ${i} com uma explicação que ocupa a linha inteira do slide de verdade`);
    const { slides } = deck([{}, { headline: "Cheio", body_text, bullets }, { headline: "x", body_text: "y" }]);
    const shown = `${slides[1].content.body_text} ${(slides[1].content.bullets as string[]).join(" ")}`;
    expect(shown.split(/\s+/).length).toBeLessThanOrEqual(170);
    expect((slides[1].content.bullets as string[]).length).toBeLessThanOrEqual(6);
    for (const b of bullets) expect(`${shown} ${slides[1].speaker_notes}`).toContain(b);
    expect(`${shown} ${slides[1].speaker_notes}`).toContain("Frase de número 29");
  });

  it("itens além do que o diagrama comporta seguem nas notas", () => {
    const items = Array.from({ length: 9 }, (_, i) => ({ label: `Marco ${i}`, detail: `Fato ${i}` }));
    const { slides } = deck([{}, { headline: "Marcos", visual: { command: "TIMELINE", items } }, { headline: "x", body_text: "y" }]);
    expect((slides[1].content.visual as { items: unknown[] }).items).toHaveLength(7);
    expect(slides[1].speaker_notes).toContain("Marco 8: Fato 8");
  });
});

describe("formulário e ritmo", () => {
  it("slide dinâmico liga o magic move em todos; desligado, modo clássico em todos", () => {
    const slides = [{}, { headline: "a", body_text: "b" }, { headline: "c", visual: timeline }];
    expect(deck(slides).slides.every((s) => s.content.transition === "dynamic")).toBe(true);
    expect(deck(slides, { preferDynamic: false }).slides.every((s) => s.content.transition === "fade")).toBe(true);
  });

  it("nenhum campo morto da IA chega ao conteúdo (layout, acentos e animação são do código)", () => {
    const { slides } = deck([{}, { headline: "a", body_text: "b", layout_template: "quote", animation: "zoom-in", visual_accents: ["x"] }]);
    expect(slides[1].layout_template).not.toBe("quote");
    expect(slides[1].content.animation).toBeUndefined();
    expect(slides[1].content.visual_accents).not.toContain("x");
  });

  it("intenção de animação não se repete em slides vizinhos", () => {
    const content = Array.from({ length: 6 }, (_, i) => ({ headline: `S${i}`, body_text: "Texto." }));
    const { slides } = deck([{}, ...content]);
    for (let i = 1; i < slides.length; i++) {
      expect(slides[i].content.animation_intent).not.toBe(slides[i - 1].content.animation_intent);
    }
  });

  it("os diagramas oferecidos à IA são todos nativos e estão no registro", () => {
    expect(v1DiagramSpecs().map((s) => s.id)).toEqual([...V1_VISUAL_COMMANDS]);
    for (const s of v1DiagramSpecs()) expect(isV1Diagram(s)).toBe(true);
  });
});

describe("gráficos — saneamento e destaque", () => {
  it("tipos desconhecidos e listas desiguais não quebram a tela", () => {
    expect(sanitizeChart({ type: "radar-3d", labels: ["a", "b", "c"], values: [1, 2] })).toMatchObject({ type: "bar", labels: ["a", "b"], values: [1, 2] });
    expect(sanitizeChart({ type: "pie", labels: ["a"], values: [1] })).toBeNull();
    expect(sanitizeChart({ type: "pie", labels: ["a", "b"], values: [-1, 3] })?.type).toBe("horizontal-bar");
  });

  it("série temporal destaca o último ponto e a variação; categorias destacam o maior", () => {
    const series = chartHighlight(sanitizeChart({ type: "bar", labels: ["2021", "2022", "2023"], values: [100, 120, 150] }));
    expect(series).toMatchObject({ kind: "latest", value: 150, label: "2023" });
    expect(series?.delta).toBeCloseTo(50);
    const cats = chartHighlight(sanitizeChart({ type: "bar", labels: ["Madri", "Barcelona", "Sevilha"], values: [6.7, 5.6, 0.7] }));
    expect(cats).toMatchObject({ kind: "max", value: 6.7, label: "Madri" });
    expect(cats?.delta).toBeUndefined();
    const pie = chartHighlight(sanitizeChart({ type: "donut", labels: ["A", "B"], values: [75, 25] }));
    expect(pie).toMatchObject({ kind: "share", label: "A" });
    expect(pie?.share).toBeCloseTo(75);
  });
});
