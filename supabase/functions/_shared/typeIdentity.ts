// Identidade de cada tipo de apresentação: uma tabela só, lida pela direção
// criativa, pelo roteiro, pelo conteúdo, pela composição e pelo desenho.
//
// Antes o tipo aparecia no prompt apenas como "público" e não mudava nada na
// composição: os sete tipos saíam com o mesmo roteiro, os mesmos diagramas e o
// mesmo visual. Os dois modelos de design usam esta tabela; paletas e a primeira
// fonte da lista `studio` são a assinatura do modelo Estúdio.
// Módulo puro (Deno e Vite).

import type { DeckDiagram } from "./arrangement.ts";
import type { DeckLang } from "./deckLabels.ts";
import type { DesignModel, IdentityId } from "./designModel.ts";
import type { Domain, NarrativeActName } from "./sceneCatalog.ts";
import type { COVER_VARIANTS } from "./sceneResolver.ts";
import type { ThemeColors } from "./themes.ts";
import type { FontPairingId } from "./typography.ts";

type CoverVariant = (typeof COVER_VARIANTS)[number];

export interface OutlineSection {
  act: NarrativeActName;
  /** O que o slide faz, em poucas palavras (vai para o roteiro). */
  job: string;
}

export interface IdentityPalette extends ThemeColors {
  /** Assuntos em que esta paleta tem preferência. */
  domains?: readonly Domain[];
}

export interface TypeIdentity {
  /** Seções na ordem em que este tipo costuma contar a história. */
  outline: readonly OutlineSection[];
  /** O que o texto deste tipo precisa ter (regra do prompt de conteúdo). */
  guidance: string;
  /** Tom da paleta que a IA cria no modelo Original. */
  palette: string;
  /** Rótulo do recado lateral (campo `aside`), por idioma. */
  aside: Record<DeckLang, string>;
  /** Diagramas do tipo, do mais ao menos indicado. */
  diagrams: readonly DeckDiagram[];
  /** Protagonistas esperados em 10 slides. */
  mix: { photos: number; visuals: number; charts: number; metrics: number };
  fonts: Record<DesignModel, readonly FontPairingId[]>;
  /** Intensidade do movimento: 1 discreto, 2 médio, 3 forte. */
  motion: 1 | 2 | 3;
  /** Capas do modelo Original que combinam com o tipo. */
  covers: readonly CoverVariant[];
  /** Decorações do modelo Original que combinam com o tipo e o teto por slide. */
  accents: { pool: readonly string[]; max: 1 | 2 | 3 };
  /** O último slide lista as fontes citadas. */
  references: boolean;
  /** Paletas do modelo Estúdio. */
  palettes: readonly IdentityPalette[];
}

export const TYPE_IDENTITIES: Record<IdentityId, TypeIdentity> = {
  escolar: {
    outline: [
      { act: "hook", job: "Pergunta curiosa do dia a dia que o assunto responde" },
      { act: "journey", job: "O que é: o conceito em palavras simples" },
      { act: "journey", job: "Exemplo do dia a dia que a turma reconhece" },
      { act: "journey", job: "Como acontece, passo a passo" },
      { act: "tension", job: "Não confunda: comparação com algo parecido" },
      { act: "proof", job: "Curiosidade ou dado que comprova a ideia" },
      { act: "journey", job: "Palavras novas: glossário com três termos" },
      { act: "proof", job: "Revisão: perguntas para a turma responder" },
      { act: "climax", job: "Fecho com a ideia principal em uma frase" },
    ],
    guidance: "didática, com frases curtas e um exemplo do dia a dia por conceito. Inclua um slide \"Palavras novas\" com 3 cards (label = termo; detail = explicação com uma comparação do cotidiano) e um slide \"Revisão\" com 3-4 perguntas em bullets (as respostas vão em speaker_notes). aside = confusão comum que vale desfazer.",
    palette: "alegre: fundo claro e dois destaques vivos e amigáveis",
    aside: { pt: "Não confunda", en: "Don't mix up", es: "No confundir" },
    diagrams: ["STEP_BY_STEP", "CYCLE", "SIDE_BY_SIDE", "LAYERED_VIEW", "SCALE_COMPARISON", "SEQUENCE", "TIMELINE"],
    mix: { photos: 4, visuals: 3, charts: 1, metrics: 0 },
    fonts: {
      original: ["bold-display", "fraunces-warm", "dm-editorial", "unbounded-pop"],
      studio: ["school-round", "bold-display", "unbounded-pop"],
    },
    motion: 2,
    covers: ["gradient-mesh", "split-hero", "full-bleed-image", "minimal-centered"],
    accents: { pool: ["floating-shapes", "animated-blob", "dot-grid", "orbital-rings"], max: 2 },
    references: false,
    palettes: [
      { name: "Quintal", bg: "#FFFDF2", text: "#14402B", accent: "#2F8F4E", accent2: "#FFC93C", surface: "#D9F2D3", domains: ["science", "geography", "general"] },
      { name: "Fundo do mar", bg: "#F3FBFF", text: "#12344D", accent: "#0E76AB", accent2: "#FF8A5B", surface: "#CDEBFA", domains: ["engineering", "medical", "tech"] },
      { name: "Recreio", bg: "#FFF8F0", text: "#4A2140", accent: "#C2386C", accent2: "#FFC24B", surface: "#FFDDE8", domains: ["education", "marketing", "business"] },
      { name: "Planetário", bg: "#F8F6FF", text: "#2B2358", accent: "#6647D6", accent2: "#FFB703", surface: "#E4DEFF", domains: ["history", "architecture", "product"] },
    ],
  },
  academico: {
    outline: [
      { act: "hook", job: "Contexto do tema e por que estudá-lo" },
      { act: "tension", job: "Problema e pergunta de pesquisa" },
      { act: "journey", job: "Objetivo do trabalho" },
      { act: "journey", job: "Método, em etapas" },
      { act: "proof", job: "Resultado principal, com medida" },
      { act: "proof", job: "Discussão: o que o resultado significa" },
      { act: "tension", job: "Limites do estudo" },
      { act: "climax", job: "Conclusão que responde à pergunta" },
    ],
    guidance: "sóbria e impessoal: pergunta de pesquisa, método em etapas, resultados com medida, um slide de limites e conclusão que responde à pergunta. aside = limite ou ressalva do dado mostrado.",
    palette: "sóbria: fundo claro e um destaque escuro e fechado",
    aside: { pt: "Limites", en: "Limits", es: "Límites" },
    diagrams: ["PROCESS_FLOW", "CONCEPTUAL_MODEL", "SIDE_BY_SIDE", "TIMELINE", "FEATURE_COMPARISON", "PYRAMID", "EVOLUTION"],
    mix: { photos: 2, visuals: 3, charts: 2, metrics: 0 },
    fonts: {
      original: ["dm-editorial", "classic-serif", "fraunces-warm", "editorial"],
      studio: ["scholar-serif", "dm-editorial", "classic-serif"],
    },
    motion: 1,
    covers: ["minimal-centered", "asymmetric-grid", "split-hero", "typographic-bold"],
    accents: { pool: ["dot-grid", "diagonal-lines", "layered-panels"], max: 1 },
    references: true,
    palettes: [
      { name: "Vinho", bg: "#FCFCFA", text: "#1B1F24", accent: "#7A1F2B", accent2: "#8A6D3B", surface: "#F1EEE7", domains: ["education", "history", "general"] },
      { name: "Tinta azul", bg: "#FBFCFD", text: "#17212B", accent: "#1F4E79", accent2: "#9A5B2E", surface: "#E9EFF5", domains: ["finance", "tech", "engineering", "business"] },
      { name: "Verde biblioteca", bg: "#FBFCF9", text: "#1C2420", accent: "#2E5E46", accent2: "#8C5A2B", surface: "#E8F0E9", domains: ["science", "medical", "geography"] },
    ],
  },
  cientifico: {
    outline: [
      { act: "hook", job: "Fenômeno observado e a pergunta" },
      { act: "tension", job: "Hipótese testável" },
      { act: "journey", job: "Materiais e protocolo, em passos" },
      { act: "proof", job: "Medidas, com unidade e fonte" },
      { act: "proof", job: "Comparação entre grupos ou condições" },
      { act: "journey", job: "O que explica a diferença" },
      { act: "tension", job: "Limites e fontes de erro" },
      { act: "climax", job: "Conclusão: a hipótese se sustenta?" },
    ],
    guidance: "precisa: todo número com unidade e fonte; informe amostra e condições, separe medida de interpretação e inclua um slide de limites. aside = observação sobre como a medida foi feita.",
    palette: "precisa: fundo muito claro ou muito escuro, destaque frio e um contraponto quente",
    aside: { pt: "Observação", en: "Note", es: "Observación" },
    diagrams: ["STEP_BY_STEP", "SEQUENCE", "BEFORE_AFTER", "SCALE_COMPARISON", "LAYERED_VIEW", "PYRAMID", "LOOP"],
    mix: { photos: 3, visuals: 3, charts: 3, metrics: 1 },
    fonts: {
      original: ["mono-technical", "space-editorial", "minimal-clean", "modern-sans"],
      studio: ["lab-plex", "mono-technical", "space-editorial"],
    },
    motion: 1,
    covers: ["asymmetric-grid", "split-hero", "full-bleed-image", "typographic-bold"],
    accents: { pool: ["dot-grid", "pulse-grid", "diagonal-lines"], max: 1 },
    references: true,
    palettes: [
      { name: "Milimetrado", bg: "#F5F9FC", text: "#0D2233", accent: "#0B63A5", accent2: "#C2410C", surface: "#DFEBF4", domains: ["engineering", "tech", "general", "education"] },
      { name: "Herbário", bg: "#F6FAF5", text: "#12281C", accent: "#2A7340", accent2: "#B4541A", surface: "#DDEDDF", domains: ["science", "geography", "medical"] },
      { name: "Observatório", bg: "#0C1622", text: "#EAF2F8", accent: "#5AB0F2", accent2: "#FFB454", surface: "#182B40", domains: ["history", "finance", "product"] },
    ],
  },
  corporativo: {
    outline: [
      { act: "hook", job: "Resumo executivo: a conclusão primeiro" },
      { act: "proof", job: "Indicadores do período" },
      { act: "proof", job: "Análise: o que explica os números" },
      { act: "journey", job: "Prioridades e o que muda" },
      { act: "journey", job: "Roadmap com datas" },
      { act: "tension", job: "Riscos e resposta prevista" },
      { act: "climax", job: "Decisão pedida e próximos passos" },
    ],
    guidance: "direta: a headline já diz a conclusão. Indicadores do período reunidos em metrics, roadmap com datas, riscos com a resposta prevista e, no fim, a decisão pedida. aside = ponto de atenção.",
    palette: "institucional: fundo claro, destaque profundo e o segundo só para chamar atenção",
    aside: { pt: "Atenção", en: "Watch out", es: "Atención" },
    diagrams: ["TIMELINE", "PIPELINE", "SIDE_BY_SIDE", "WORKFLOW", "FEATURE_COMPARISON", "FUNNEL", "PROCESS_FLOW"],
    mix: { photos: 3, visuals: 3, charts: 2, metrics: 1 },
    fonts: {
      original: ["modern-sans", "minimal-clean", "space-editorial", "bold-display"],
      studio: ["corporate-jakarta", "modern-sans", "minimal-clean"],
    },
    motion: 1,
    covers: ["split-hero", "asymmetric-grid", "typographic-bold", "minimal-centered"],
    accents: { pool: ["diagonal-lines", "layered-panels", "dot-grid", "gradient-drift"], max: 1 },
    references: false,
    palettes: [
      { name: "Marinho e âmbar", bg: "#FFFFFF", text: "#101828", accent: "#12356B", accent2: "#F2A900", surface: "#E6EDF7", domains: ["business", "finance", "general", "education"] },
      { name: "Petróleo e coral", bg: "#FFFFFF", text: "#10201F", accent: "#0F4C4A", accent2: "#F0714F", surface: "#E0EDEB", domains: ["medical", "geography", "science", "marketing"] },
      { name: "Grafite e lima", bg: "#FFFFFF", text: "#14161A", accent: "#2A2F3A", accent2: "#9CCB3B", surface: "#ECEEF1", domains: ["tech", "engineering", "product", "architecture"] },
    ],
  },
  marketing: {
    outline: [
      { act: "hook", job: "Gancho: a frase que prende" },
      { act: "tension", job: "O desejo ou a dor do público" },
      { act: "journey", job: "A promessa, em uma linha" },
      { act: "proof", job: "Prova concreta de que funciona" },
      { act: "tension", job: "Antes e depois para quem experimenta" },
      { act: "journey", job: "A oferta e o que está incluído" },
      { act: "journey", job: "Calendário ou canais da campanha" },
      { act: "climax", job: "Chamada para ação" },
    ],
    guidance: "ousada e curta: headline de até 4 palavras, benefício antes da característica, uma prova concreta e uma chamada para ação no último slide. aside = o detalhe que convence.",
    palette: "vibrante: contraste máximo e dois destaques saturados",
    aside: { pt: "Destaque", en: "Highlight", es: "Destacado" },
    diagrams: ["FUNNEL", "BEFORE_AFTER", "LOOP", "TIMELINE", "PROGRESSION", "SIDE_BY_SIDE", "PIPELINE"],
    mix: { photos: 4, visuals: 2, charts: 1, metrics: 1 },
    fonts: {
      original: ["unbounded-pop", "archivo-poster", "syne-editorial", "kinetic-brutal"],
      studio: ["archivo-poster", "unbounded-pop", "kinetic-brutal"],
    },
    motion: 3,
    covers: ["typographic-bold", "full-bleed-image", "gradient-mesh"],
    accents: { pool: ["animated-blob", "gradient-drift", "floating-shapes", "layered-panels", "diagonal-lines"], max: 2 },
    references: false,
    palettes: [
      { name: "Verão", bg: "#FFD02F", text: "#2A0A18", accent: "#C4154D", accent2: "#0B6E6A", surface: "#FF9A1F", domains: ["marketing", "general", "geography", "education"] },
      { name: "Vitrine", bg: "#4B1FD1", text: "#FFFFFF", accent: "#FFE14D", accent2: "#FF6F9C", surface: "#2E0F96", domains: ["tech", "product", "finance", "science"] },
      { name: "Cítrico", bg: "#FF6B45", text: "#25070A", accent: "#1B1464", accent2: "#FFE45C", surface: "#FFA07A", domains: ["business", "architecture", "history", "medical", "engineering"] },
    ],
  },
  criativo: {
    outline: [
      { act: "hook", job: "Imagem ou frase de impacto" },
      { act: "tension", job: "O ponto de vista de quem conta" },
      { act: "journey", job: "Abertura da primeira parte" },
      { act: "journey", job: "Cena ou detalhe que marca" },
      { act: "journey", job: "Três recortes do tema, lado a lado" },
      { act: "proof", job: "Como foi feito" },
      { act: "climax", job: "Fecho autoral, em uma frase" },
    ],
    guidance: "autoral: imagem antes de texto, frases curtas, partes abertas com slide_type \"section_divider\" e um fecho com frase própria. aside = bastidor ou nota pessoal.",
    palette: "autoral: combinação inesperada, com um destaque que surpreende",
    aside: { pt: "Nota", en: "Note", es: "Nota" },
    diagrams: ["SIDE_BY_SIDE", "STEP_BY_STEP", "EVOLUTION", "LOOP", "CONCEPTUAL_MODEL", "SEQUENCE", "BEFORE_AFTER"],
    mix: { photos: 4, visuals: 2, charts: 1, metrics: 0 },
    fonts: {
      original: ["instrument-luxe", "syne-editorial", "kinetic-brutal", "fraunces-warm"],
      studio: ["instrument-luxe", "syne-editorial", "fraunces-warm"],
    },
    motion: 3,
    covers: ["full-bleed-image", "asymmetric-grid", "typographic-bold", "gradient-mesh"],
    accents: { pool: ["floating-shapes", "gradient-drift", "animated-blob", "orbital-rings", "particle-field"], max: 2 },
    references: false,
    palettes: [
      { name: "Ateliê", bg: "#F6F5F0", text: "#151515", accent: "#2B3CFF", accent2: "#FF6B4A", surface: "#FFD94A", domains: ["architecture", "general", "product", "tech"] },
      { name: "Serigrafia", bg: "#FBF3EC", text: "#1A1512", accent: "#C93A20", accent2: "#1E6F6A", surface: "#F3C9D3", domains: ["history", "marketing", "education", "business"] },
      { name: "Feira", bg: "#F3F1FA", text: "#17131F", accent: "#6A2BD9", accent2: "#F08A24", surface: "#BFE3D0", domains: ["science", "geography", "medical", "engineering", "finance"] },
    ],
  },
  pitch: {
    outline: [
      { act: "hook", job: "Uma frase que diz o que a empresa faz" },
      { act: "tension", job: "O problema, com quem sofre com ele" },
      { act: "journey", job: "A solução e como funciona" },
      { act: "proof", job: "Mercado: para quem e de que tamanho" },
      { act: "proof", job: "Tração: o que já aconteceu" },
      { act: "journey", job: "Diferencial diante das alternativas" },
      { act: "journey", job: "Time e por que ele" },
      { act: "climax", job: "O pedido: quanto e para quê" },
    ],
    guidance: "narrativa de investimento: problema, solução, mercado, tração, time e pedido (quanto e para quê). Números da empresa, só os que o usuário informou; faltando, descreva sem número e avise em speaker_notes. aside = por que isso importa para quem investe.",
    palette: "moderna: fundo escuro e um destaque luminoso",
    aside: { pt: "Por quê", en: "Why", es: "Por qué" },
    diagrams: ["BEFORE_AFTER", "PIPELINE", "FEATURE_COMPARISON", "PYRAMID", "TIMELINE", "PROGRESSION", "FUNNEL"],
    mix: { photos: 3, visuals: 3, charts: 1, metrics: 1 },
    fonts: {
      original: ["neo-futurist", "space-editorial", "bold-display", "unbounded-pop"],
      studio: ["neo-futurist", "space-editorial", "archivo-poster"],
    },
    motion: 2,
    covers: ["full-bleed-image", "typographic-bold", "gradient-mesh", "split-hero"],
    accents: { pool: ["orbital-rings", "gradient-drift", "pulse-grid", "layered-panels"], max: 1 },
    references: false,
    palettes: [
      { name: "Rota", bg: "#0E2A23", text: "#F3FFF8", accent: "#3DDC97", accent2: "#FFB627", surface: "#2C5A4C", domains: ["geography", "science", "medical", "general", "business"] },
      { name: "Órbita", bg: "#101433", text: "#F4F5FF", accent: "#8593FF", accent2: "#FF9468", surface: "#2A3166", domains: ["tech", "product", "engineering", "education"] },
      { name: "Letreiro", bg: "#17181C", text: "#F7F7F5", accent: "#F2EE6B", accent2: "#5EC8F2", surface: "#363A44", domains: ["finance", "marketing", "architecture", "history"] },
    ],
  },
};

export const identityOf = (id: IdentityId): TypeIdentity => TYPE_IDENTITIES[id];

/** Paleta do Estúdio para o assunto; sem preferência declarada, a semente decide. */
export function studioPalette(id: IdentityId, domain: Domain | undefined, seed: number): ThemeColors {
  const { palettes } = TYPE_IDENTITIES[id];
  const chosen = palettes.find((p) => domain && p.domains?.includes(domain)) ?? palettes[seed % palettes.length];
  const { domains: _domains, ...theme } = chosen;
  return theme;
}

const DIAGRAMS_BY_DOMAIN: Partial<Record<Domain, readonly DeckDiagram[]>> = {
  history: ["TIMELINE", "EVOLUTION"],
  geography: ["LAYERED_VIEW", "SCALE_COMPARISON"],
  science: ["CYCLE", "LAYERED_VIEW"],
  medical: ["PROCESS_FLOW", "LAYERED_VIEW"],
  tech: ["LAYERED_VIEW", "WORKFLOW"],
  engineering: ["WORKFLOW", "LAYERED_VIEW"],
  finance: ["SCALE_COMPARISON", "PYRAMID"],
  marketing: ["FUNNEL", "LOOP"],
  product: ["PIPELINE", "FEATURE_COMPARISON"],
  architecture: ["EVOLUTION", "LAYERED_VIEW"],
  education: ["PYRAMID", "CYCLE"],
  business: ["TIMELINE", "FUNNEL"],
};

const ALWAYS: readonly DeckDiagram[] = ["TIMELINE", "PROCESS_FLOW", "SIDE_BY_SIDE"];

/**
 * Diagramas oferecidos à IA nesta apresentação: os do tipo mais os que o
 * assunto pede. Cada tipo enxerga uma parte do catálogo, o que varia os decks
 * sem aumentar o prompt.
 */
export function diagramsFor(id: IdentityId, domain?: Domain): DeckDiagram[] {
  return [...new Set([...TYPE_IDENTITIES[id].diagrams, ...((domain && DIAGRAMS_BY_DOMAIN[domain]) ?? []), ...ALWAYS])];
}

/** Seções do tipo distribuídas em `count` slides, na ordem; a última sempre fecha. */
export function outlineFor(id: IdentityId, count: number): OutlineSection[] {
  const { outline } = TYPE_IDENTITIES[id];
  const end = outline.length - 1;
  return Array.from({ length: Math.max(0, count) }, (_, i) => outline[count === 1 ? end : Math.round((i * end) / (count - 1))]);
}
