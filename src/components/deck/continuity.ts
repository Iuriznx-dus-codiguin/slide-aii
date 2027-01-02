// Continuidade entre slides vizinhos no modo dinâmico.
//
// Cada forma do slide (cartão, nó, barra, painel, foto) ocupa um lugar com nome:
// "item-0", "panel", "plate" (o painel do gráfico), "photo"… Ao trocar de slide,
// o lugar novo herda a identidade de um lugar do slide anterior, e a forma
// permanece, se move e se transforma em vez de sumir e aparecer. Quem herda de
// quem, nesta ordem:
//   1. itens com o mesmo nome nos dois slides;
//   2. o item que virou assunto do slide seguinte (ou o contrário, na volta);
//   3. se só um dos dois tem foto, ela e o primeiro item livre;
//   4. os demais, na ordem de leitura.
// Nada disso é gravado: vale para qualquer ordem de navegação e depois de editar.
import { createContext, useContext, useId } from "react";
import { cardsFrom, photoOf } from "../../../supabase/functions/_shared/arrangement.ts";
import { sanitizeChart } from "../../../supabase/functions/_shared/chartSpec.ts";
import { analyzeItems } from "../../../supabase/functions/_shared/visualBlock.ts";
import type { DeckContent } from "./kit";

/** Formas ligadas por slide: acima disso o olho não acompanha e o celular sofre. */
export const MAX_ITEMS = 8;
export const itemSlot = (i: number) => (i < MAX_ITEMS ? `item-${i}` : undefined);

/** Filete deitado e em pé: um não vira o outro, senão passaria por um bloco enorme. */
const LINES = new Set(["line", "rule"]);

/** Os tópicos são os itens do slide? Ao lado de um desenho, os itens são os dele. */
export const listed = (c: DeckContent) => !c.visual?.items?.length && !c.cards?.length && !c.metrics?.length && !c.chart;
/** Lugar do marcador de um tópico no PowerPoint: o de um item, ou um só dele. */
export const markSlot = (c: DeckContent, i: number) => (listed(c) || i >= MAX_ITEMS ? itemSlot(i) : `mark-${i}`);

const plain = (s = "") => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Nomes dos itens do slide, na ordem em que são desenhados. */
export function labelsOf(c: DeckContent): string[] {
  const chart = c.chart ? sanitizeChart(c.chart) : null;
  const items = c.visual?.items?.length ? analyzeItems(c.visual.items).nodes : c.cards?.length ? c.cards : c.metrics?.length ? c.metrics : null;
  // Só barra é forma: linha, área e fatia são desenho, e quem viaja é o painel.
  const bars = chart?.type.endsWith("bar") ? chart.labels : [];
  const labels = items ? items.map((i) => i.label) : chart ? bars : (cardsFrom(c.bullets) ?? []).map((i) => i.label);
  return labels.slice(0, MAX_ITEMS).map(plain);
}

/** O título fala deste item? "Etapa 2: Colheita" fala de "Colheita". */
const about = (title: string, label: string) => label.length > 3 && ` ${title} `.includes(` ${label} `);

interface Side { title: string; labels: string[]; photo?: boolean }

/** Para cada lugar do slide novo, os lugares do anterior que ele aceita herdar. */
export function heirs(prev: Side, next: Side): (slot: string) => string[] {
  const pairs = new Map<number, number>();
  next.labels.forEach((label, i) => {
    const j = prev.labels.findIndex((l, k) => l === label && ![...pairs.values()].includes(k));
    if (label && j >= 0) pairs.set(i, j);
  });
  const focus = prev.labels.findIndex((l, j) => about(next.title, l) && ![...pairs.values()].includes(j));
  const origin = next.labels.findIndex((l, i) => about(prev.title, l) && !pairs.has(i));
  const rest = Array.from({ length: MAX_ITEMS }, (_, j) => j).filter((j) => j !== focus && ![...pairs.values()].includes(j));
  const free = Array.from({ length: MAX_ITEMS }, (_, i) => i).filter((i) => i !== origin && !pairs.has(i));
  const zoom = focus >= 0 ? [`item-${focus}`] : [];
  // A foto é a maior forma do slide: some e surge sozinha só se não há item livre.
  const grown = next.photo && !prev.photo && focus < 0 ? [`item-${rest.shift()}`] : [];
  const photo = next.photo ? [] : ["photo"];
  return (slot) => {
    const i = slot.startsWith("item-") ? Number(slot.slice(5)) : -1;
    if (i < 0) {
      if (LINES.has(slot) || slot.startsWith("mark-")) return [slot];
      if (slot === "panel") return ["panel", ...zoom, ...photo, "plate", "hub", "item-0"];
      if (slot === "plate") return ["plate", ...zoom, "panel", ...photo, ...(next.labels.length ? [] : ["item-0"])];
      return [slot, ...zoom, "panel", "plate", ...(slot === "photo" ? grown : [])];
    }
    if (pairs.has(i)) return [`item-${pairs.get(i)}`];
    if (i === origin) return ["panel", "hub", "photo", "item-0"];
    const order = free.indexOf(i);
    const own = rest[order] === undefined ? [] : [`item-${rest[order]}`];
    return order === 0 ? [...zoom, ...photo, ...own, "plate", "panel", "hub"] : own;
  };
}

export interface Link {
  /** Identidade compartilhada; ausente quando outro elemento já ocupa o lugar. */
  id?: string;
  /** A forma já estava na tela no slide anterior. */
  kept: boolean;
  /** Cor que ela tinha lá; uma linha de texto tem lugar, mas não cor. */
  paint?: string;
  /** Muda a cada slide: é o que autoriza a biblioteca a animar de um para o outro. */
  slide: string;
}

let serial = 0;

/** As formas de um slide na tela e de onde cada uma veio. */
export class Thread {
  private places = new Map<string, { owner: string; link: Link; paint?: string }>();
  private accepts: ((slot: string) => string[]) | null;
  private photos = new Set<string>();
  private side: Side;
  private receives: boolean;
  constructor(readonly slide: string, c: DeckContent | undefined, private prev: Thread | null) {
    this.side = { title: plain(c?.headline), labels: c ? labelsOf(c) : [], photo: !!c && !!photoOf(c) };
    // Item que o slide anterior desenhou sem forma própria (fatia, camada) não tem lugar a deixar.
    const left = prev && { ...prev.side, labels: prev.side.labels.map((l, i) => (prev.places.has(`item-${i}`) ? l : "")) };
    this.accepts = left ? heirs(left, this.side) : null;
    const brings = !!prev && [...prev.places.keys()].some((slot) => !LINES.has(slot));
    this.receives = brings && !!c && (this.side.labels.length > 0 || !!c.chart || !!this.side.photo);
    // Só o vizinho importa: sem isto, cada slide seguraria todos os anteriores.
    if (prev) prev.prev = null;
  }
  /** Tempo para o título (sempre) e as formas (quando há) chegarem. */
  get arrival(): number {
    return !this.accepts ? 0 : this.receives ? 0.24 : 0.12;
  }
  carriesPhoto(id: string): boolean {
    this.photos.add(id);
    return !!this.prev?.photos.has(id);
  }
  /** Reserva um lugar para quem o desenha, com a cor dele; pedir de novo devolve o mesmo. */
  claim(slot: string, owner: string, paint?: string): Link {
    const taken = this.places.get(slot);
    if (taken) return taken.owner === owner ? taken.link : { kept: false, slide: this.slide };
    const used = new Set([...this.places.values()].map((p) => p.link.id));
    const from = this.accepts?.(slot).map((s) => this.prev?.places.get(s)).find((p) => p?.link.id && !used.has(p.link.id));
    const link: Link = { id: from?.link.id ?? `slideai-shape-${++serial}`, kept: !!from, paint: from?.paint, slide: this.slide };
    this.places.set(slot, { owner, link, paint });
    return link;
  }
}

const ThreadContext = createContext<Thread | null>(null);
export const ThreadProvider = ThreadContext.Provider;

/** Segundos que o conteúdo espera para aparecer: as formas chegam ao lugar, depois vem o texto. */
export const useArrival = () => useContext(ThreadContext)?.arrival ?? 0;

/** A ligação desta forma com o slide anterior, ou null fora do modo dinâmico. */
export function useLink(slot: string | undefined, active: boolean, paint?: unknown): Link | null {
  const thread = useContext(ThreadContext);
  const owner = useId();
  return thread && active && slot ? thread.claim(slot, owner, typeof paint === "string" ? paint : undefined) : null;
}

/** Esta forma já mostrava uma foto no slide anterior? Registra que agora mostra. */
export function useCarriesPhoto(link: Link | null): boolean {
  const thread = useContext(ThreadContext);
  return !!link?.id && !!thread?.carriesPhoto(link.id);
}
