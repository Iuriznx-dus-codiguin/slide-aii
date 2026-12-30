// Arrumação dos slides com marca de modelo (_shared/designModel.ts): o que vira
// protagonista, onde ele fica e quais arranjos são de fato diferentes.
//
// A mesma conta serve ao compositor, que escolhe sem repetir o slide anterior,
// e à tela, que desenha. O modelo de página pedido só vale quando o conteúdo
// sustenta, e o que o slide tem nunca some. Módulo puro (Deno e Vite).

import { sanitizeChart } from "./chartSpec.ts";
import type { CardItem, DeckFields, GalleryPhoto, SlideVideo } from "./deckFields.ts";
import { readDesign } from "./designModel.ts";
import type { SlideAsset } from "./sceneMedia.ts";
import type { SceneVisual } from "./visualBlock.ts";

/** Diagramas com desenho próprio nos slides com marca. */
export const DECK_DIAGRAMS = [
  "TIMELINE", "PROCESS_FLOW", "STEP_BY_STEP", "CYCLE", "SIDE_BY_SIDE", "BEFORE_AFTER", "FUNNEL", "PYRAMID", "CONCEPTUAL_MODEL",
  "SEQUENCE", "PIPELINE", "WORKFLOW", "LOOP", "EVOLUTION", "PROGRESSION", "FEATURE_COMPARISON", "SCALE_COMPARISON", "LAYERED_VIEW",
] as const;
export type DeckDiagram = (typeof DECK_DIAGRAMS)[number];

/** Cenas de slide inteiro. */
export type SceneName = "cover" | "section" | "statement" | "quote" | "stat" | "closing" | "full-image" | "gallery";
/** Onde fica o miolo em relação ao título, no esqueleto comum. */
export type Place = "under" | "beside" | "center" | "photo-left" | "photo-right";
export type LayoutVariant = "a" | "b";

/** O que a conta precisa do conteúdo do slide. */
export interface ArrangementContent extends Pick<DeckFields, "layout_variant" | "cards" | "metrics" | "gallery" | "video"> {
  body_text?: string;
  bullets?: string[];
  stat_value?: string;
  quote_text?: string;
  image_url?: string | null;
  asset?: Pick<SlideAsset, "status" | "video"> | null;
  cover_variant?: string;
  visual?: SceneVisual | null;
  chart?: unknown;
}
export interface SlideShape { type: string; layout: string; c: ArrangementContent }

export interface Arrangement {
  /** Cena de slide inteiro, ou null no esqueleto comum. */
  scene: SceneName | null;
  /** O que ocupa o miolo: cena, comando do diagrama, `chart`, `cards`, `list`… */
  block: string;
  place: Place | "full";
  /** Slides vizinhos com a mesma chave parecem o mesmo slide. */
  key: string;
}

/** Fotos do slide, na ordem: a principal e as da galeria. A que falhou não deixa buraco. */
export function photosOf(c: ArrangementContent): GalleryPhoto[] {
  const main = c.image_url || c.asset?.status === "pending" ? [{ image_query: "", image_url: c.image_url ?? null }] : [];
  return [...main, ...(c.gallery ?? []).filter((g) => g.image_url || g.asset?.status === "pending")];
}

/** A foto do slide: pronta, a caminho (o lugar fica reservado) ou nenhuma. */
export const photoOf = (c: ArrangementContent): GalleryPhoto | null => photosOf(c)[0] ?? null;

/** O vídeo do slide, que só vale enquanto a foto for a capa dele: trocar a foto tira o vídeo. */
export const videoOf = (c: Pick<ArrangementContent, "video" | "image_url">): SlideVideo | null => (c.video && c.image_url === c.video.poster ? c.video : null);

export const canDraw = (visual?: SceneVisual | null): visual is SceneVisual =>
  !!visual && (DECK_DIAGRAMS as readonly string[]).includes(visual.command) && visual.items.length >= 2;

/** Desenhos que só funcionam na largura toda. */
const WIDE_ONLY: ReadonlySet<string> = new Set(["WORKFLOW", "LOOP", "EVOLUTION", "PROGRESSION", "FEATURE_COMPARISON", "SCALE_COMPARISON"]);
/** O diagrama cabe ao lado do título? Com muitos itens, só embaixo dele. */
export const fitsBeside = (visual: SceneVisual): boolean => visual.items.length <= 5 && !WIDE_ONLY.has(visual.command);

/** "Termo: explicação" → rótulo e detalhe; frase comum fica inteira. */
export function splitBullet(text: string): CardItem {
  const m = text.match(/^([^:.?!]{2,44}):\s+(\S.*)$/s);
  return m ? { label: m[1], detail: m[2] } : { label: text };
}

/** Lista curta vira cartão: mais visual e mais fácil de ler de longe. */
export function cardsFrom(bullets: string[] = []): CardItem[] | null {
  if (bullets.length < 2 || bullets.length > 6 || bullets.some((b) => b.length > 110)) return null;
  return bullets.map(splitBullet);
}

/** Cartões cabem ao lado do título até quatro. */
const cardsBeside = (count: number, variant: LayoutVariant) => variant === "b" && count <= 4;

/**
 * Cena de slide inteiro deste slide, ou null quando ele usa o esqueleto comum.
 * A cena só vale quando mostra tudo o que o slide tem.
 */
export function sceneOf({ type, layout, c }: SlideShape): SceneName | null {
  if (type === "title_slide" || layout === "title-only" || layout === "split-hero") return "cover";
  if (canDraw(c.visual) || c.chart || c.cards?.length || c.metrics?.length) return null;
  const list = !!c.bullets?.length, stat = !!c.stat_value, quote = !!c.quote_text;
  // Com duas fotos ou mais, só a galeria mostra todas.
  if (!stat && !quote && photosOf(c).length >= 2) return "gallery";
  if (layout === "stat-highlight" && stat && !quote) return "stat";
  if (layout === "quote" && quote && !stat && !list) return "quote";
  if (stat || quote) return null;
  if (layout === "full-image" && photoOf(c)) return "full-image";
  if (layout === "closing") return "closing";
  if (list) return null;
  if (layout === "section" || layout === "statement") return layout;
  return c.body_text || photoOf(c) ? null : "statement";
}

/** Cenas que têm um arranjo só quando o slide traz foto. */
const ONE_WITH_PHOTO: readonly SceneName[] = ["statement", "quote", "stat", "closing"];

/** O que ocupa o miolo do slide e onde. */
export function arrangementOf(slide: SlideShape): Arrangement {
  const { layout, c } = slide;
  const variant: LayoutVariant = c.layout_variant === "b" ? "b" : "a";
  const photo = !!photoOf(c);
  const scene = sceneOf(slide);
  if (scene) {
    const detail = scene === "cover" ? c.cover_variant ?? "" : photo && ONE_WITH_PHOTO.includes(scene) ? "photo" : variant;
    return { scene, block: scene, place: "full", key: `${scene}/${detail}` };
  }
  const framed = (block: string, place: Place, detail = ""): Arrangement => ({ scene: null, block, place, key: `${block}/${place}${detail}` });
  if (canDraw(c.visual)) return framed(c.visual.command, photo ? "photo-right" : layout !== "diagram-full" && fitsBeside(c.visual) ? "beside" : "under");
  if (c.chart && sanitizeChart(c.chart)) return framed("chart", photo ? "photo-right" : variant === "a" ? "beside" : "under");
  if (c.metrics?.length) return framed(variant === "b" && c.metrics.length > 1 ? "metrics-lead" : "metrics", photo ? "photo-right" : "under");
  if (c.cards?.length) return framed("cards", photo ? "photo-right" : cardsBeside(c.cards.length, variant) ? "beside" : "under");
  if (photo && layout === "video") return framed("video", variant === "b" ? "under" : "beside");
  if (photo) return framed("text", layout === "image-left" ? "photo-left" : "photo-right", variant === "b" ? "/bleed" : "");
  if (layout === "centered" && variant === "a") return framed("text", "center");
  const cards = !c.body_text && !c.stat_value && !c.quote_text && layout !== "title-content" ? cardsFrom(c.bullets) : null;
  if (cards) return framed("cards", cardsBeside(cards.length, variant) ? "beside" : "under");
  return framed("text", variant === "b" ? "beside" : "under");
}

/** Slide como o compositor e o editor o guardam. */
export interface DeckRow { slide_type: string; layout_template: string; content?: unknown }
export const shapeOf = (s: DeckRow): SlideShape => ({ type: s.slide_type, layout: s.layout_template, c: (s.content ?? {}) as ArrangementContent });

/** O slide mostra um gráfico, um diagrama ou uma foto que se cita como figura? */
function isFigure(slide: SlideShape): boolean {
  const scene = sceneOf(slide);
  return (!scene || scene === "full-image") && (canDraw(slide.c.visual) || !!sanitizeChart(slide.c.chart) || !!photoOf(slide.c));
}

/**
 * Numera as partes e as figuras na ordem atual dos slides. Slide que já está
 * certo volta o mesmo objeto; apresentação antiga (sem marca) não muda.
 */
export function numberSlides<T extends DeckRow>(slides: T[]): T[] {
  const shapes = slides.map((s) => (readDesign(s.content) ? shapeOf(s) : null));
  // O número da parte só ajuda quando há mais de uma.
  const parts = shapes.filter((s) => s && sceneOf(s) === "section").length;
  let part = 0, fig = 0, changed = false;
  const out = slides.map((slide, i) => {
    const shape = shapes[i];
    if (!shape) return slide;
    const section = parts > 1 && sceneOf(shape) === "section" ? ++part : undefined;
    const figure = isFigure(shape) ? ++fig : undefined;
    const { section: oldSection, figure: oldFigure, ...content } = slide.content as DeckFields;
    if (section === oldSection && figure === oldFigure) return slide;
    changed = true;
    return { ...slide, content: { ...content, ...(section ? { section } : {}), ...(figure ? { figure } : {}) } };
  });
  return changed ? out : slides;
}
