// Ação de exportar o roteiro de falas (toast de progresso, cancelar, erros).
import { useExportRunner } from "@/hooks/useExportRunner";
import type { ScriptFormat } from "@/lib/exportScript";
import type { SpeechSlideInput } from "@/lib/speechScript";
import type { DeckLook, RasterSlide } from "@/lib/exportRaster";

export interface SpeechExportSource {
  title: string;
  presentersNames: string[];
  /** Falas como aparecem no painel (com o fallback de presenterSpeech já aplicado). */
  slides: SpeechSlideInput[];
  /** Slides e aparência, para o roteiro com imagens. */
  deck?: { slides: RasterSlide[]; look: DeckLook };
}

const SUCCESS: Record<ScriptFormat, string> = {
  pdf: "Roteiro em PDF gerado!",
  "pdf-slides": "Roteiro com slides gerado!",
  docx: "Roteiro em Word gerado!",
  md: "Roteiro em Markdown gerado!",
  txt: "Roteiro em texto gerado!",
  print: "Roteiro enviado para impressão",
};

export function useSpeechExport(getSource: () => SpeechExportSource | Promise<SpeechExportSource>) {
  const { busy, runExport } = useExportRunner();
  const exportScript = (format: ScriptFormat, presenter?: string) => runExport({
    label: format === "pdf-slides" ? "Gerando roteiro com slides" : "Gerando roteiro",
    success: SUCCESS[format],
    errorMessage: "Não foi possível exportar o roteiro",
    kind: `script-${format}`,
    run: async ({ signal, onProgress }) => {
      const source = await getSource();
      const [{ buildSpeechScript }, { exportSpeechScript }] = await Promise.all([import("@/lib/speechScript"), import("@/lib/exportScript")]);
      const script = buildSpeechScript({ title: source.title, slides: source.slides, presentersNames: source.presentersNames, presenter });
      if (!script.slides.length || !script.slides.some((s) => s.segments.length)) {
        throw new Error(presenter ? `${presenter} não tem falas nesta apresentação.` : "Nenhuma fala para exportar.");
      }
      await exportSpeechScript(script, format, { deck: source.deck, signal, onProgress });
    },
  });
  return { busy, exportScript };
}

