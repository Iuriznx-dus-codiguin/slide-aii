// Leitura do que a IA escreve para os slides com marca de modelo de design. A
// geração (deckComposer.ts) e a edição pelo chat (deckEdit.ts) usam a mesma:
// limites iguais e nenhum valor malformado no slide. Módulo puro (Deno e Vite).

import { DECK_DIAGRAMS, type DeckDiagram } from "./arrangement.ts";
import { formatChartValue } from "./chartSpec.ts";
import type { CardItem, GalleryPhoto, Metric } from "./deckFields.ts";
import { isSceneIcon } from "./sceneIcons.ts";
import { str } from "./sceneResolver.ts";
import { resolveCommandChain, sanitizeVisual, type SceneVisual, type VisualItem } from "./visualBlock.ts";
import type { VisualCommandSpec } from "./visualCommands.ts";

/** Quantos itens cada bloco comporta. */
export const MAX_CARDS = 6;
export const MAX_METRICS = 4;
export const MAX_PHOTOS = 4;

export const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const listOf = <T,>(raw: unknown, read: (r: Record<string, unknown>) => T | null, max: number): T[] =>
  (Array.isArray(raw) ? raw : []).map((it) => read(record(it))).filter((x): x is T => x !== null).slice(0, max);

export const readCards = (raw: unknown): CardItem[] => listOf(raw, (r) => {
  const label = str(r.label, 70), detail = str(r.detail, 260);
  if (!label) return detail ? { label: detail } : null;
  return { label, ...(detail ? { detail } : {}), ...(isSceneIcon(r.icon) ? { icon: r.icon } : {}) };
}, MAX_CARDS);

export const readMetrics = (raw: unknown): Metric[] => listOf(raw, (r) => {
  const value = str(r.value, 16), label = str(r.label, 120);
  return value && label ? { value, label } : null;
}, MAX_METRICS);

/** Fotos pedidas para uma galeria: a busca e a legenda. */
export const readShots = (raw: unknown): Pick<GalleryPhoto, "image_query" | "caption">[] => listOf(raw, (r) => {
  const image_query = str(r.image_query ?? r.query, 120), caption = str(r.caption, 70);
  return image_query ? { image_query, ...(caption ? { caption } : {}) } : null;
}, MAX_PHOTOS);

/** O mesmo conteúdo em uma linha de texto. */
export const cardLine = (c: Pick<CardItem, "label" | "detail">): string => (c.detail ? `${c.label}: ${c.detail}` : c.label);
export const metricLine = (m: Metric): string => `${m.value} — ${m.label}`;
export function itemLine(it: VisualItem): string {
  const detail = [it.value !== undefined ? formatChartValue(it.value, it.unit) : "", it.from && it.to ? `${it.from} → ${it.to}` : "", it.detail]
    .filter(Boolean).join(" — ");
  return it.label ? cardLine({ label: it.label, detail }) : detail;
}

/** Pontos que o apresentador comenta: os tópicos ou, sem eles, os cartões e os indicadores. */
export function spokenPoints(c: { bullets?: unknown; cards?: unknown; metrics?: unknown }): string[] {
  if (Array.isArray(c.bullets) && c.bullets.length) return c.bullets.map(String);
  return [...readCards(c.cards).map(cardLine), ...readMetrics(c.metrics).map(metricLine)];
}

/** Um parágrafo a mais nas notas do orador. */
export const appendNotes = (notes: string | undefined, extra: string | undefined): string | undefined => {
  const e = extra?.trim();
  if (!e) return notes;
  return notes ? `${notes}\n\n${e}` : e;
};
export const dashed = (items: string[]) => items.map((x) => `• ${x}`).join("\n");

const isDeckDiagram = (id: string): id is DeckDiagram => (DECK_DIAGRAMS as readonly string[]).includes(id);

/** Diagrama aceito nos slides com marca (também os fallbacks da cadeia, como SEQUENCE). */
export const isV1Diagram = (spec: VisualCommandSpec): boolean => spec.mvp && isDeckDiagram(spec.id);

/** Diagrama válido, já pela cadeia de fallback do motor de cenas. */
export function resolveDiagram(raw: unknown, includeCharts: boolean): { visual: SceneVisual | null; invalid: boolean; cut: string[] } {
  const clean = sanitizeVisual(raw);
  if (!clean) return { visual: null, invalid: raw !== undefined && raw !== null, cut: [] };
  const res = resolveCommandChain(clean, (spec) => isV1Diagram(spec) && (includeCharts || !spec.dataVisual));
  if (!res.visual) return { visual: null, invalid: true, cut: [] };
  // Itens além do que o desenho comporta seguem nas notas.
  const cut = clean.items.slice(res.visual.items.length).map(itemLine);
  return { visual: { ...res.visual, render_mode: "native" }, invalid: false, cut };
}
