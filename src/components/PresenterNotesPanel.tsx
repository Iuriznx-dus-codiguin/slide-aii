// ============================================================
// SlideAI — Presenter Speeches Panel
// ------------------------------------------------------------
// Painel lateral do Editor para visualizar/editar:
//   • Fala exata (script literal por apresentador)
//   • Âncoras de transição entre apresentadores
//
// NUNCA renderizado dentro do slide — só no editor.
// Exportar: menu único (PDF, PDF com slides, Word, Markdown, TXT, imprimir),
// com o roteiro completo ou só as falas de um apresentador.
// ============================================================
import { useEffect, useMemo, useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { Users, X, Sparkles, Loader2 } from "lucide-react";
import { SpeechExportMenu } from "@/components/SpeechExportMenu";
import type { DeckLook, RasterSlide } from "@/lib/exportRaster";

export interface PresenterEntry {
  id: string;
  name: string;
  /** @deprecated mantido por compatibilidade com dados antigos; não exibido nem editado */
  technical_notes?: string;
  exact_speech?: string;
  transition_anchor?: string;
}

interface SlideNoteData {
  slideIdx: number;
  headline?: string;
  presenters: PresenterEntry[];
}

interface PresenterNotesPanelProps {
  slides: Array<{ headline?: string; presenters_data?: PresenterEntry[]; speaker_notes?: string | null }>;
  /** Slides e aparência do deck: habilita o roteiro com as imagens dos slides. */
  getExportDeck?: () => { slides: RasterSlide[]; look: DeckLook };
  activeIdx: number;
  presentationTitle: string;
  presentersNames: string[];
  onUpdate: (slideIdx: number, presenters: PresenterEntry[]) => void;
  onRegenerate?: (scope: "slide" | "all") => void;
  regenerating?: "slide" | "all" | null;
  regensLeft?: number | null;
  onClose: () => void;
  /** Id e classes extras do painel (o editor usa para a gaveta do celular). */
  id?: string;
  className?: string;
}


export const PresenterNotesPanel = ({
  slides,
  activeIdx,
  presentationTitle,
  presentersNames,
  onUpdate,
  onRegenerate,
  regenerating = null,
  regensLeft = null,
  onClose,
  id,
  className,
  getExportDeck,
}: PresenterNotesPanelProps) => {
  const current = slides[activeIdx];
  // Garantir que todos os apresentadores configurados tenham entrada
  const presenters: PresenterEntry[] = useMemo(() => {
    const existing = current?.presenters_data ?? [];
    const merged = presentersNames.map((name, i) => {
      const found = existing.find((e) => e.name === name) ?? existing[i];
      return found
        ? { ...found, name }
        : { id: crypto.randomUUID(), name, exact_speech: "", transition_anchor: "" };
    });
    return merged.length > 0 ? merged : existing;
  }, [current, presentersNames]);

  // Aba ativa por índice — segue automaticamente o apresentador que fala neste slide.
  const speakingIdx = useMemo(() => {
    const idx = presenters.findIndex((p) => (p.exact_speech || "").trim().length > 0);
    return idx >= 0 ? idx : 0;
  }, [presenters]);
  const [activeTab, setActiveTab] = useState<string>(String(speakingIdx));
  useEffect(() => { setActiveTab(String(speakingIdx)); }, [speakingIdx, activeIdx]);

  const updatePresenter = (presenterId: string, patch: Partial<PresenterEntry>) => {
    const updated = presenters.map((p) => (p.id === presenterId ? { ...p, ...patch } : p));
    onUpdate(activeIdx, updated);
  };

  return (
    // < 1024px o editor mostra o painel numa gaveta abaixo do slide (largura total).
    <aside id={id} aria-label="Falas dos apresentadores" className={cn("w-full lg:w-96 border-t lg:border-t-0 lg:border-l border-border bg-card/40 flex flex-col flex-shrink-0", className)}>
      <div className="px-3 py-2 border-b border-border flex items-center justify-between">
        <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          <Users className="h-3.5 w-3.5 text-primary" /> Falas dos apresentadores
        </span>
        <div className="flex items-center gap-1">
          <SpeechExportMenu
            presentersNames={presentersNames}
            canIncludeSlides={!!getExportDeck}
            getSource={() => ({
              title: presentationTitle,
              presentersNames,
              slides: slides.map((s) => ({ headline: s.headline, speaker_notes: s.speaker_notes ?? null, presenters_data: s.presenters_data ?? [] })),
              deck: getExportDeck?.(),
            })}
          />
          <button type="button" onClick={onClose} aria-label="Fechar painel de falas" title="Fechar" className="hover:bg-muted rounded p-1 [@media(pointer:coarse)]:p-2.5">
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div className="px-3 py-2 border-b border-border bg-muted/30">
        <p className="text-[11px] text-muted-foreground">
          Slide {activeIdx + 1} — <span className="font-medium text-foreground">{current?.headline || "(sem título)"}</span>
        </p>
      </div>

      {onRegenerate && (
        <div className="px-3 py-2 border-b border-border space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              className="flex-1 h-7 text-[11px] gap-1"
              disabled={regenerating !== null || regensLeft === 0}
              onClick={() => onRegenerate("slide")}
            >
              {regenerating === "slide"
                ? <Loader2 className="h-3 w-3 animate-spin" />
                : <Sparkles className="h-3 w-3" />}
              Regerar este slide
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="flex-1 h-7 text-[11px] gap-1"
              disabled={regenerating !== null || regensLeft === 0}
              onClick={() => onRegenerate("all")}
            >
              {regenerating === "all"
                ? <Loader2 className="h-3 w-3 animate-spin" />
                : <Sparkles className="h-3 w-3" />}
              Regerar todos
            </Button>
          </div>
          <p className="text-[10px] text-muted-foreground">
            {regensLeft === 0
              ? "Limite de regenerações atingido para esta apresentação."
              : regensLeft !== null
                ? `${regensLeft} regenerações restantes (máx. 5 por apresentação).`
                : "Máx. 5 regenerações de falas por apresentação."}
          </p>
        </div>
      )}

      {presenters.length === 0 ? (
        <div className="p-4 text-center text-xs text-muted-foreground">
          Nenhum apresentador configurado. Defina na geração ou edite o número de apresentadores nas configurações da apresentação.
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col min-h-0">
          <TabsList className="flex-shrink-0 mx-2 mt-2 grid" style={{ gridTemplateColumns: `repeat(${presenters.length}, minmax(0, 1fr))` }}>
            {presenters.map((p, i) => {
              const speaks = (p.exact_speech || "").trim().length > 0;
              return (
                <TabsTrigger key={i} value={String(i)} className="text-[11px] truncate gap-1">
                  <span>{i + 1}.</span> {p.name || "Apresentador"}
                  {speaks && <span className="h-1.5 w-1.5 rounded-full bg-primary inline-block" title="Fala neste slide" />}
                </TabsTrigger>
              );
            })}
          </TabsList>
          <ScrollArea className="flex-1 min-h-0">
            {presenters.map((p, i) => {
              const wordCount = (p.exact_speech || "").trim().split(/\s+/).filter(Boolean).length;
              const wordOk = wordCount === 0 || (wordCount >= 20 && wordCount <= 100);
              return (
                <TabsContent key={i} value={String(i)} className="px-3 py-3 space-y-3 mt-0">
                  <div className="space-y-1.5">
                    <Label htmlFor={`notes-anchor-${i}`} className="text-[11px] flex items-center gap-1">
                      Âncora de transição
                      <span className="text-muted-foreground font-normal">(handoff entre apresentadores)</span>
                    </Label>
                    <Textarea
                      id={`notes-anchor-${i}`}
                      value={p.transition_anchor || ""}
                      onChange={(e) => updatePresenter(p.id, { transition_anchor: e.target.value })}
                      rows={2}
                      placeholder='Ex: "Agora, Maria explicará a parte técnica."'
                      className="text-base md:text-xs"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`notes-speech-${i}`} className="text-[11px] flex items-center gap-1">
                        🎤 Fala (40-80 palavras)
                      </Label>
                      <span className={`text-[10px] font-mono ${wordOk ? "text-muted-foreground" : "text-red-700"}`}>
                        {wordCount} palavras
                      </span>
                    </div>
                    <Textarea
                      id={`notes-speech-${i}`}
                      value={p.exact_speech || ""}
                      onChange={(e) => updatePresenter(p.id, { exact_speech: e.target.value })}
                      rows={8}
                      placeholder="Abertura curta → ponto principal → gancho para o próximo slide..."
                      className="text-base md:text-xs leading-relaxed font-medium"
                    />
                  </div>
                </TabsContent>
              );
            })}
          </ScrollArea>
        </Tabs>
      )}
    </aside>
  );
};
