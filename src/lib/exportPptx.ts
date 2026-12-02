// Export PowerPoint (.pptx) com pptxgenjs.
//
// Dois modos, os dois a partir do slide renderizado pelo motor de exportação
// (./exportRaster — o mesmo SlideRenderer da tela, num palco de 1920×1080):
//
//   • "editable" (padrão): o slide é pintado SEM o texto e entra como fundo;
//     cada bloco de texto volta como caixa de texto nativa, na posição, fonte,
//     tamanho, cor e alinhamento medidos na tela. Fica igual ao que o usuário
//     vê e o texto continua editável. Antes, cada layout era redesenhado à mão
//     com formas e Calibri, e o arquivo não lembrava a apresentação (capas,
//     cenas e efeitos ficavam de fora).
//   • "image": cada slide é uma imagem inteira — fidelidade total, sem edição.
//
// Nos dois modos as notas de cada slide trazem as falas dos apresentadores
// (com a passagem de vez) e as notas do orador.
import pptxgen from "pptxgenjs";
import { bytesToDataUrl, captureEach, encodeLater, createSlideRasterizer, type RasterSlide, type TextBlock } from "@/lib/exportRaster";
import { downloadBlob, exportFileName, throwIfAborted, type ExportProgress } from "@/lib/exportFiles";
import { textBoxFor } from "@/lib/pptxTextBox";
import { buildSpeechScript, slideNotesText, type SpeechSlideInput } from "@/lib/speechScript";
import type { ThemeColors } from "@/lib/slugify";
import type { CreativeBrief } from "@/lib/creativeBrief";

export type PptxMode = "editable" | "image";

export interface PptxSlideRow extends RasterSlide {
  speaker_notes?: string | null;
  presenters_data?: SpeechSlideInput["presenters_data"];
}

export interface ExportPptxOpts {
  title: string;
  themeId: string;
  fontId?: string;
  slides: PptxSlideRow[];
  /** Tema da apresentação (presentations.dynamic_theme). */
  dynamicTheme?: Partial<ThemeColors> | null;
  creativeBrief?: CreativeBrief | null;
  mode?: PptxMode;
  /** Falas dos apresentadores nas notas (apresentações com falas). */
  includeSpeeches?: boolean;
  presentersNames?: string[];
  onProgress?: ExportProgress;
  signal?: AbortSignal;
}

export async function exportPresentationToPptx({
  title,
  themeId,
  fontId = "modern-sans",
  slides,
  dynamicTheme,
  creativeBrief,
  mode = "editable",
  includeSpeeches = false,
  presentersNames = [],
  onProgress,
  signal,
}: ExportPptxOpts): Promise<void> {
  if (!slides.length) throw new Error("Nenhum slide para exportar");

  // Tema da apresentação; o de slides[0].content fica só para decks antigos.
  const look = { themeId, fontId, dynamicTheme: dynamicTheme ?? slides[0]?.content?.dynamic_theme ?? null, creativeBrief: creativeBrief ?? null };
  const editable = mode === "editable";

  // Notas: falas (só em apresentações com falas) + notas do orador.
  const script = buildSpeechScript({
    title,
    presentersNames,
    slides: slides.map((s) => ({
      headline: s.content?.headline,
      speaker_notes: s.speaker_notes ?? s.content?.speaker_notes ?? null,
      presenters_data: includeSpeeches ? s.presenters_data ?? [] : [],
    })),
  });

  const raster = await createSlideRasterizer(look, slides, signal);
  let captured: { image: Promise<Uint8Array>; text: TextBlock[] }[];
  try {
    captured = await captureEach(
      raster,
      slides,
      // 1,5× (2880×1620): nítido em tela cheia sem pesar o arquivo.
      { scale: 1.5, background: "#000000", collectText: editable, hideText: editable },
      ({ canvas, text }) => ({ image: encodeLater(canvas, "image/jpeg", 0.9), text }),
      { signal, onProgress },
    );
  } finally {
    raster.dispose();
  }

  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = title;
  pptx.company = "SlideAI";

  for (let i = 0; i < slides.length; i++) {
    throwIfAborted(signal);
    const slide = pptx.addSlide();
    const bytes = await captured[i].image;
    slide.background = { data: bytesToDataUrl(bytes, "image/jpeg") };
    if (editable) {
      for (const block of captured[i].text) {
        // Texto totalmente transparente já era invisível na tela.
        if (!block.runs.some((r) => r.alpha >= 0.03)) continue;
        const { runs, options } = textBoxFor(block);
        slide.addText(runs as pptxgen.TextProps[], options as pptxgen.TextPropsOptions);
      }
    }
    const notes = slideNotesText(script.slides[i], slides[i].speaker_notes);
    if (notes) slide.addNotes(notes);
  }

  const blob = (await pptx.write({ outputType: "blob", compression: true })) as Blob;
  downloadBlob(blob, exportFileName(title, "pptx", editable ? undefined : "imagens"));
}
