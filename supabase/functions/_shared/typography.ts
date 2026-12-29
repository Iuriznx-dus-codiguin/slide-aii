// Pares tipográficos e escolha automática de fonte — fonte única para o
// schema de conteúdo (Deno), a persistência no servidor (Deno) e o front
// (src/lib/slugify.ts, que guarda só as famílias CSS de cada id).
//
// Antes, os 15 ids estavam escritos no enum de create_presentation e, de novo,
// como chaves de FONTS no front; e a escolha automática (autoFontForContext)
// só existia no cliente — que era quem gravava a apresentação. Com a
// persistência indo para o servidor, a mesma regra precisa rodar lá.

import { identityForType, type DesignModel } from "./designModel.ts";
import { domainFromContext, type Domain } from "./sceneCatalog.ts";
import { TYPE_IDENTITIES } from "./typeIdentity.ts";

export const FONT_PAIRING_IDS = [
  "modern-sans", "classic-serif", "bold-display", "minimal-clean", "editorial",
  "kinetic-brutal", "neo-futurist", "syne-editorial", "instrument-luxe",
  "mono-technical", "dm-editorial", "unbounded-pop", "space-editorial",
  "fraunces-warm", "archivo-poster",
  // 12/2026: assinaturas do modelo Estúdio.
  "school-round", "scholar-serif", "lab-plex", "corporate-jakarta",
] as const;
export type FontPairingId = (typeof FONT_PAIRING_IDS)[number];

export const isFontPairing = (v: unknown): v is FontPairingId =>
  typeof v === "string" && (FONT_PAIRING_IDS as readonly string[]).includes(v);

/** Pares que combinam com o assunto, do mais ao menos indicado. */
const PAIRS_BY_DOMAIN: Partial<Record<Domain, readonly FontPairingId[]>> = {
  history: ["fraunces-warm", "classic-serif", "dm-editorial", "editorial"],
  geography: ["fraunces-warm", "bold-display", "modern-sans"],
  science: ["mono-technical", "minimal-clean", "space-editorial"],
  medical: ["modern-sans", "minimal-clean", "dm-editorial"],
  tech: ["space-editorial", "neo-futurist", "mono-technical", "minimal-clean"],
  engineering: ["space-editorial", "mono-technical", "bold-display"],
  finance: ["minimal-clean", "classic-serif", "modern-sans"],
  marketing: ["unbounded-pop", "archivo-poster", "kinetic-brutal"],
  product: ["space-editorial", "neo-futurist", "unbounded-pop"],
  architecture: ["instrument-luxe", "syne-editorial", "minimal-clean"],
  business: ["modern-sans", "bold-display", "space-editorial"],
};

// Assuntos que o catálogo de domínios não separa. Palavras inteiras, sem
// acento: a regra anterior procurava "ia" no fim de qualquer palavra e dava a
// fonte de startup a biologia, geografia e economia.
const PAIRS_BY_TOPIC: [RegExp, readonly FontPairingId[]][] = [
  [/\b(cultura\w*|literatura|literari\w*|artes?|artistic\w*|filosofi\w*|poesia|musica\w*)\b/, ["fraunces-warm", "instrument-luxe", "classic-serif"]],
  [/\b(esportes?|esportiv\w*|futebol|treinos?|atletas?|atletismo|corrida|academia)\b/, ["archivo-poster", "kinetic-brutal", "bold-display"]],
  [/\b(luxo|moda|design|decoracao|interiores)\b/, ["instrument-luxe", "syne-editorial", "minimal-clean"]],
];

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export interface FontContext {
  type?: string | null;
  title?: string | null;
  description?: string | null;
  model?: DesignModel;
}

/**
 * Pares possíveis para esta apresentação, em ordem de preferência: o
 * repertório do tipo, com os que combinam com o assunto na frente. É a lista
 * que a IA recebe para escolher.
 */
export function fontCandidates(ctx: FontContext): FontPairingId[] {
  const model = ctx.model ?? "original";
  const pool = TYPE_IDENTITIES[identityForType(ctx.type)].fonts[model];
  const text = plain(`${ctx.title ?? ""} ${ctx.description ?? ""}`);
  const topic = PAIRS_BY_TOPIC.find(([re]) => re.test(text))?.[1];
  // Sem o tipo: aqui só interessa o assunto que o texto revela.
  const subject = topic ?? PAIRS_BY_DOMAIN[domainFromContext({ title: ctx.title, description: ctx.description })] ?? [];
  // No Estúdio a primeira fonte é a assinatura do tipo e continua na frente.
  const signature = model === "studio" ? [pool[0]] : [];
  return [...new Set([...signature, ...subject.filter((id) => pool.includes(id)), ...pool])];
}

/** Escolha sem IA (fallback e prévia do formulário): a primeira da lista. */
export function autoFontForContext(type: string, _theme: string, title: string, model: DesignModel = "original"): FontPairingId {
  return fontCandidates({ type, title, model })[0];
}

/** Valida o par sugerido pela IA, com fallback contextual. */
export function resolveFontPairingId(aiPairing: unknown, fallback: string): FontPairingId {
  if (isFontPairing(aiPairing)) return aiPairing;
  return isFontPairing(fallback) ? fallback : "modern-sans";
}
