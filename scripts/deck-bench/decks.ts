// Monta os decks da bancada com o compositor real do motor principal: o
// conteúdo de content.ts faz o papel da resposta da IA.
import { existsSync } from "node:fs";
import { composeDeck, type ComposeOptions } from "../../supabase/functions/_shared/deckComposer.ts";
import { autoFontForContext } from "../../supabase/functions/_shared/typography.ts";
import { resolveTheme } from "../../supabase/functions/_shared/themes.ts";
import { TYPE_DECKS, type Len } from "./content.ts";
import { PHOTO_NAMES } from "./photos.ts";

export interface BenchDeck {
  slug: string;
  type: string;
  model: string;
  images: boolean;
  len: Len;
  dynamic: boolean;
  theme: string;
  fontId: string;
  dynamicTheme: Record<string, unknown> | null;
  slides: { slide_type: string; layout_template: string; content: Record<string, unknown> }[];
  report: Record<string, unknown>;
}

export interface BuildOptions {
  models: string[];
  types?: string[];
  lens: Len[];
  images: boolean[];
  modes: boolean[];
  themes: string[];
}

const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");

// A cópia antiga usada em compare-legacy.ts não tem a marca de modelo.
const designUrl = new URL("../../supabase/functions/_shared/designModel.ts", import.meta.url);
const design = existsSync(designUrl) ? await import(designUrl.href) : null;
const identity = design ? await import(new URL("../../supabase/functions/_shared/typeIdentity.ts", import.meta.url).href) : null;

export function buildDecks(opts: BuildOptions): BenchDeck[] {
  const out: BenchDeck[] = [];
  let photo = 0;
  for (const model of opts.models) for (const deck of TYPE_DECKS) {
    if (opts.types?.length && !opts.types.includes(slugify(deck.type).split("-")[0])) continue;
    for (const images of opts.images) for (const len of opts.lens) for (const dynamic of opts.modes) for (const theme of opts.themes) {
      const aiSlides = deck.slides(len);
      const mark = design?.designMark(model, deck.type, deck.title);
      const dynamicTheme = theme !== "auto" ? null : model === "studio" ? identity.studioPalette(mark.identity, deck.domain, mark.seed) : { name: "bancada", ...deck.palette };
      const options = {
        title: deck.title,
        includeImages: images,
        includeCharts: true,
        preferDynamic: dynamic,
        budgetMode: "balanced",
        textDepth: len === "longo" ? "long" : "short",
        palette: resolveTheme(theme, dynamicTheme),
        ...(mark ? { design: mark } : {}),
      } as ComposeOptions;
      const last = aiSlides.length - 1;
      const beats = aiSlides.map((_, i) => ({
        narrative_act: (i === 0 ? "hook" : i === last ? "climax" : i < 3 ? "tension" : i % 3 === 0 ? "proof" : "journey") as never,
      }));
      const { slides, report } = composeDeck({ aiSlides, beats, brief: { domain: deck.domain as never, element_density: "moderate" }, options });
      const nextPhoto = () => `/__bench-photos/${PHOTO_NAMES[photo++ % PHOTO_NAMES.length]}`;
      out.push({
        slug: [model, slugify(deck.type).split("-")[0], images ? "com" : "sem", len, dynamic ? "din" : "cla", theme].join("_"),
        type: deck.type, model, images, len, dynamic, theme, dynamicTheme,
        fontId: autoFontForContext(deck.type, theme, deck.title, model as never),
        report: report as unknown as Record<string, unknown>,
        slides: slides.map((s) => {
          const content = structuredClone(s.content) as Record<string, unknown>;
          if (content.asset) {
            content.image_url = nextPhoto();
            content.asset = { ...(content.asset as object), status: "ready" };
          }
          if (Array.isArray(content.gallery)) {
            content.gallery = content.gallery.map((g) => ({ ...g, image_url: nextPhoto(), asset: { ...g.asset, status: "ready" } }));
          }
          return { slide_type: s.slide_type, layout_template: s.layout_template, content };
        }),
      });
    }
  }
  return out;
}
