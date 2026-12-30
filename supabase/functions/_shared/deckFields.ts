// Campos de `slides.content` que só os slides com marca de modelo usam
// (_shared/designModel.ts). Módulo puro (Deno e Vite).

import type { DesignMark } from "./designModel.ts";
import type { SceneIconName } from "./sceneIcons.ts";
import type { SlideAsset } from "./sceneMedia.ts";

export interface CardItem { label: string; detail?: string; icon?: SceneIconName }
export interface Metric { value: string; label: string }
export interface GalleryPhoto {
  image_query: string;
  image_url: string | null;
  caption?: string;
  asset?: SlideAsset;
}

/** Vídeo curto do slide. `poster` é o quadro de capa, guardado como foto do slide. */
export interface SlideVideo { url: string; poster: string }

export interface DeckFields {
  design?: DesignMark;
  /** Arranjo do modelo de página: cada layout tem dois. */
  layout_variant?: "a" | "b";
  /** Cartões (layout `cards`). */
  cards?: CardItem[];
  /** Indicadores do mesmo assunto (layout `metrics`). */
  metrics?: Metric[];
  /** Fotos da galeria (layout `gallery`). */
  gallery?: GalleryPhoto[];
  /** Vídeo que toca no lugar da foto ao apresentar (ver videoOf em arrangement.ts). */
  video?: SlideVideo | null;
  /** Recado lateral; o rótulo vem do tipo ("Não confunda", "Limites"…). */
  aside?: string;
  /** Fonte do número ou da informação. */
  source?: string;
  /** Fontes citadas na apresentação (só no último slide). */
  references?: string[];
  /** Ordem da parte, nos slides de abertura de seção (ver numberSlides). */
  section?: number;
  /** Ordem da figura, nos slides com gráfico, diagrama ou foto de apoio. */
  figure?: number;
}
