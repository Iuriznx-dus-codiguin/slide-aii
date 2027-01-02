// Nomes, em português, dos modelos de página que o editor oferece aos slides
// com marca de modelo de design (_shared/layoutPicker.ts → pageOptions).
import type { Arrangement, Place, SceneName } from "../../supabase/functions/_shared/arrangement.ts";
import type { DeckDiagram } from "../../supabase/functions/_shared/arrangement.ts";
import type { ChartType } from "../../supabase/functions/_shared/chartSpec.ts";

const SCENES: Record<SceneName, string> = {
  cover: "Capa", section: "Abertura de parte", statement: "Frase de destaque", quote: "Citação", stat: "Número em destaque",
  closing: "Encerramento", "full-image": "Foto inteira", gallery: "Galeria",
};
const COVERS: Record<string, string> = {
  "split-hero": "Capa dividida", "typographic-bold": "Capa com título gigante", "full-bleed-image": "Capa com foto inteira",
  "minimal-centered": "Capa centralizada", "asymmetric-grid": "Capa em blocos", "gradient-mesh": "Capa com degradê",
};
const BLOCKS: Record<string, string> = {
  text: "Texto", cards: "Cartões", chart: "Gráfico", metrics: "Indicadores", "metrics-lead": "Indicador principal", video: "Vídeo",
};
const PLACES: Record<Place, string> = {
  under: "título em cima", beside: "título ao lado", center: "centralizado", "photo-left": "foto à esquerda", "photo-right": "foto à direita",
};

const nameOf = ({ scene, block, place, key }: Arrangement): string => {
  if (scene === "cover") return COVERS[key.slice("cover/".length)] ?? SCENES.cover;
  if (scene) return SCENES[scene];
  const where = key.endsWith("/bleed") ? PLACES[place as Place].replace("foto", "foto grande") : PLACES[place as Place];
  return `${BLOCKS[block] ?? "Diagrama"}, ${where}`;
};

/** Um nome por modelo; os que ficariam iguais ganham número. */
export function pageLabels(list: Arrangement[]): string[] {
  const names = list.map(nameOf);
  const seen = new Map<string, number>();
  return names.map((name) => {
    if (names.filter((n) => n === name).length === 1) return name;
    seen.set(name, (seen.get(name) ?? 0) + 1);
    return `${name} ${seen.get(name)}`;
  });
}

export const DIAGRAM_LABELS: Record<DeckDiagram, string> = {
  TIMELINE: "Linha do tempo", PROCESS_FLOW: "Fluxo", STEP_BY_STEP: "Passo a passo", CYCLE: "Ciclo", SIDE_BY_SIDE: "Lado a lado",
  BEFORE_AFTER: "Antes e depois", FUNNEL: "Funil", PYRAMID: "Pirâmide", CONCEPTUAL_MODEL: "Mapa de ideias", SEQUENCE: "Sequência",
  PIPELINE: "Esteira", WORKFLOW: "Tarefas por área", LOOP: "Causa e efeito", EVOLUTION: "Evolução", PROGRESSION: "Escada",
  FEATURE_COMPARISON: "Tabela de comparação", SCALE_COMPARISON: "Comparação de tamanhos", LAYERED_VIEW: "Camadas",
};

export const CHART_LABELS: Record<ChartType, string> = {
  bar: "Colunas", "horizontal-bar": "Barras", line: "Linha", area: "Área", pie: "Pizza", donut: "Rosca",
};
