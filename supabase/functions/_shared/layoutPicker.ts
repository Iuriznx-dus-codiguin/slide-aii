// Escolha do modelo de página olhando os slides anteriores. Entre os arranjos
// que mostram bem o conteúdo, ganha o que menos lembra o que já passou; a
// semente da apresentação desempata, para dois decks do mesmo assunto não
// saírem iguais. Módulo puro (Deno e Vite).

import { arrangementOf, photosOf, videoOf, type Arrangement, type ArrangementContent, type LayoutVariant, type SlideShape } from "./arrangement.ts";
import { readDesign } from "./designModel.ts";
import { COVER_VARIANTS } from "./sceneResolver.ts";
import { DECK_LAYOUTS, type DeckLayout } from "./slideComposition.ts";
import { stableHash } from "./visualPlanner.ts";

/** Modelo de página e arranjo, do mais ao menos indicado para o conteúdo. */
export type LayoutOption = readonly [layout: DeckLayout, variant: LayoutVariant];

export interface PickedLayout { layout: DeckLayout; variant: LayoutVariant; arrangement: Arrangement }

export function createLayoutPicker(seed: number) {
  const past: Arrangement[] = [];
  const count = (test: (a: Arrangement) => boolean) => past.filter(test).length;

  const cost = (a: Arrangement, preference: number): number => {
    const last = past[past.length - 1];
    return preference * 0.6
      + (a.key === last?.key ? 100 : 0)
      + (a.key === past[past.length - 2]?.key ? 1.5 : 0)
      + (a.place === last?.place && a.place !== "full" ? 2 : 0)
      + (a.block === last?.block ? 2 : 0)
      + count((p) => p.key === a.key) * 2.2
      + stableHash(`${seed}|${past.length}|${a.key}`) * 1.3;
  };

  return {
    /** Registra um slide cujo modelo não passou pela escolha (a capa). */
    note(a: Arrangement) { past.push(a); },
    /** Guarda o arranjo do conteúdo final do slide escolhido: cortar texto pode mudá-lo. */
    settle(type: string, layout: string, content: ArrangementContent): Arrangement {
      return (past[past.length - 1] = arrangementOf({ type, layout, c: content }));
    },
    pick(type: string, content: ArrangementContent, options: readonly LayoutOption[]): PickedLayout {
      const seen = new Set<string>();
      let best: (PickedLayout & { cost: number }) | null = null;
      options.forEach(([layout, variant], i) => {
        const arrangement = arrangementOf({ type, layout, c: { ...content, layout_variant: variant } });
        // Dois modelos que desenham a mesma coisa contam como um só.
        if (seen.has(arrangement.key)) return;
        seen.add(arrangement.key);
        const c = cost(arrangement, i);
        if (!best || c < best.cost) best = { layout, variant, arrangement, cost: c };
      });
      const { layout, variant, arrangement } = best!;
      past.push(arrangement);
      return { layout, variant, arrangement };
    },
  };
}

export type LayoutPicker = ReturnType<typeof createLayoutPicker>;

/** Um modelo de página que o conteúdo do slide comporta. */
export interface PageOption {
  layout: string;
  /** O que gravar em `content` para usar este modelo. */
  patch: { layout_variant: LayoutVariant } | { cover_variant: string };
  arrangement: Arrangement;
}

/** Chave do desenho atual, comparável com a de `pageOptions`. */
export function pageKey(slide: SlideShape): string {
  const { scene, key } = arrangementOf(slide);
  return scene === "cover" && readDesign(slide.c)?.model === "studio" ? `cover/${slide.c.layout_variant === "b" ? "b" : "a"}` : key;
}

/** O slide que ainda não tinha foto e ganha um vídeo passa ao modelo dele, se o conteúdo couber. */
export const videoLayout = (before: SlideShape, after: ArrangementContent): DeckLayout | undefined =>
  (!photosOf(before.c).length && arrangementOf({ ...before, layout: "video", c: after }).block === "video" ? "video" : undefined);

/** Modelos de página que mudam de fato o desenho deste conteúdo, um por desenho e sempre na mesma ordem. */
export function pageOptions(slide: SlideShape): PageOption[] {
  const { type, layout, c } = slide;
  const options = new Map<string, PageOption>();
  const add = (at: string, patch: PageOption["patch"]) => {
    const next: SlideShape = { type, layout: at, c: { ...c, ...patch } };
    const key = pageKey(next);
    if (!options.has(key)) options.set(key, { layout: at, patch, arrangement: { ...arrangementOf(next), key } });
  };
  if (arrangementOf(slide).scene === "cover" && readDesign(c)?.model !== "studio") {
    for (const cover_variant of COVER_VARIANTS) add(layout, { cover_variant });
  } else {
    // O modelo de vídeo só entra na lista quando o slide tem vídeo, ou já está nele.
    const filmed = layout === "video" || !!videoOf(c) || !!(c.asset?.status === "pending" && c.asset.video);
    for (const at of arrangementOf(slide).scene === "cover" ? [layout] : DECK_LAYOUTS) {
      if (at === "video" && !filmed) continue;
      for (const layout_variant of ["a", "b"] as const) add(at, { layout_variant });
    }
  }
  return [...options.values()];
}
