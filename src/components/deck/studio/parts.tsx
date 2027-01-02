// Peças comuns aos sete visuais do modelo Estúdio. Tudo é medido em px de um
// slide de 1920 × 1080; texto fica em HTML e só o desenho é SVG.
import type { CSSProperties, ReactNode } from "react";
import { parseNumberFromString } from "@/lib/animations";
import { photoOf } from "../../../../supabase/functions/_shared/arrangement.ts";
import { readableOn } from "../../../../supabase/functions/_shared/palette.ts";
import { contrastRatio } from "../../../../supabase/functions/_shared/qualityGate.ts";
import { gap, u, useDeck } from "../kit";
import { Column } from "../words";

export type Area = [x: number, y: number, w: number, h: number];

/** Posição absoluta em px de 1920. */
export const at = ([x, y, w, h]: Area): CSSProperties => ({ position: "absolute", left: u(x), top: u(y), width: u(w), height: u(h) });

/** Camada de desenho do slide inteiro. Dentro de uma coluna, mantém a escala e corta a sobra. */
export function Art({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <svg viewBox="0 0 1920 1080" className="absolute left-0 top-0" style={{ width: u(1920), height: u(1080) }}>{children}</svg>
    </div>
  );
}

/** Caixa de texto numa área do slide; com `fill`, vira um bloco de cor. */
export function Box({ area, pad = 0, space = 28, style, ...rest }: { area: Area; pad?: number; space?: number } & Parameters<typeof Column>[0]) {
  return <Column {...rest} style={{ ...at(area), padding: u(pad), gap: gap(space), ...style }} />;
}

/** A foto principal do slide, se houver, e o arranjo sorteado. */
export function useScene() {
  const deck = useDeck();
  return { ...deck, photo: photoOf(deck.c), alt: deck.c.layout_variant === "b" };
}

/** "92%" → 0,92; outros valores não viram proporção. */
export function shareOf(value = ""): number | null {
  const parsed = parseNumberFromString(value);
  const share = parsed && /^\s*%/.test(parsed.suffix) ? parsed.num / 100 : NaN;
  return share > 0 && share <= 1 ? share : null;
}

/** A primeira das cores que se vê bem (3:1) sobre `fill`. */
export const loudOn = (fill: string, ...colors: string[]): string => colors.find((c) => (contrastRatio(c, fill) ?? 1) >= 3) ?? readableOn(fill);
