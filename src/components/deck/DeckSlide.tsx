// Slide com marca de modelo de design (content.design). Ponto único em que o
// modelo escolhido no formulário decide quem desenha; slide sem marca nunca
// chega aqui (SlideRenderer o mantém no desenho antigo, pixel a pixel).
import { useMemo } from "react";
import type { SlideData } from "@/components/SlideRenderer";
import type { ThemeColors } from "@/lib/slugify";
import { sceneOf } from "../../../supabase/functions/_shared/arrangement.ts";
import type { DesignMark } from "../../../supabase/functions/_shared/designModel.ts";
import { resolvePalette, type DeckPalette } from "../../../supabase/functions/_shared/palette.ts";
import { textScale } from "./fonts";
import { DeckProvider, FitRoot, type Deck } from "./kit";
import { Framed } from "./layouts";
import { LookProvider, type FontPair } from "./look";
import { originalLook } from "./original";
import { BASE_SCENES } from "./scenes";
import { studioLook } from "./studio";

interface Props {
  slide: SlideData;
  mark: DesignMark;
  theme: ThemeColors;
  font: FontPair;
  index: number;
  still: boolean;
  dynamic: boolean;
  enableVideo: boolean;
}

// A mesma paleta serve a todos os slides e miniaturas da apresentação.
const palettes = new Map<string, DeckPalette>();
function paletteFor(theme: ThemeColors): DeckPalette {
  const key = JSON.stringify(theme);
  let palette = palettes.get(key);
  if (!palette) {
    if (palettes.size > 40) palettes.clear();
    palettes.set(key, (palette = resolvePalette(theme)));
  }
  return palette;
}

export function DeckSlide({ slide, mark, theme, font, index, still, dynamic, enableVideo }: Props) {
  const look = mark.model === "studio" ? studioLook(mark.identity) : originalLook;
  const palette = paletteFor(theme);
  const deck: Deck = {
    type: slide.slide_type, layout: slide.layout_template || "title-content", c: slide.content,
    p: palette, base: palette, theme, skin: useMemo(() => look.skin(palette, font, mark), [look, palette, font, mark]),
    mark, index, still, dynamic, enableVideo,
  };
  const { Backdrop } = look;
  const scene = sceneOf(deck);
  const Scene = scene ? look.scenes?.[scene] ?? BASE_SCENES[scene] : Framed;
  const scale = textScale(font);
  return (
    <LookProvider value={look}>
      <DeckProvider value={deck}>
        <FitRoot watch={[slide, look, palette, font]} style={{ background: palette.bg, color: palette.ink, fontFamily: font.family, ...(scale !== 1 ? { ["--text" as string]: scale } : {}) }}>
          <Backdrop />
          <div className="relative h-full w-full"><Scene /></div>
        </FitRoot>
      </DeckProvider>
    </LookProvider>
  );
}
