// Composição do deck do motor principal (v1) — pura, determinística e testável.
//
// A IA escreve o conteúdo e escolhe UM elemento protagonista por slide; este
// módulo decide o resto pelo próprio conteúdo e pelos slides anteriores:
//   • o arranjo que mostra tudo o que o slide tem, sem repetir o vizinho
//     (layoutPicker.ts); a semente da apresentação varia os decks entre si;
//   • diagramas nativos validados pela cadeia de fallback do v2, com desenho
//     diferente para cada um que se repetir;
//   • gráficos saneados e, sem fonte, identificados como ilustrativos;
//   • capa com o título do usuário e a imagem mais literal do tema;
//   • toda foto pedida tem lugar no slide, foto real primeiro;
//   • texto que não cabe vai para as notas do orador, nunca some.
// O formulário manda: tipo, tema, gráficos, imagens, slide dinâmico e
// profundidade dos textos.

import { arrangementOf, DECK_DIAGRAMS, fitsBeside, type Arrangement, type ArrangementContent, type DeckDiagram } from "./arrangement.ts";
import { chartToBullets, sanitizeChart, type ChartSpec } from "./chartSpec.ts";
import type { CardItem, GalleryPhoto, Metric } from "./deckFields.ts";
import { DECK_LABELS } from "./deckLabels.ts";
import { designMark, type DesignMark } from "./designModel.ts";
import { citesSource, comesFromUser, isMadeUpSource, isNamedAuthor, sourcesInRequest, uniqueSources } from "./honesty.ts";
import type { ImageRecipe } from "./imageDirector.ts";
import { createLayoutPicker, type LayoutOption } from "./layoutPicker.ts";
import type { BudgetMode } from "./modelRegistry.ts";
import type { MotionSpec } from "./motionPresets.ts";
import { fitToCapacity } from "./qualityGate.ts";
import type { Domain, NarrativeActName } from "./sceneCatalog.ts";
import { isSceneIcon } from "./sceneIcons.ts";
import { SCENE_ENGINE_VERSION, type SlideAsset } from "./sceneMedia.ts";
import { deriveAnimationIntent, INTENT_ALTERNATIVE, pickBackground, SLIDE_TYPES, str, strList } from "./sceneResolver.ts";
import { deckCapacity, wordCount, type TextDepth } from "./textMetrics.ts";
import { identityOf } from "./typeIdentity.ts";
import { checkCommand, resolveCommandChain, sanitizeVisual, type SceneVisual } from "./visualBlock.ts";
import { getCommand, type VisualCommandSpec } from "./visualCommands.ts";

/** Diagramas que o motor principal oferece à IA (nativos e sem custo de imagem). */
export const V1_VISUAL_COMMANDS = DECK_DIAGRAMS;

/** Contrato compacto de cada diagrama, enviado no prompt. */
export const V1_VISUAL_CONTRACTS: Record<DeckDiagram, string> = {
  TIMELINE: "3-7 eventos em ordem cronológica; label = data ou período; detail = o que aconteceu",
  PROCESS_FLOW: "3-6 etapas em ordem; label = etapa; detail = o que acontece nela",
  STEP_BY_STEP: "3-6 passos numerados; label = ação; detail = como fazer",
  CYCLE: "3-6 fases que se repetem em ciclo; label = fase; detail",
  SIDE_BY_SIDE: "2-3 lados comparados, o recomendado por último; label = nome do lado; detail = descrição",
  BEFORE_AFTER: "2 itens (antes, depois); label + detail",
  FUNNEL: "3-6 estágios do mais amplo ao mais estreito; label, detail, value opcional",
  PYRAMID: "3-6 níveis do topo à base; label, detail",
  CONCEPTUAL_MODEL: "subject = conceito central; 3-6 ideias ligadas a ele (label, detail)",
  SEQUENCE: "2-6 elementos encadeados; label, detail",
  PIPELINE: "3-5 estágios que transformam algo; label = estágio; detail = o que entra e sai",
  WORKFLOW: "3-6 tarefas em ordem; label = tarefa; group = quem faz (2-3 responsáveis)",
  LOOP: "3-5 efeitos que se realimentam; label; detail = efeito no próximo",
  EVOLUTION: "3-6 estágios de uma evolução; label = estágio; detail = o que mudou",
  PROGRESSION: "3-6 níveis crescentes; label = nível; detail",
  FEATURE_COMPARISON: "2 lados (o recomendado por último) e 3-4 critérios = 6-8 itens; label = critério, igual nos dois lados; group = lado; detail = como é nele",
  SCALE_COMPARISON: "2-5 itens com value numérico real e unit; label, detail",
  LAYERED_VIEW: "3-6 camadas do topo à base; label = camada; detail",
};

const isDeckDiagram = (id: string): id is DeckDiagram => (DECK_DIAGRAMS as readonly string[]).includes(id);

/** Diagrama aceito nos slides com marca (também os fallbacks da cadeia, como SEQUENCE). */
export const isV1Diagram = (spec: VisualCommandSpec): boolean => spec.mvp && isDeckDiagram(spec.id);

/** Desenhos que rendem mais na largura toda; os outros preferem a coluna ao lado do título. */
const WIDE_FIRST: readonly string[] = ["TIMELINE", "PROCESS_FLOW", "SEQUENCE", "PIPELINE", "SIDE_BY_SIDE", "BEFORE_AFTER"];

/** Diagramas com o mesmo significado: o que já apareceu no deck cede lugar a um irmão. */
const SIBLINGS: Partial<Record<DeckDiagram, DeckDiagram[]>> = {
  PROCESS_FLOW: ["SEQUENCE", "PIPELINE", "STEP_BY_STEP"],
  STEP_BY_STEP: ["PROCESS_FLOW", "SEQUENCE", "PIPELINE"],
  SEQUENCE: ["PIPELINE", "PROCESS_FLOW"],
  PIPELINE: ["SEQUENCE", "PROCESS_FLOW"],
  CYCLE: ["LOOP"],
  LOOP: ["CYCLE"],
};

/** Fração máxima de slides de conteúdo com foto (os demais variam entre diagrama, dado e texto). */
export const PHOTO_SHARE = 0.45;
/** A partir de quantos slides cabe uma segunda galeria. */
const SECOND_GALLERY_AT = 14;

export interface ComposeOptions {
  /** Título final da apresentação (o do usuário, corrigido). */
  title: string;
  includeImages: boolean;
  includeCharts: boolean;
  preferDynamic: boolean;
  budgetMode: BudgetMode;
  textDepth: TextDepth;
  palette: { bg: string; text: string; accent: string; accent2?: string };
  /** Marca do modelo de design, gravada em todos os slides. */
  design?: DesignMark;
  /** Título e descrição do pedido: números e fontes que o usuário informou. */
  userText?: string;
}

export interface ComposeBrief {
  domain?: Domain;
  visual_style?: string;
  element_density?: string;
  minimalism_degree?: number;
  creativity_degree?: number;
}

export interface ComposeInput {
  /** Slides da IA por posição (buracos já preenchidos pelo roteiro). */
  aiSlides: (Record<string, unknown> | undefined)[];
  beats: { narrative_act: NarrativeActName; key_message?: string; key_objects?: string[] }[];
  brief: ComposeBrief;
  options: ComposeOptions;
}

export interface ComposedSlide {
  slide_type: string;
  layout_template: string;
  speaker_notes: string | null;
  content: Record<string, unknown>;
}

export type SlideElement = "cover" | "visual" | "chart" | "metrics" | "gallery" | "quote" | "stat" | "cards" | "photo" | "text";

export interface ComposeReport {
  elements: SlideElement[];
  layouts: string[];
  visuals: (string | null)[];
  charts: (string | null)[];
  photos: number;
  dropped: { charts_disabled: number; invalid_charts: number; invalid_visuals: number; photos_over_cap: number; images_disabled: number };
  trims: number;
  /** Avisos de conteúdo sem fonte escritos no slide ou nas notas. */
  unsourced: number;
}

// ────────────────────────────────────────────────────────────────
// Leitura da resposta da IA
// ────────────────────────────────────────────────────────────────

const words = (s: string | undefined) => wordCount(s);
const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const listOf = <T,>(raw: unknown, read: (r: Record<string, unknown>) => T | null, max: number): T[] =>
  (Array.isArray(raw) ? raw : []).map((it) => read(record(it))).filter((x): x is T => x !== null).slice(0, max);

/** Um parágrafo a mais nas notas do orador. */
const appendNotes = (notes: string | undefined, extra: string | undefined): string | undefined => {
  const e = extra?.trim();
  if (!e) return notes;
  return notes ? `${notes}\n\n${e}` : e;
};
const dashed = (items: string[]) => items.map((x) => `• ${x}`).join("\n");
const cardLine = (c: CardItem) => (c.detail ? `${c.label}: ${c.detail}` : c.label);

const readCard = (r: Record<string, unknown>): CardItem | null => {
  const label = str(r.label, 70), detail = str(r.detail, 260);
  if (!label) return detail ? { label: detail } : null;
  return { label, ...(detail ? { detail } : {}), ...(isSceneIcon(r.icon) ? { icon: r.icon } : {}) };
};
const readMetric = (r: Record<string, unknown>): Metric | null => {
  const value = str(r.value, 16), label = str(r.label, 120);
  return value && label ? { value, label } : null;
};

/** Diagrama válido, já pela cadeia de fallback do motor de cenas. */
function resolveDiagram(raw: unknown, includeCharts: boolean): { visual: SceneVisual | null; invalid: boolean; cut: string[] } {
  const clean = sanitizeVisual(raw);
  if (!clean) return { visual: null, invalid: raw !== undefined && raw !== null, cut: [] };
  const res = resolveCommandChain(clean, (spec) => isV1Diagram(spec) && (includeCharts || !spec.dataVisual));
  if (!res.visual) return { visual: null, invalid: true, cut: [] };
  // Itens além do que o desenho comporta seguem nas notas.
  const cut = clean.items.slice(res.visual.items.length).map((it) => cardLine(it));
  return { visual: { ...res.visual, render_mode: "native" }, invalid: false, cut };
}

/** Troca o diagrama que já apareceu no deck por um de mesmo sentido e outro desenho. */
function varyDiagram(visual: SceneVisual, used: ReadonlyMap<string, number>): SceneVisual {
  const times = (id: string) => used.get(id) ?? 0;
  const options = (SIBLINGS[visual.command as DeckDiagram] ?? []).filter((id) => {
    const spec = getCommand(id)!;
    return times(id) < times(visual.command) && visual.items.length <= spec.maxItems && checkCommand(spec, { ...visual, command: id }).ok;
  });
  const best = options.sort((a, b) => times(a) - times(b))[0];
  return best ? { ...visual, command: best } : visual;
}

function photoAsset(query: string, subject: string, opts: ComposeOptions, brief: ComposeBrief, command: "COVER" | "PHOTO", allowAi = true): SlideAsset {
  const recipe: ImageRecipe = {
    command,
    kind: "scene",
    subject: subject.slice(0, 160),
    aspect: "16:9",
    style: brief.visual_style,
    domain: brief.domain,
    palette: opts.palette,
  };
  return {
    status: "pending",
    source: "pexels",
    kind: "photo",
    aspect: "16:9",
    query,
    // Foto real primeiro; IA só se a Pexels não achar (nunca no modo economia).
    allow_ai_fallback: allowAi && opts.budgetMode !== "economy",
    budget_mode: opts.budgetMode,
    recipe,
  };
}

// ────────────────────────────────────────────────────────────────
// Arranjos possíveis para cada conteúdo, do mais ao menos indicado
// ────────────────────────────────────────────────────────────────

const both = (layout: LayoutOption[0]): LayoutOption[] => [[layout, "a"], [layout, "b"]];

interface TextShape { headline?: string; body_text?: string; bullets?: string[]; photo: boolean; side: "left" | "right"; section: boolean; closing: boolean }

function textOptions(t: TextShape): LayoutOption[] {
  const list = t.bullets?.length ?? 0, body = words(t.body_text);
  if (t.closing) return both("closing");
  if (t.section && !list) return both("section");
  if (t.photo) {
    const beside = both(t.side === "left" ? "image-left" : "image-right");
    if (list || body > 36) return beside;
    return body ? [...beside, ["full-image", "b"], ["full-image", "a"]] : [...both("full-image"), ["statement", "a"]];
  }
  if (list) {
    const brief = list <= 3 && t.bullets!.every((b) => words(b) <= 9) && !body;
    return [...both("two-columns"), ...both("title-content"), ...(brief ? [["centered", "a"] as const] : [])];
  }
  if (!body) return both("statement");
  // Título que já é uma frase vira a frase de destaque; título de tópico deixa a frase do corpo crescer.
  if (body <= 14) return words(t.headline) >= 5
    ? [...both("statement"), ["title-content", "a"], ["centered", "a"]]
    : [["title-content", "a"], ["centered", "a"], ["statement", "b"], ["title-content", "b"]];
  return body <= 45 ? [["title-content", "a"], ["centered", "a"], ["title-content", "b"]] : both("title-content");
}

/** De que lado do slide fica a foto da capa: a próxima foto vai para o outro. */
const COVER_PHOTO_SIDE: Record<string, "left" | "right"> = {
  "split-hero": "right", "typographic-bold": "right", "gradient-mesh": "right", "asymmetric-grid": "left",
};

// ────────────────────────────────────────────────────────────────
// Composição
// ────────────────────────────────────────────────────────────────

export function composeDeck(input: ComposeInput): { slides: ComposedSlide[]; report: ComposeReport } {
  const { aiSlides, beats, brief, options } = input;
  const n = aiSlides.length;
  const design = options.design ?? designMark("original", null, options.title);
  const identity = identityOf(design.identity);
  const labels = DECK_LABELS[design.lang ?? "pt"];
  const photoCap = options.includeImages ? Math.max(1, Math.round(Math.max(0, n - 1) * PHOTO_SHARE)) : 0;
  const galleryCap = options.includeImages ? (n >= SECOND_GALLERY_AT ? 2 : 1) : 0;
  const transition = options.preferDynamic ? "dynamic" : "fade";
  const report: ComposeReport = {
    elements: [], layouts: [], visuals: [], charts: [], photos: 0, trims: 0, unsourced: 0,
    dropped: { charts_disabled: 0, invalid_charts: 0, invalid_visuals: 0, photos_over_cap: 0, images_disabled: 0 },
  };
  const out: ComposedSlide[] = [];
  const picker = createLayoutPicker(design.seed);
  const diagramsUsed = new Map<string, number>();
  let prevIntent: string | undefined;
  let nextSide: "left" | "right" = design.seed % 2 ? "left" : "right";
  let contentPhotos = 0;
  let galleries = 0;

  // Decorações do tipo em rodízio: um slide nunca repete a do anterior.
  const { pool, max } = identity.accents;
  const accentCount = brief.element_density === "minimal" ? 1 : brief.element_density === "rich" ? max : Math.min(2, max);
  let accentAt = design.seed;
  const nextAccents = () => Array.from({ length: accentCount }, () => pool[accentAt++ % pool.length]);

  // As referências do último slide saem só do que foi citado ou informado.
  const cited = uniqueSources([
    ...sourcesInRequest(options.userText),
    ...aiSlides.flatMap((s) => [options.includeCharts ? str(record(s?.chart).source, 160) : undefined, str(s?.source, 160)]),
  ]);

  const finish = (slide: ComposedSlide, element: SlideElement, visual: SceneVisual | null, chart: ChartSpec | null) => {
    // Sem chaves vazias no jsonb (o renderer trata ausente e undefined igual).
    for (const k of Object.keys(slide.content)) if (slide.content[k] === undefined) delete slide.content[k];
    out.push(slide);
    report.elements.push(element);
    report.layouts.push(slide.layout_template);
    report.visuals.push(visual?.command ?? null);
    report.charts.push(chart?.type ?? null);
  };

  for (let i = 0; i < n; i++) {
    const ai = aiSlides[i] ?? {};
    const beat = beats[i];
    const act = beat?.narrative_act;
    const aiType = str(ai.slide_type, 30) ?? "content";
    let notes = str(ai.speaker_notes, 1600);

    // ── Capa: o título do usuário e a imagem mais literal do tema ─────────
    if (i === 0) {
      const cover_variant = identity.covers[design.seed % identity.covers.length];
      const content: Record<string, unknown> = {
        headline: options.title,
        subtitle: str(ai.subtitle, 260),
        cover_variant,
        layout_variant: Math.floor(design.seed / 7) % 2 ? "b" : "a",
        image_url: null,
        narrative_act: act ?? "hook",
        animation_intent: "hero-impact",
        transition,
        design,
        visual_accents: options.includeImages ? [] : nextAccents(),
      };
      if (options.includeImages) {
        const query = str(ai.image_query, 120) ?? options.title;
        content.image_query = query;
        content.image_strategy = "pexels";
        // A busca (inglês) vem primeiro; o título dá o contexto se a IA precisar gerar.
        content.asset = photoAsset(query, `${query} — ${options.title}`, options, brief, "COVER");
        report.photos++;
        if (COVER_PHOTO_SIDE[cover_variant]) nextSide = COVER_PHOTO_SIDE[cover_variant] === "left" ? "right" : "left";
      } else if (ai.image_query) {
        report.dropped.images_disabled++;
      }
      picker.note(arrangementOf({ type: "title_slide", layout: "split-hero", c: { cover_variant } }));
      finish({ slide_type: "title_slide", layout_template: "split-hero", speaker_notes: notes ?? null, content }, "cover", null, null);
      prevIntent = "hero-impact";
      continue;
    }

    // ── Texto saneado ─────────────────────────────────────────────────────
    let headline = str(ai.headline, 180);
    let subtitle = str(ai.subtitle, 260);
    let body_text = str(ai.body_text, 2000);
    let bullets = strList(ai.bullets, 8, 320);
    let stat_value = str(ai.stat_value, 24);
    let stat_label = str(ai.stat_label, 220);
    let quote_text = str(ai.quote_text, 600);
    const quote_author = str(ai.quote_author, 140);
    let metrics = listOf(ai.metrics, readMetric, 4);
    let cards = listOf(ai.cards, readCard, 6);
    const aside = str(ai.aside, 220);
    let source = str(ai.source, 160);

    // Frase sem autor identificado não é citação: é texto do próprio slide.
    if (quote_text && !isNamedAuthor(quote_author)) {
      if (body_text || bullets?.length) notes = appendNotes(notes, quote_text);
      else body_text = quote_text;
      quote_text = undefined;
    }
    // Um indicador sozinho é um número de destaque.
    if (metrics.length === 1) {
      if (!stat_value) ({ value: stat_value, label: stat_label } = metrics[0]);
      metrics = [];
    }
    if (cards.length === 1) cards = [];

    // ── Candidatos a protagonista ─────────────────────────────────────────
    const diagram = resolveDiagram(ai.visual, options.includeCharts);
    if (diagram.invalid) {
      report.dropped.invalid_visuals++;
      // O conteúdo de um diagrama recusado nunca some: vira tópicos.
      if (!bullets?.length) bullets = listOf(record(ai.visual).items, readCard, 6).map(cardLine);
    }
    let chart: ChartSpec | null = null;
    if (ai.chart) {
      if (!options.includeCharts) report.dropped.charts_disabled++;
      else if (!(chart = sanitizeChart(ai.chart))) report.dropped.invalid_charts++;
    }
    const query = str(ai.image_query, 120);
    const shots = listOf(ai.gallery, (r) => {
      const q = str(r.image_query ?? r.query, 120);
      return q ? { image_query: q, caption: str(r.caption, 70) } : null;
    }, 4);
    if ((query || shots.length) && !options.includeImages) report.dropped.images_disabled++;
    if (!bullets?.length) bullets = undefined;

    // Um protagonista por slide: diagrama > gráfico > indicadores > galeria >
    // citação > número > cartões > texto. A foto acompanha os quatro últimos.
    const element: SlideElement = diagram.visual ? "visual"
      : chart ? "chart"
      : metrics.length ? "metrics"
      : shots.length >= 2 && galleries < galleryCap ? "gallery"
      : quote_text ? "quote"
      : stat_value ? "stat"
      : cards.length ? "cards"
      : "text";
    const wantsPhoto = options.includeImages && !!(query ?? shots[0]?.image_query) && (element === "quote" || element === "stat" || element === "text");
    const photo = wantsPhoto && contentPhotos < photoCap;
    if (wantsPhoto && !photo) report.dropped.photos_over_cap++;

    // Quem perdeu a disputa segue nas notas; cartões ainda cabem como tópicos.
    if (cards.length && element !== "cards") {
      if (bullets?.length) notes = appendNotes(notes, dashed(cards.map(cardLine)));
      else bullets = cards.map(cardLine);
    }
    if (element === "cards" && bullets?.length) {
      notes = appendNotes(notes, dashed(bullets));
      bullets = undefined;
    }
    if (chart && element !== "chart") {
      notes = appendNotes(notes, dashed(chartToBullets(chart)));
      chart = null;
    }
    if (metrics.length && element !== "metrics") notes = appendNotes(notes, dashed(metrics.map((m) => `${m.value} — ${m.label}`)));
    if (element !== "quote" && quote_text) {
      notes = appendNotes(notes, `${labels.notes.quote}: "${quote_text}" — ${quote_author}`);
      quote_text = undefined;
    }
    if (element !== "stat" && stat_value) {
      notes = appendNotes(notes, `${labels.notes.highlight}: ${stat_value}${stat_label ? ` — ${stat_label}` : ""}`);
      stat_value = undefined;
      stat_label = undefined;
    }
    if (element === "quote") {
      // O slide de citação mostra só a citação: o resto vai para as notas.
      notes = appendNotes(notes, bullets && dashed(bullets));
      notes = appendNotes(notes, body_text);
      bullets = undefined;
      body_text = undefined;
    }
    if (element === "stat" && !stat_label) {
      stat_label = subtitle ?? headline;
      if (stat_label === subtitle) subtitle = undefined;
    }

    if (!headline) headline = (beat?.key_message ?? "").split(/\s+/).slice(0, 6).join(" ") || `Parte ${i + 1}`;
    // Slide nunca vazio: sem nenhum conteúdo além do título, usa a mensagem do roteiro.
    if (element === "text" && !body_text && !bullets?.length && !photo) {
      if (!subtitle && beat?.key_message && beat.key_message !== headline) body_text = beat.key_message;
    }

    // ── Origem dos números ────────────────────────────────────────────────
    const visual = diagram.visual && varyDiagram(diagram.visual, diagramsUsed);
    notes = appendNotes(notes, diagram.cut.length ? dashed(diagram.cut) : undefined);
    const plotted = chart?.values ?? (visual && getCommand(visual.command)?.dataVisual ? visual.items.map((it) => it.value ?? 0) : null);
    if (plotted && !source && !chart?.source && !comesFromUser(plotted, options.userText)) {
      if (chart) chart = { ...chart, source: labels.illustrative };
      else source = labels.illustrative;
      notes = appendNotes(notes, labels.notes.illustrativeChart);
      report.unsourced++;
    }
    const claims = element === "stat" ? [stat_value!] : element === "metrics" ? metrics.map((m) => m.value) : [];
    const claimText = `${headline} ${subtitle ?? ""} ${stat_label ?? ""} ${body_text ?? ""} ${metrics.map((m) => m.label).join(" ")}`;
    const doubtful = claims.filter((v) => /\d/.test(v) && !comesFromUser(v, options.userText));
    if (doubtful.length && (!source || isMadeUpSource(source)) && !citesSource(claimText)) {
      notes = appendNotes(notes, labels.notes.checkNumber(doubtful.join(", ")));
      report.unsourced++;
    }

    // ── Arranjo: mostra tudo e não repete o slide anterior ───────────────
    const last = i === n - 1;
    const references = last && identity.references && cited.length ? cited : undefined;
    if (last && identity.references && !cited.length) notes = appendNotes(notes, labels.notes.addReferences);
    const closing = element === "text" && (aiType === "conclusion" || (last && aiType !== "bullet_points"));
    const layoutOptions: LayoutOption[] = element === "visual"
      ? WIDE_FIRST.includes(visual!.command) || !fitsBeside(visual!) ? [["diagram-full", "a"], ["visual-hero", "a"]] : [["visual-hero", "a"], ["diagram-full", "a"]]
      : element === "chart" ? both("data-chart")
      : element === "metrics" ? both("metrics")
      : element === "gallery" ? both("gallery")
      : element === "quote" ? both("quote")
      : element === "stat" ? (body_text || bullets?.length ? [["stat-highlight", "b"], ["stat-highlight", "a"]] : both("stat-highlight"))
      : element === "cards" ? both("cards")
      : textOptions({ headline, body_text, bullets, photo, side: nextSide, section: aiType === "section_divider", closing });
    // Mais itens do que o arranjo comporta mudaria o desenho depois da escolha.
    const overflow = bullets?.slice(6);
    if (overflow?.length) {
      notes = appendNotes(notes, dashed(overflow));
      bullets = bullets!.slice(0, 6);
    }
    const gallery: GalleryPhoto[] = element === "gallery" ? shots.map((g) => ({
      image_query: g.image_query,
      image_url: null,
      ...(g.caption ? { caption: g.caption } : {}),
      asset: photoAsset(g.image_query, `${g.image_query} — ${headline}`, options, brief, "PHOTO", false),
    })) : [];
    const shape: ArrangementContent = {
      body_text, bullets, stat_value, quote_text, visual, chart,
      cards: element === "cards" ? cards : undefined,
      metrics: element === "metrics" ? metrics : undefined,
      gallery: gallery.length ? gallery : undefined,
      asset: photo ? { status: "pending" } : undefined,
    };
    const picked = picker.pick("content", shape, layoutOptions);

    // ── Quality Gate: o texto cabe na caixa; o excedente vai para as notas ─
    const items = visual ? visual.items.filter((it) => !(it.from && it.to)) : element === "cards" ? cards : undefined;
    const cap = deckCapacity(picked.arrangement, items?.length ?? 0, options.textDepth);
    if (references) {
      cap.bodyWords = Math.round(cap.bodyWords * 0.7);
      cap.totalWords = Math.round((cap.totalWords ?? cap.bodyWords) * 0.7);
    }
    const fit = fitToCapacity({ headline, subtitle, body_text, bullets, speaker_notes: notes, items }, cap, labels.notes.details);
    report.trims += fit.trims;
    const f = fit.value;
    let drawn = visual;
    if (visual && f.items) {
      let k = 0;
      const nodes = f.items;
      drawn = { ...visual, items: visual.items.map((it) => (it.from && it.to ? it : { ...it, ...nodes[k++] })) };
      diagramsUsed.set(visual.command, (diagramsUsed.get(visual.command) ?? 0) + 1);
    }

    // ── Derivações (nunca escritas pela IA) ─────────────────────────────
    const { layout, variant } = picked;
    const slideType = [element === "chart" ? "data_chart"
      : element === "quote" ? "quote"
      : element === "gallery" ? "image_text"
      : layout === "section" ? "section_divider"
      : layout === "closing" || aiType === "conclusion" ? "conclusion"
      : photo ? "image_text"
      : aiType === "bullet_points" && (f.bullets?.length || visual) ? "bullet_points"
      : "content"].find((t) => (SLIDE_TYPES as readonly string[]).includes(t))!;
    let intent = element === "chart" || element === "metrics" ? "data-reveal"
      : deriveAnimationIntent(slideType, visual?.command ?? null, act, element === "stat");
    if (intent === prevIntent) intent = INTENT_ALTERNATIVE[intent] ?? intent;

    const content: Record<string, unknown> = {
      headline: f.headline,
      subtitle: f.subtitle,
      body_text: f.body_text,
      bullets: f.bullets,
      layout_variant: variant,
      image_url: null,
      narrative_act: act,
      animation_intent: intent,
      transition,
      design,
      aside,
      source,
      references,
      ...(element === "chart" ? { chart } : {}),
      ...(element === "stat" ? { stat_value, stat_label } : {}),
      ...(element === "quote" ? { quote_text, quote_author } : {}),
      ...(element === "metrics" ? { metrics } : {}),
      ...(element === "cards" ? { cards: f.items } : {}),
      ...(gallery.length ? { gallery } : {}),
    };
    const arrangement: Arrangement = picker.settle(slideType, layout, { ...shape, ...content, asset: shape.asset } as ArrangementContent);
    // Só as cenas de texto têm canto livre para decoração.
    const { scene, block } = arrangement;
    content.visual_accents = !photo && (scene ? scene !== "gallery" : block === "text") ? nextAccents() : [];

    if (gallery.length) {
      galleries++;
      report.photos += gallery.length;
    }
    if (photo) {
      const q = (query ?? shots[0]?.image_query)!;
      content.image_query = q;
      content.image_strategy = "pexels";
      content.asset = photoAsset(q, `${q} — ${f.headline ?? options.title}`, options, brief, "PHOTO");
      report.photos++;
      contentPhotos++;
      if (arrangement.place === "photo-left" || arrangement.place === "photo-right") nextSide = arrangement.place === "photo-left" ? "right" : "left";
    }

    if (drawn) {
      const spec = getCommand(drawn.command)!;
      // Os campos do motor de cenas mantêm o slide legível em um site que ainda
      // não conhece a marca de modelo (aba aberta antes da publicação).
      content.engine_version = SCENE_ENGINE_VERSION;
      content.visual = drawn;
      content.motion = { preset: spec.motion } satisfies MotionSpec;
      content.background = pickBackground(act, brief, { mediaKind: null, component: spec.component, layout, index: i });
    }

    finish({ slide_type: slideType, layout_template: layout, speaker_notes: f.speaker_notes ?? null, content }, photo && element === "text" ? "photo" : element, drawn ?? null, chart);
    prevIntent = intent;
  }

  // O número da parte só ajuda quando há mais de uma.
  const sections = out.filter((s) => s.layout_template === "section");
  if (sections.length > 1) sections.forEach((s, k) => { s.content.section = k + 1; });
  return { slides: out, report };
}

/** Os diagramas oferecidos à IA estão no registro e são nativos (teste de paridade). */
export function v1DiagramSpecs(): VisualCommandSpec[] {
  return V1_VISUAL_COMMANDS.map((id) => getCommand(id)).filter((s): s is VisualCommandSpec => !!s && isV1Diagram(s));
}

/** O conteúdo do diagrama cumpre o contrato do comando? (validação usada pelo chat). */
export function diagramIsValid(visual: SceneVisual): boolean {
  const spec = getCommand(visual.command);
  return !!spec && isV1Diagram(spec) && checkCommand(spec, visual).ok;
}

/** Converte o gráfico recusado em bullets (reexportado para o chat-editor). */
export { chartToBullets };
