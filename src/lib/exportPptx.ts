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
//     Nos slides com marca de modelo, cartões, painéis, barras e fotos também
//     voltam como objetos (./slideShapes): dá para mexer neles, e o PowerPoint
//     leva cada um ao slide seguinte como o modo dinâmico faz na tela.
//   • "image": cada slide é uma imagem inteira — fidelidade total, sem edição.
//
// Nos dois modos cada slide leva a troca equivalente à da tela (./pptxMotion).
//
// Nos dois modos as notas de cada slide trazem as falas dos apresentadores
// (com a passagem de vez) e as notas do orador.
import pptxgen from "pptxgenjs";
import { bytesToDataUrl, captureEach, encodeLater, createSlideRasterizer, type RasterSlide, type TextBlock } from "@/lib/exportRaster";
import { downloadBlob, exportFileName, throwIfAborted, type ExportProgress } from "@/lib/exportFiles";
import { editSlides, fontFamilies, readingSteps, withMotion, type PptxObject } from "@/lib/pptxMotion";
import { addShape, Cast } from "@/lib/pptxObjects";
import { textBoxFor } from "@/lib/pptxTextBox";
import { liftShapes, paintPicture, type SlideShape } from "@/lib/slideShapes";
import { transitionOf } from "@/lib/slideTransitions";
import { buildSpeechScript, slideNotesText, type SpeechSlideInput } from "@/lib/speechScript";
import type { ThemeColors } from "@/lib/slugify";
import type { CreativeBrief } from "@/lib/creativeBrief";
import { readDesign } from "../../supabase/functions/_shared/designModel.ts";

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

/** Idioma do corretor: sem ele o PowerPoint sublinhava o texto inteiro como inglês errado. */
const LOCALES = { pt: "pt-BR", en: "en-US", es: "es-ES" };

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
  const lifted: SlideShape[][] = slides.map(() => []);
  let captured: { image: Promise<Uint8Array>; text: TextBlock[]; pictures: ReturnType<typeof paintPicture>[] }[];
  try {
    captured = await captureEach(
      raster,
      slides,
      // 1,5× (2880×1620): nítido em tela cheia sem pesar o arquivo.
      (i) => ({ scale: 1.5, background: "#000000", collectText: editable, hideText: editable, prepare: editable ? (root) => { lifted[i] = liftShapes(root); } : undefined }),
      ({ canvas, text }, i) => ({
        image: encodeLater(canvas, "image/jpeg", 0.9),
        // Texto totalmente transparente já era invisível na tela.
        text: text.filter((block) => block.runs.some((r) => r.alpha >= 0.03)),
        pictures: lifted[i].map(paintPicture),
      }),
      { signal, onProgress },
    );
  } finally {
    raster.dispose();
  }

  const pptx = new pptxgen();
  pptx.layout = "LAYOUT_WIDE";
  pptx.title = title;
  // Sem isto as propriedades do arquivo mostram o nome da biblioteca.
  pptx.subject = "";
  pptx.author = pptx.company = "SlideAI";

  const cast = new Cast();
  const finish: ((xml: string) => string)[] = [];
  for (let i = 0; i < slides.length; i++) {
    throwIfAborted(signal);
    const { content } = slides[i];
    const { text, pictures } = captured[i];
    const slide = pptx.addSlide();
    slide.background = { data: bytesToDataUrl(await captured[i].image, "image/jpeg") };
    const transition = transitionOf(slides[i], i, creativeBrief);
    const design = readDesign(content);
    const names = cast.name(i, content, editable && transition === "dynamic", lifted[i], text);
    const touches: ((xml: string) => string)[] = [];
    for (const [k, shape] of lifted[i].entries()) touches.push(addShape(slide, shape, names.shapes[k], await pictures[k]));
    text.forEach((block, k) => {
      const { runs, options } = textBoxFor(block, LOCALES[design?.lang ?? "pt"]);
      slide.addText(runs as pptxgen.TextProps[], { ...options, objectName: names.texts[k] } as pptxgen.TextPropsOptions);
    });
    const notes = slideNotesText(script.slides[i], slides[i].speaker_notes);
    if (notes) slide.addNotes(notes);
    // Entrada só nos slides com marca: nos antigos os cartões são parte da
    // imagem, e o texto surgiria sozinho por cima deles.
    // O painel do gráfico não puxa o que está nele: cada barra entra na sua vez.
    const objects: PptxObject[] = !design || !editable ? [] : [
      ...lifted[i].map((s, k) => ({ name: names.shapes[k], order: s.order, x: s.x, y: s.y, w: s.w, h: s.h, slot: !!s.slot && s.slot !== "plate" && !s.part })),
      ...text.map((t, k) => ({ name: names.texts[k], order: t.order ?? k, x: t.x, y: t.y, w: t.w, h: t.h, title: names.texts[k] === names.title })),
    ];
    const steps = readingSteps(objects, names.kept);
    const grows = Object.fromEntries(lifted[i].map((s, k) => [names.shapes[k], s.grows]));
    finish.push((xml) => fontFamilies(withMotion(touches.reduce((x, touch) => touch(x), xml), { transition, steps, grows, first: i === 0, images: !editable })));
  }

  const file = (await pptx.write({ outputType: "arraybuffer", compression: false })) as ArrayBuffer;
  downloadBlob(await editSlides(file, slides.length, (xml, i) => finish[i](xml)), exportFileName(title, "pptx", editable ? undefined : "imagens"));
}
