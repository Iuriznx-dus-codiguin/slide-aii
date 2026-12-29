import type { VisualItem } from "../../supabase/functions/_shared/visualBlock.ts";

/** Tópico → item de diagrama: "Rótulo: detalhe" se divide; tópico curto vira só rótulo. */
export function itemFromBullet(b: string): VisualItem {
  const [head, ...rest] = b.split(/:\s+|\s+[—–-]\s+/);
  if (rest.length) return { label: head.trim().slice(0, 60), detail: rest.join(" — ").trim().slice(0, 160) };
  const words = b.trim().split(/\s+/);
  return words.length <= 5 ? { label: b.trim() } : { label: words.slice(0, 4).join(" "), detail: b.trim() };
}
