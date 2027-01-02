// Edição pelo chat dos slides com marca de modelo de design (Original e Estúdio).
//
// O desenho (_shared/arrangement.ts) já mostra o que o slide tem em qualquer
// modelo de página; aqui ficam os campos que só esses slides usam, os diagramas
// que eles desenham e as regras de origem de números, citações e referências.
// Slides de apresentações antigas seguem pelo caminho de sempre
// (editDirector.ts). Módulo puro (Deno e Vite).

import { DECK_DIAGRAMS, fitsBeside, shapeOf, videoOf, type ArrangementContent } from "./arrangement.ts";
import { chartToBullets, sanitizeChart, type ChartSpec } from "./chartSpec.ts";
import { appendNotes, cardLine, dashed, itemLine, MAX_CARDS, MAX_METRICS, MAX_PHOTOS, metricLine, readCards, readMetrics, readShots, resolveDiagram } from "./deckContent.ts";
import type { CardItem, GalleryPhoto, Metric } from "./deckFields.ts";
import { DECK_LABELS } from "./deckLabels.ts";
import type { DesignMark } from "./designModel.ts";
import { comesFromUser, isNamedAuthor, typedByUser, unsourcedNumbers } from "./honesty.ts";
import { pageKey, pageOptions, videoLayout } from "./layoutPicker.ts";
import { SCENE_ICONS } from "./sceneIcons.ts";
import { SCENE_ENGINE_VERSION, type SlideAsset } from "./sceneMedia.ts";
import { str, strList } from "./sceneResolver.ts";
import { DECK_LAYOUTS } from "./slideComposition.ts";
import type { SceneVisual } from "./visualBlock.ts";
import { getCommand } from "./visualCommands.ts";

type Slide = Record<string, unknown>;

/** Campos que a IA pode ler e editar só nestes slides. */
export const DECK_EDITABLE = ["cards", "metrics", "aside", "source", "references", "layout_variant"] as const;
/** Elementos que o chat pode remover só destes slides. */
export const DECK_REMOVABLE = ["cards", "metrics", "gallery", "aside", "source", "references"] as const;

type Props = Record<string, Record<string, unknown>>;

/**
 * Esquema da edição para estes slides: o de sempre (`base`), com os modelos de
 * página e os diagramas que eles desenham, os campos próprios e sem o fundo e o
 * movimento, que vêm do modelo de design.
 */
export function deckPatchProps(base: Props): Props {
  const text = { type: "string" };
  const { background: _background, motion: _motion, ...shared } = base;
  const visual = shared.visual as { properties: Props };
  const remove = shared.remove as { items: { enum: readonly string[] } };
  return {
    ...shared,
    layout_template: { type: "string", enum: DECK_LAYOUTS },
    visual: { ...visual, properties: { ...visual.properties, command: { type: "string", enum: DECK_DIAGRAMS } } },
    remove: { type: "array", items: { type: "string", enum: [...remove.items.enum, ...DECK_REMOVABLE] }, description: "Elementos a REMOVER deste slide; image tira todas as fotos." },
    layout_variant: { type: "string", enum: ["a", "b"], description: "Os dois arranjos de cada layout_template." },
    cards: {
      type: "array",
      description: `Lista COMPLETA de cartões (2 a ${MAX_CARDS}).`,
      items: { type: "object", properties: { label: text, detail: text, icon: { type: "string", enum: SCENE_ICONS } }, required: ["label"] },
    },
    metrics: {
      type: "array",
      description: `Lista COMPLETA de indicadores (2 a ${MAX_METRICS}).`,
      items: { type: "object", properties: { value: text, label: text }, required: ["value", "label"] },
    },
    gallery: {
      type: "array",
      description: `Lista COMPLETA das fotos da galeria (2 a ${MAX_PHOTOS}); repita a image_query das que ficam.`,
      items: { type: "object", properties: { image_query: text, caption: text }, required: ["image_query"] },
    },
    video: { type: "boolean", description: "Com replace_image: true para um vídeo curto no lugar da foto." },
    aside: { type: "string", description: "Recado de 1 frase, ao lado do conteúdo." },
    source: { type: "string", description: "Fonte e ano do número do slide." },
    references: { type: "array", items: text, description: "Só as referências que o usuário informou." },
  };
}

export const DECK_EDIT_RULES = `CAMPOS DESTES SLIDES:
- cards: ideias independentes (label até 4 palavras, detail curto, icon). metrics: números do mesmo assunto (value curto, como "38 min"). gallery: fotos que se completam (image_query em inglês, caption de 1-3 palavras). aside: 1 frase ao lado do conteúdo. source: fonte e ano do número. references: só as que o usuário informar.
- Um protagonista por slide: visual, chart, metrics, cards, gallery, quote ou stat. Para trocar, remova o antigo e mande o novo no mesmo patch.
- "Mude o layout" ou "mude o arranjo" = layout_template e/ou layout_variant ("a" ou "b"), sem mexer no texto.
- Trocar uma foto da galeria = gallery completa com a image_query nova no lugar da antiga.
- Vídeo no lugar da foto = replace_image:true + video:true + image_query de uma cena com movimento.`;

/** Foto a buscar em segundo plano: real primeiro; IA só se a busca não achar. */
export function pendingPhoto(query: string, subject: string, allowAi = true): SlideAsset {
  return {
    status: "pending",
    source: "pexels",
    kind: "photo",
    aspect: "16:9",
    query,
    allow_ai_fallback: allowAi,
    budget_mode: "balanced",
    recipe: { command: "PHOTO", kind: "scene", subject: `${query} — ${subject}`.slice(0, 160), aspect: "16:9" },
  };
}

/** A foto cuja busca não mudou continua a mesma; as outras são buscadas. */
function mergeGallery(before: unknown, raw: unknown, headline: string): GalleryPhoto[] {
  const left = Array.isArray(before) ? [...(before as GalleryPhoto[])] : [];
  return readShots(raw).map((shot) => {
    const i = left.findIndex((p) => p.image_query === shot.image_query);
    if (i >= 0) return { ...left.splice(i, 1)[0], ...shot };
    return { ...shot, image_url: null, asset: pendingPhoto(shot.image_query, headline, false) };
  });
}

/** Blocos que ocupam o miolo do slide: só um aparece por vez. */
const BLOCKS = ["visual", "chart", "metrics", "cards"] as const;
type Block = (typeof BLOCKS)[number];
const blockLines = (block: Block, value: unknown): string[] =>
  block === "visual" ? (value as SceneVisual).items.map(itemLine)
    : block === "chart" ? chartToBullets(value as ChartSpec)
    : block === "metrics" ? (value as Metric[]).map(metricLine)
    : (value as CardItem[]).map(cardLine);

/** Modelo de página de cada elemento que chega ao slide. */
const LAYOUT_FOR: readonly (readonly [field: string, layout: string])[] = [
  ["visual", "visual-hero"], ["chart", "data-chart"], ["metrics", "metrics"], ["cards", "cards"],
  ["gallery", "gallery"], ["quote_text", "quote"], ["stat_value", "stat-highlight"],
];

const filled = (v: unknown): boolean => (Array.isArray(v) ? v.length > 0 : v !== undefined && v !== null && v !== "");

/**
 * Termina a edição de um slide com marca. `next` já tem os textos, a imagem e o
 * bloco visual do patch; `orig` é o slide antes dele e `said`, o pedido do usuário.
 */
export function settleDeckSlide(next: Slide, orig: Slide, patch: Slide, mark: DesignMark, said: string): void {
  const labels = DECK_LABELS[mark.lang ?? "pt"];
  const note = (extra: string) => { next.speaker_notes = appendNotes(next.speaker_notes as string | undefined, extra); };
  const removed = new Set(Array.isArray(patch.remove) ? patch.remove : []);

  // ── Campos próprios ─────────────────────────────────────────────────────
  if (patch.layout_variant === "a" || patch.layout_variant === "b") next.layout_variant = patch.layout_variant;
  if (Array.isArray(patch.cards)) next.cards = readCards(patch.cards);
  if (Array.isArray(patch.metrics)) next.metrics = readMetrics(patch.metrics);
  if (Array.isArray(patch.gallery)) next.gallery = mergeGallery(orig.gallery, patch.gallery, String(next.headline ?? ""));
  for (const k of ["aside", "source"] as const) next[k] = str(patch[k], k === "aside" ? 220 : 160) ?? next[k];
  if (Array.isArray(patch.references)) {
    const known = [...((orig.references as string[] | undefined) ?? []), said].join("\n");
    const kept = strList(patch.references, 6, 180)?.filter((r) => typedByUser(r, known));
    if (kept?.length) next.references = kept;
  }
  for (const k of DECK_REMOVABLE) if (removed.has(k) || !filled(next[k])) next[k] = null;
  // "Tire a imagem" vale para todas as fotos do slide.
  if (removed.has("image")) next.gallery = null;
  // O vídeo sai com a foto que era a capa dele; o pedido novo é buscado como o da foto.
  if (next.video && !videoOf(next as ArrangementContent)) next.video = null;
  const asset = next.asset as SlideAsset | null | undefined;
  if (patch.video === true && asset?.status === "pending") next.asset = { ...asset, video: true };

  // ── Diagrama e gráfico que estes slides desenham ────────────────────────
  if (next.visual) {
    const { visual, cut } = resolveDiagram(next.visual, true);
    if (!visual && !filled(next.bullets)) next.bullets = readCards((next.visual as Slide).items).map(cardLine);
    next.visual = visual;
    if (cut.length) note(dashed(cut));
    if (visual) {
      next.engine_version = SCENE_ENGINE_VERSION;
      next.motion ??= { preset: getCommand(visual.command)!.motion };
    }
  }
  if (patch.chart && !removed.has("chart")) {
    const before = (orig.chart ?? {}) as Partial<ChartSpec>, sent = patch.chart as Partial<ChartSpec>;
    // Os mesmos valores mantêm a fonte; valores novos precisam da deles.
    const same = !sent.values || JSON.stringify(sent.values) === JSON.stringify(before.values);
    const chart = sanitizeChart({ ...before, ...(same ? {} : { source: undefined }), ...sent });
    if (chart) next.chart = chart.source || next.source || same || comesFromUser(chart.values, said) ? chart : { ...chart, source: labels.illustrative };
  }

  // ── Um protagonista: o que chegou agora fica; o outro segue nas notas ───
  const came = (k: string) => filled(next[k]) && !filled(orig[k]);
  const lead = BLOCKS.find(came);
  if (lead) {
    for (const k of BLOCKS) {
      if (k === lead || !filled(next[k])) continue;
      note(dashed(blockLines(k, next[k])));
      next[k] = null;
    }
  }
  // O diagrama retirado vira lista, a não ser que outro bloco tenha chegado no lugar.
  if (removed.has("visual") && orig.visual && !patch.bullets && !filled(orig.bullets)) next.bullets = lead ? null : blockLines("visual", orig.visual);

  // ── Origem do que virou destaque ────────────────────────────────────────
  if (patch.quote_text && filled(next.quote_text) && !isNamedAuthor(next.quote_author as string) && !typedByUser(String(next.quote_text), said)) {
    // Frase sem autor identificado não é citação: é texto do próprio slide.
    if (filled(next.body_text)) note(String(next.quote_text));
    else next.body_text = next.quote_text;
    next.quote_text = null;
    next.quote_author = null;
  }
  const before = JSON.stringify([orig.stat_value, orig.metrics]);
  const values = [patch.stat_value ? next.stat_value : null, ...(patch.metrics ? ((next.metrics as Metric[] | null) ?? []).map((m) => m.value) : [])]
    .filter((v): v is string => typeof v === "string" && !before.includes(JSON.stringify(v)));
  const text = [next.headline, next.subtitle, next.stat_label, next.body_text, ...((next.metrics as Metric[] | null) ?? []).map((m) => m.label)].join(" ");
  const doubtful = unsourcedNumbers(values, { source: next.source as string | null, text, userText: said });
  if (doubtful.length) note(labels.notes.checkNumber(doubtful.join(", ")));

  // ── Modelo de página ────────────────────────────────────────────────────
  const row = (s: Slide) => shapeOf({ slide_type: String(s.slide_type ?? "content"), layout_template: String(s.layout_template ?? "title-content"), content: s });
  const PAGE = ["layout_template", "layout_variant", "cover_variant"];
  const asked = PAGE.some((k) => typeof patch[k] === "string");
  if (!asked) {
    const to = LAYOUT_FOR.find(([k]) => came(k))?.[1];
    if (to) next.layout_template = to === "visual-hero" && !fitsBeside(next.visual as SceneVisual) ? "diagram-full" : to;
    else if (patch.video === true) next.layout_template = videoLayout(row(orig), next as ArrangementContent) ?? next.layout_template;
    return;
  }
  // "Mude o layout" precisa mudar o desenho: o que não muda nada dá lugar ao próximo.
  const only = Object.keys(patch).every((k) => k === "index" || PAGE.includes(k));
  const now = pageKey(row(orig));
  if (only && pageKey(row(next)) === now) {
    const options = pageOptions(row(next));
    const { layout, patch: page } = options[(options.findIndex((o) => o.arrangement.key === now) + 1) % options.length];
    Object.assign(next, page, { layout_template: layout });
  }
}
