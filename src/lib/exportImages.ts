// Export de imagens: um slide em PNG ou o deck inteiro em .zip (PNG ou JPG).
//
// Antes o PNG fotografava o slide visível no visualizador (com a animação no
// meio, no tamanho da janela) e, no Editor e no painel, só abria o
// visualizador numa nova aba. Agora qualquer tela gera a imagem pelo motor de
// exportação, em 3840×2160, sem animação.
import { canvasToBytes, captureEach, createSlideRasterizer, encodeLater, type DeckLook, type RasterSlide } from "@/lib/exportRaster";
import { downloadBlob, exportBaseName, exportFileName, type ExportProgress } from "@/lib/exportFiles";
import { createZip } from "@/lib/zip";

export type ImageFormat = "png" | "jpg";

export interface ExportImagesOpts extends DeckLook {
  title: string;
  slides: RasterSlide[];
  onProgress?: ExportProgress;
  signal?: AbortSignal;
}

/** Um slide em PNG 4K. */
export async function exportSlideToPng({ title, slides, index, onProgress, signal, ...look }: ExportImagesOpts & { index: number }): Promise<void> {
  const i = Math.max(0, Math.min(slides.length - 1, index));
  const slide = slides[i];
  if (!slide) throw new Error("Nenhum slide para exportar");
  onProgress?.(0, 1);
  const raster = await createSlideRasterizer(look, [slide], signal, { concurrency: 1 });
  try {
    const { canvas } = await raster.capture(slide, i, { scale: 2, background: "#000000" });
    const bytes = await canvasToBytes(canvas, "image/png");
    onProgress?.(1, 1);
    downloadBlob(new Blob([bytes as BlobPart], { type: "image/png" }), exportFileName(title, "png", `slide-${String(i + 1).padStart(2, "0")}`));
  } finally {
    raster.dispose();
  }
}

/** Todos os slides num .zip (slide-01.png, slide-02.png…). */
export async function exportSlidesToZip({ title, slides, onProgress, signal, format = "png", ...look }: ExportImagesOpts & { format?: ImageFormat }): Promise<void> {
  if (!slides.length) throw new Error("Nenhum slide para exportar");
  const type = format === "png" ? "image/png" : "image/jpeg";
  const raster = await createSlideRasterizer(look, slides, signal);
  let images: Promise<Uint8Array>[];
  try {
    images = await captureEach(
      raster,
      slides,
      { scale: format === "png" ? 1 : 2, background: "#000000" },
      ({ canvas }) => encodeLater(canvas, type, 0.92),
      { signal, onProgress },
    );
  } finally {
    raster.dispose();
  }
  const folder = exportBaseName(title);
  const digits = Math.max(2, String(slides.length).length);
  const entries = await Promise.all(images.map(async (p, i) => ({
    name: `${folder}/slide-${String(i + 1).padStart(digits, "0")}.${format}`,
    data: await p,
  })));
  downloadBlob(createZip(entries), exportFileName(title, "zip", "slides"));
}
