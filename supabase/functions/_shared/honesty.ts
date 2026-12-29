// Honestidade do conteúdo: o que a IA escreve sem fonte não pode sair do slide
// com cara de fato. Sem chamada de IA: só compara o que voltou com o que o
// usuário escreveu e com as fontes declaradas. Módulo puro (Deno e Vite).

import { titleKey } from "./deckTitle.ts";

/** "Autor desconhecido" e parecidos não identificam ninguém. */
const NOBODY = /^(?:(?:o|a|um|uma|the|an|un|una) )?(?:autor|autora|autoria|author|anonim[oa]|anonymous|unknown|desconhecid[oa]|desconocid[oa]|fonte|source|fuente|nao informad[oa]|n a)\b/;

/** A citação tem autor identificado? */
export function isNamedAuthor(author: string | undefined | null): boolean {
  const key = titleKey(author ?? "");
  return key.length > 1 && !NOBODY.test(key);
}

/** Fonte que a própria IA declara como inventada ("dados fictícios"). */
export const isMadeUpSource = (source: string | undefined | null): boolean =>
  !/^https?:/i.test(source ?? "") &&
  /\b(?:ilustrativ|illustrativ|fictici|fictiti|ficcion|exemplo|example|ejemplo|hipotetic|hypothetical|simulad|simulated|inventad)/.test(titleKey(source ?? ""));

/** Leituras possíveis de um número escrito: "1.250" pode ser 1250 ou 1,25. */
function readings(raw: string): number[] {
  const plain = Number(raw.replace(/[.,]/g, ""));
  const last = Math.max(raw.lastIndexOf("."), raw.lastIndexOf(","));
  if (last < 0) return [plain];
  const decimal = Number(`${raw.slice(0, last).replace(/[.,]/g, "")}.${raw.slice(last + 1)}`);
  return raw.length - last - 1 === 3 ? [plain, decimal] : [decimal];
}

/** Todos os números que aparecem em um texto. */
export function numbersIn(text: string): number[] {
  return (text.match(/\d+(?:[.,]\d+)*/g) ?? []).flatMap(readings).filter(Number.isFinite);
}

/** Todos os números do valor foram escritos pelo usuário no pedido? */
export function comesFromUser(value: string | number | readonly number[], userText: string | undefined): boolean {
  if (!userText) return false;
  const known = new Set(numbersIn(userText));
  if (typeof value !== "string") return [value].flat().every((n) => known.has(Math.abs(n as number)));
  const found = (value.match(/\d+(?:[.,]\d+)*/g) ?? []).map(readings);
  return found.length > 0 && found.every((options) => options.some((n) => known.has(n)));
}

/** O número já vem com ano ou com a fonte no próprio texto. */
export const citesSource = (text: string | undefined): boolean =>
  !!text && /\b(?:1[89]|20)\d{2}\b|\b(?:segundo|conforme|de acordo com|fonte|according to|source|segun|fuente)\b/i.test(text);

/** O texto saiu do que o usuário escreveu? (a maioria das palavras longas está lá) */
export function typedByUser(text: string, userText: string | undefined): boolean {
  const known = new Set(titleKey(userText ?? "").split(" "));
  const long = titleKey(text).split(" ").filter((w) => w.length > 3);
  return long.length > 0 && long.filter((w) => known.has(w)).length / long.length >= 0.6;
}

/** Números do slide que não vieram do usuário e não dizem de onde são. */
export function unsourcedNumbers(values: readonly string[], from: { source?: string | null; text: string; userText?: string }): string[] {
  if ((from.source && !isMadeUpSource(from.source)) || citesSource(from.text)) return [];
  return values.filter((v) => /\d/.test(v) && !comesFromUser(v, from.userText));
}

/** Fontes que o usuário informou no pedido: endereços e trechos "Fontes: …". */
export function sourcesInRequest(text: string | undefined): string[] {
  if (!text) return [];
  const lists = [...text.matchAll(/(?:^|\n|\.\s)\s*(?:fontes?|refer[eê]ncias?|sources?|references?|fuentes?|referencias?)(?:\s+(?:usadas|consultadas|bibliogr[aá]ficas?))?\s*:\s*((?:.|\n(?!\s*\n))+)/gi)]
    .flatMap((m) => m[1].split(/;|\n/));
  const links = text.match(/https?:\/\/[^\s)>\]"']+/g) ?? [];
  return [...lists, ...links]
    .map((s) => s.replace(/^[\s•*\-–—\d.)]+(?=\p{L}|h)/u, "").replace(/[\s.,;]+$/, "").trim())
    .filter((s) => s.length > 3 && s.length <= 180);
}

/** Lista única de fontes, na ordem em que apareceram. */
export function uniqueSources(sources: readonly (string | undefined | null)[], max = 6): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of sources) {
    const clean = (s ?? "").replace(/^(?:fontes?|sources?|fuentes?)\s*:\s*/i, "").trim();
    const key = titleKey(clean);
    if (!key || seen.has(key) || isMadeUpSource(clean)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out.slice(0, max);
}
