// Export PDF da apresentação.
//
// Cada slide é rasterizado pelo motor de exportação (./exportRaster: o mesmo
// SlideRenderer da tela, sem animação, num palco de 1920×1080) e entra no PDF
// como JPEG — embutido direto, sem o jsPDF decodificar e recomprimir PNG em
// JavaScript, o que era a etapa mais lenta e deixava o arquivo pesado.
//
// Por cima da imagem vai uma camada de texto invisível nas posições em que o
// navegador pintou cada linha: o PDF fica pesquisável e o texto pode ser
// selecionado e copiado. Cada slide vira também um marcador (sumário lateral).
import { jsPDF } from "jspdf";
import { captureEach, encodeLater, createSlideRasterizer, SLIDE_W, type RasterSlide, type TextBlock } from "@/lib/exportRaster";
import { downloadBlob, exportFileName, throwIfAborted, tiltPoint, toPdfText, type ExportProgress } from "@/lib/exportFiles";
import type { ThemeColors } from "@/lib/slugify";
import type { CreativeBrief } from "@/lib/creativeBrief";

/** Página 16:9 do PowerPoint (13,333 × 7,5 pol.): impressão e tela no mesmo tamanho. */
export const PDF_PAGE_W = 960;
export const PDF_PAGE_H = 540;

export type PdfQuality = "standard" | "high";

const QUALITY: Record<PdfQuality, { scale: number; jpeg: number }> = {
  // 1920×1080: leve, ótimo para tela e envio.
  standard: { scale: 1, jpeg: 0.9 },
  // 3840×2160: nítido em projetor 4K e na impressão.
  high: { scale: 2, jpeg: 0.92 },
};

export interface ExportPdfOpts {
  title: string;
  themeId: string;
  fontId: string;
  slides: RasterSlide[];
  dynamicTheme?: Partial<ThemeColors> | null;
  /** Brief do Creative Director: mesma densidade/espaçamento da tela. */
  creativeBrief?: CreativeBrief | null;
  quality?: PdfQuality;
  /** Camada de texto invisível (pesquisa e cópia). Padrão: ligada. */
  searchable?: boolean;
  onProgress?: ExportProgress;
  signal?: AbortSignal;
}

/** Escreve as linhas medidas como texto invisível, esticado à largura pintada. */
export function addInvisibleText(pdf: jsPDF, blocks: TextBlock[], pageScale: number, offsetX = 0, offsetY = 0): void {
  pdf.setFont("helvetica", "normal");
  for (const block of blocks) {
    for (const line of block.lines) {
      const text = toPdfText(line.text).trim();
      if (!text || line.w < 2) continue;
      const size = Math.max(1, line.fontSize * pageScale);
      pdf.setFontSize(size);
      const natural = pdf.getTextWidth(text);
      if (natural <= 0) continue;
      const horizontalScale = Math.min(4, Math.max(0.25, (line.w * pageScale) / natural));
      // Linha da base aproximada: 80% da altura da caixa da linha.
      const [x, baseline] = tiltPoint(block.tilt, line.x, line.y + line.h * 0.8);
      // O ângulo do jsPDF gira no sentido anti-horário.
      const angle = block.tilt ? { angle: -block.tilt.deg } : {};
      pdf.text(text, offsetX + x * pageScale, offsetY + baseline * pageScale, { renderingMode: "invisible", horizontalScale, ...angle });
    }
  }
}

export async function exportPresentationToPdf({
  title,
  themeId,
  fontId,
  slides,
  dynamicTheme = null,
  creativeBrief = null,
  quality = "high",
  searchable = true,
  onProgress,
  signal,
}: ExportPdfOpts): Promise<void> {
  if (!slides.length) throw new Error("Nenhum slide para exportar");
  const q = QUALITY[quality];
  const total = slides.length;
  onProgress?.(0, total);

  // Fonte de verdade do tema: presentations.dynamic_theme (passada por quem
  // chama); o legado content.dynamic_theme do primeiro slide é só fallback.
  const look = { themeId, fontId, dynamicTheme: dynamicTheme ?? slides[0]?.content?.dynamic_theme ?? null, creativeBrief };
  const raster = await createSlideRasterizer(look, slides, signal);
  let pages: { jpeg: Promise<Uint8Array>; text: TextBlock[] }[];
  try {
    pages = await captureEach(
      raster,
      slides,
      { scale: q.scale, background: "#000000", collectText: searchable },
      // A codificação do JPEG roda em paralelo com os próximos slides.
      ({ canvas, text }) => ({ jpeg: encodeLater(canvas, "image/jpeg", q.jpeg), text }),
      { signal, onProgress },
    );
  } finally {
    raster.dispose();
  }

  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: [PDF_PAGE_W, PDF_PAGE_H], compress: true });
  pdf.setProperties({ title, creator: "SlideAI", subject: `${total} slides` });
  const pageScale = PDF_PAGE_W / SLIDE_W;
  for (let i = 0; i < pages.length; i++) {
    throwIfAborted(signal);
    if (i > 0) pdf.addPage([PDF_PAGE_W, PDF_PAGE_H], "landscape");
    const bytes = await pages[i].jpeg;
    pdf.addImage(bytes, "JPEG", 0, 0, PDF_PAGE_W, PDF_PAGE_H, `slide-${i}`, "NONE");
    if (searchable) addInvisibleText(pdf, pages[i].text, pageScale);
    const headline = toPdfText(String(slides[i]?.content?.headline ?? "")).trim();
    try { pdf.outline.add(null, `${i + 1}. ${headline || `Slide ${i + 1}`}`.slice(0, 120), { pageNumber: i + 1 }); } catch { /* sumário é opcional */ }
  }

  downloadBlob(pdf.output("blob"), exportFileName(title, "pdf"));
}
