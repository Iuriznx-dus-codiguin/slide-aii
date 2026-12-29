// Modelo de design da apresentação: a escolha feita no formulário e a marca
// que ela deixa em cada slide.
//
//   • "original": o visual do SlideAI, com as correções de 12/2026;
//   • "studio":   cada tipo de apresentação tem identidade visual própria.
//
// A marca vive em `slides.content.design`, e não numa coluna nova, porque
// editor, visualizador, exportações e link compartilhado já leem o conteúdo.
// Slide SEM marca é de apresentação antiga e continua sendo desenhado
// exatamente como antes. Módulo puro (Deno e Vite).

import { deckLang, type DeckLang } from "./deckLabels.ts";
import { normalizePresentationType } from "./presentationType.ts";

export const DESIGN_VERSION = 1;
export const DESIGN_MODELS = ["original", "studio"] as const;
export type DesignModel = (typeof DESIGN_MODELS)[number];
export const DEFAULT_DESIGN_MODEL: DesignModel = "original";

/** Uma identidade por tipo de apresentação, na ordem do formulário. */
export const IDENTITY_IDS = ["academico", "escolar", "corporativo", "marketing", "criativo", "cientifico", "pitch"] as const;
export type IdentityId = (typeof IDENTITY_IDS)[number];

export interface DesignMark {
  v: 1;
  model: DesignModel;
  identity: IdentityId;
  /** 0 a 9999: varia a composição entre apresentações. */
  seed: number;
  /** Idioma dos textos fixos ("Fonte", "Referências"); ausente = português. */
  lang?: Exclude<DeckLang, "pt">;
}

const IDENTITY_BY_TYPE: Record<string, IdentityId> = {
  acadêmico: "academico",
  academico: "academico",
  escolar: "escolar",
  corporativo: "corporativo",
  marketing: "marketing",
  criativo: "criativo",
  científico: "cientifico",
  cientifico: "cientifico",
  "pitch de negócios": "pitch",
  "pitch de negocios": "pitch",
};
const NEUTRAL_IDENTITY: IdentityId = "corporativo";

const isOneOf = <T extends string>(list: readonly T[], v: unknown): v is T => typeof v === "string" && (list as readonly string[]).includes(v);

export const isDesignModel = (v: unknown): v is DesignModel => isOneOf(DESIGN_MODELS, v);

/** Escolha do formulário; valor ausente ou desconhecido = modelo padrão. */
export const normalizeDesignModel = (v: unknown): DesignModel => (isDesignModel(v) ? v : DEFAULT_DESIGN_MODEL);

export const identityForType = (type?: string | null): IdentityId => IDENTITY_BY_TYPE[normalizePresentationType(type)] ?? NEUTRAL_IDENTITY;

const seedOf = (text: string): number => {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0) % 10000;
};

/**
 * Marca de uma apresentação nova. `salt` (o id da geração) faz duas
 * apresentações com o mesmo título saírem com composições diferentes.
 */
export function designMark(model: DesignModel, type: string | null | undefined, title: string, opts: { salt?: string; language?: string } = {}): DesignMark {
  const lang = deckLang(opts.language);
  return {
    v: DESIGN_VERSION,
    model,
    identity: identityForType(type),
    seed: seedOf(`${title.trim().toLowerCase()}${opts.salt ?? ""}`),
    ...(lang === "pt" ? {} : { lang }),
  };
}

/** Marca do slide, ou null em apresentação antiga. Campos desconhecidos caem no neutro. */
export function readDesign(content: unknown): DesignMark | null {
  const raw = (content as { design?: unknown } | null | undefined)?.design;
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  if (!isDesignModel(d.model)) return null;
  const seed = Number(d.seed);
  return {
    v: DESIGN_VERSION,
    model: d.model,
    identity: isOneOf(IDENTITY_IDS, d.identity) ? d.identity : NEUTRAL_IDENTITY,
    seed: Number.isFinite(seed) ? Math.abs(Math.trunc(seed)) % 10000 : 0,
    ...(d.lang === "en" || d.lang === "es" ? { lang: d.lang } : {}),
  };
}

/** Marca do deck: a do primeiro slide que tiver uma. */
export function deckDesign(slides: { content?: unknown }[]): DesignMark | null {
  for (const s of slides) {
    const mark = readDesign(s?.content);
    if (mark) return mark;
  }
  return null;
}
