// Caixa de texto nativa do PowerPoint a partir de um bloco de texto medido na
// tela (src/lib/exportRaster → TextBlock). Sem dependências: testável.
import type { TextBlock } from "@/lib/exportRaster";

const SLIDE_W = 1920;
// LAYOUT_WIDE: 13,333 × 7,5 pol. — 1 px do slide de 1920 = 1/144 pol. = 0,5 pt.
export const PPTX_SLIDE_W_IN = 13.333;
export const PPTX_SLIDE_H_IN = 7.5;
export const INCH_PER_PX = PPTX_SLIDE_W_IN / SLIDE_W;
export const PT_PER_PX = 0.5;
const PX = INCH_PER_PX;

/**
 * A caixa ganha uma folga na largura (do lado oposto ao alinhamento): se a
 * fonte não estiver instalada no computador de quem abre, a substituta
 * costuma ser um pouco mais larga, e sem folga uma linha a mais empurrava o
 * texto para baixo.
 */
export function textBoxFor(block: TextBlock) {
  // Até 3 linhas (títulos, citações, rótulos): mantém as quebras da tela, para
  // a forma do texto não mudar com outra fonte. Parágrafos longos quebram
  // sozinhos no PowerPoint (editar texto com quebra forçada é ruim).
  const keepLines = block.lines.length <= 3;
  const slack = keepLines ? Math.max(24, block.w * 0.25) : Math.max(6, block.w * 0.04);
  const want = block.w + slack;
  let x: number;
  let w: number;
  if (block.align === "center") {
    // Folga dos dois lados, sem sair do slide e sem descentralizar.
    const c = block.x + block.w / 2;
    const half = Math.max(block.w / 2, Math.min(want / 2, c, SLIDE_W - c));
    x = c - half;
    w = half * 2;
  } else if (block.align === "right") {
    const right = block.x + block.w;
    x = Math.max(0, right - want);
    w = right - x;
  } else {
    x = block.x;
    w = Math.max(block.w, Math.min(SLIDE_W - x, want));
  }
  const source = keepLines && block.lineRuns.length ? block.lineRuns : block.runs;
  const lineHeightPx = block.lineHeight || Math.max(...block.runs.map((r) => r.fontSize)) * 1.2;
  const runs = source.map((r) => ({
    text: r.text,
    options: {
      fontFace: r.fontFamily,
      fontSize: Math.max(1, Math.round(r.fontSize * PT_PER_PX * 10) / 10),
      color: r.color,
      bold: r.bold,
      italic: r.italic,
      underline: r.underline ? { style: "sng" as const } : undefined,
      strike: r.strike ? ("sngStrike" as const) : undefined,
      charSpacing: r.letterSpacing ? Math.round(r.letterSpacing * PT_PER_PX * 10) / 10 : undefined,
      transparency: r.alpha < 0.99 ? Math.round((1 - Math.max(0, r.alpha)) * 100) : undefined,
      softBreakBefore: r.breakBefore || undefined,
    },
  }));
  return {
    runs,
    options: {
      x: x * PX,
      y: block.y * PX,
      w: Math.max(0.05, w * PX),
      // Altura medida + folga: o PowerPoint não corta, mas a seleção fica certa.
      h: Math.max(0.05, (block.h + lineHeightPx * 0.25) * PX),
      margin: 0,
      valign: "top" as const,
      align: block.align,
      wrap: !keepLines,
      lineSpacing: Math.round(lineHeightPx * PT_PER_PX * 10) / 10,
      paraSpaceBefore: 0,
      paraSpaceAfter: 0,
      fit: "none" as const,
    },
  };
}

