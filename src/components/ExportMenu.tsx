// Menu Exportar: PDF, PowerPoint (editável ou em imagens), PNG do slide,
// todos os slides em .zip e, nas apresentações com falas, o roteiro.
import { Download, FileDown, FileText, ImageDown, Images, Loader2, Mic, Presentation } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuSub,
  DropdownMenuSubContent, DropdownMenuSubTrigger, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { supabase } from "@/integrations/supabase/client";
import { useExportRunner, type ExportJob } from "@/hooks/useExportRunner";
import { SpeechExportItems } from "@/components/SpeechExportMenu";
import { useSpeechExport, type SpeechExportSource } from "@/hooks/useSpeechExport";
import { ensurePresenterSpeeches } from "@/lib/presenterSpeech";
// As bibliotecas de exportação (pptxgenjs, jsPDF, html2canvas, docx) carregam
// só no clique: estavam no pacote inicial de todas as páginas.
import type { PptxSlideRow } from "@/lib/exportPptx";
import type { ThemeColors } from "@/lib/slugify";
import type { CreativeBrief } from "@/lib/creativeBrief";

/** Deck já carregado na tela; o export não precisa reler o banco. */
export interface ExportDeck {
  slides: PptxSlideRow[];
  dynamicTheme?: Partial<ThemeColors> | null;
  creativeBrief?: CreativeBrief | null;
}

interface Props {
  presentationId: string;
  /**
   * Fornece o deck da tela. Necessário no visualizador público: o visitante
   * não lê as tabelas diretamente (só pela RPC get_shared_presentation).
   */
  getDeck?: () => ExportDeck | Promise<ExportDeck>;
  /** Slide em foco (PNG do slide atual). Sem ele, o PNG é da capa. */
  getCurrentIndex?: () => number;
  title: string;
  themeId: string;
  fontId?: string;
  slug?: string;
  /** Apresentação com falas dos apresentadores: notas do PPTX e roteiro. */
  includeSpeeches?: boolean;
  presentersNames?: string[];
  variant?: "default" | "ghost" | "outline";
  size?: "sm" | "default" | "icon";
  label?: string;
  /** Classes extras do botão (ex.: cabeçalho escuro do visualizador). */
  className?: string;
}

export const ExportMenu = ({
  presentationId, getDeck, getCurrentIndex, title, themeId, fontId = "modern-sans", includeSpeeches = false, presentersNames = [],
  variant = "outline", size = "sm", label = "Exportar", className,
}: Props) => {
  const { busy: deckBusy, runExport } = useExportRunner();

  /**
   * Direção de arte do deck (dynamic_theme, creative_brief): vive em
   * presentations desde o Creative Presentation Engine. Sem ela o arquivo
   * saía com a paleta e a densidade padrão em vez das da tela.
   */
  const loadDeck = async (): Promise<ExportDeck> => {
    if (getDeck) return getDeck();
    const [slidesRes, presRes] = await Promise.all([
      supabase.from("slides")
        .select("position,slide_type,layout_template,speaker_notes,content,presenters_data")
        .eq("presentation_id", presentationId)
        .order("position"),
      supabase.from("presentations").select("dynamic_theme,creative_brief").eq("id", presentationId).maybeSingle(),
    ]);
    if (slidesRes.error) throw slidesRes.error;
    const art = presRes.data as unknown as { dynamic_theme?: Partial<ThemeColors> | null; creative_brief?: CreativeBrief | null } | null;
    return {
      slides: (slidesRes.data ?? []).map((s) => ({
        ...s,
        presenters_data: Array.isArray(s.presenters_data) ? (s.presenters_data as PptxSlideRow["presenters_data"]) : [],
      })),
      dynamicTheme: art?.dynamic_theme ?? null,
      creativeBrief: art?.creative_brief ?? null,
    };
  };

  const requireSlides = async () => {
    const deck = await loadDeck();
    if (!deck.slides.length) throw new Error("Nenhum slide encontrado");
    return deck;
  };

  /** Falas como o painel e o visualizador mostram (com o fallback do conteúdo do slide). */
  const withSpeeches = (slides: PptxSlideRow[]): PptxSlideRow[] => (includeSpeeches
    ? slides.map((s, i) => ({ ...s, presenters_data: ensurePresenterSpeeches(s as Parameters<typeof ensurePresenterSpeeches>[0], presentersNames, i) }))
    : slides);

  const look = (deck: ExportDeck) => ({ themeId, fontId, dynamicTheme: deck.dynamicTheme ?? null, creativeBrief: deck.creativeBrief ?? null });

  const jobs: Record<string, Omit<ExportJob, "run"> & { run: ExportJob["run"] }> = {
    pdf: {
      label: "Gerando PDF", success: "PDF gerado!", errorCode: "UI-003", errorMessage: "Erro ao exportar PDF", kind: "pdf",
      run: async ({ signal, onProgress }) => {
        const deck = await requireSlides();
        const { exportPresentationToPdf } = await import("@/lib/exportPdf");
        await exportPresentationToPdf({ title, ...look(deck), slides: deck.slides, signal, onProgress });
      },
    },
    pptx: {
      label: "Gerando PowerPoint", success: "PowerPoint gerado!", errorCode: "UI-004", errorMessage: "Erro ao exportar PPTX", kind: "pptx-editable",
      run: async ({ signal, onProgress }) => {
        const deck = await requireSlides();
        const { exportPresentationToPptx } = await import("@/lib/exportPptx");
        await exportPresentationToPptx({ title, ...look(deck), slides: withSpeeches(deck.slides), includeSpeeches, presentersNames, mode: "editable", signal, onProgress });
      },
    },
    pptxImage: {
      label: "Gerando PowerPoint", success: "PowerPoint gerado!", errorCode: "UI-004", errorMessage: "Erro ao exportar PPTX", kind: "pptx-image",
      run: async ({ signal, onProgress }) => {
        const deck = await requireSlides();
        const { exportPresentationToPptx } = await import("@/lib/exportPptx");
        await exportPresentationToPptx({ title, ...look(deck), slides: withSpeeches(deck.slides), includeSpeeches, presentersNames, mode: "image", signal, onProgress });
      },
    },
    png: {
      label: "Gerando imagem", success: "PNG salvo!", errorMessage: "Erro ao gerar PNG", kind: "png",
      run: async ({ signal, onProgress }) => {
        const deck = await requireSlides();
        const { exportSlideToPng } = await import("@/lib/exportImages");
        await exportSlideToPng({ title, ...look(deck), slides: deck.slides, index: getCurrentIndex?.() ?? 0, signal, onProgress });
      },
    },
    zip: {
      label: "Gerando imagens", success: "Imagens dos slides salvas!", errorMessage: "Erro ao gerar as imagens", kind: "zip",
      run: async ({ signal, onProgress }) => {
        const deck = await requireSlides();
        const { exportSlidesToZip } = await import("@/lib/exportImages");
        await exportSlidesToZip({ title, ...look(deck), slides: deck.slides, signal, onProgress });
      },
    },
  };

  const speechSource = async (): Promise<SpeechExportSource> => {
    const deck = await requireSlides();
    const slides = withSpeeches(deck.slides);
    return {
      title,
      presentersNames,
      slides: slides.map((s) => ({ headline: s.content?.headline, speaker_notes: s.speaker_notes ?? null, presenters_data: s.presenters_data ?? [] })),
      deck: { slides: deck.slides, look: look(deck) },
    };
  };
  const { busy: scriptBusy, exportScript } = useSpeechExport(speechSource);
  const busy = deckBusy || scriptBusy;

  const item = (key: keyof typeof jobs, Icon: typeof FileText, text: string, hint: string) => (
    <DropdownMenuItem onSelect={() => runExport(jobs[key])} disabled={busy} className="gap-2 items-start">
      <Icon className="h-4 w-4 mt-0.5 shrink-0" aria-hidden />
      <span className="flex flex-col">
        <span>{text}</span>
        <span className="text-[11px] text-muted-foreground">{hint}</span>
      </span>
    </DropdownMenuItem>
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {/* Nome acessível também na versão só com ícone; no celular o texto some para caber na barra. */}
        <Button variant={variant} size={size} disabled={busy} aria-label={label} className={className}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
          {size !== "icon" && <span className="ml-1 hidden sm:inline">{label}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72">
        <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Apresentação</DropdownMenuLabel>
        {item("pdf", FileText, "PDF", "Alta resolução, igual à tela, texto pesquisável")}
        {item("pptx", Presentation, "PowerPoint editável (.pptx)", "Texto editável, com as transições da tela")}
        {item("pptxImage", FileDown, "PowerPoint em imagens (.pptx)", "Idêntico à tela, sem edição")}
        {item("png", ImageDown, getCurrentIndex ? "Imagem do slide atual (.png)" : "Imagem da capa (.png)", "3840 × 2160 px")}
        {item("zip", Images, "Todos os slides em imagens (.zip)", "Um PNG por slide")}
        {includeSpeeches && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger disabled={busy} className="gap-2">
                <Mic className="h-4 w-4" aria-hidden /> Roteiro de falas
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-64">
                <SpeechExportItems presentersNames={presentersNames} canIncludeSlides disabled={busy} onExport={exportScript} />
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
