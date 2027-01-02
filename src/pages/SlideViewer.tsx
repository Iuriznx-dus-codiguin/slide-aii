import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { flushSync } from "react-dom";
import { useParams, useNavigate, Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, Share2, Copy, Sparkles, Loader2, ArrowLeft, Users, X, Globe, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { SlideRenderer } from "@/components/SlideRenderer";
import { Seo } from "@/components/Seo";
import { absoluteUrl, truncateDescription } from "@/lib/seo";
import { SlideStage } from "@/components/SlideStage";
import { ExportMenu, type ExportDeck } from "@/components/ExportMenu";
import { MotionConfig } from "framer-motion";
import { CinematicHUD, actForSlide, type NarrativeAct } from "@/components/CinematicHUD";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import type { CreativeBrief } from "@/lib/creativeBrief";
import { ensurePresenterSpeeches } from "@/lib/presenterSpeech";
import { useAuth } from "@/hooks/useAuth";
import { useProgressiveAssets, type AssetPatch } from "@/hooks/useProgressiveAssets";
import { saveResolvedAsset } from "@/lib/assetWrite";
import { numberSlides } from "../../supabase/functions/_shared/arrangement.ts";
import { imageUrlsOf } from "../../supabase/functions/_shared/sceneMedia.ts";
import { PresentationOffline } from "@/components/PresentationOffline";

interface Pres {
  id: string; is_published?: boolean; is_owner?: boolean; title: string; description: string | null; theme: string; font_style: string; slug: string;
  include_speeches?: boolean; presenters_names?: string[];
  dynamic_theme?: any;
  // Fase 1: brief do Creative Director Engine, consumido pelo Motion Director
  // (ver SlideStage → src/lib/slideTransitions.tsx). Null para apresentações
  // geradas antes desta feature.
  creative_brief?: CreativeBrief | null;
}
interface PresenterEntry { id: string; name: string; technical_notes?: string; exact_speech?: string; transition_anchor?: string; }
interface SlideRow { id: string; position: number; slide_type: string; layout_template: string; content: any; speaker_notes?: string | null; presenters_data?: PresenterEntry[]; }

const SlideViewer = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const autoPrint = searchParams.get("print") === "1";
  const [pres, setPres] = useState<Pres | null>(null);
  const [slides, setSlides] = useState<SlideRow[]>([]);
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [hideUI, setHideUI] = useState(false);
  // Deve ficar antes de qualquer retorno condicional. Antes estava depois de
  // `if (loading)`/`if (!pres)`, causando React #310 ao abrir apresentações.
  const prevIdxRef = useRef(0);
  // Fora do ar (plano encerrado ou créditos expirados): o servidor não manda os slides.
  const [offline, setOffline] = useState<{ isOwner: boolean; title?: string; purgeAt?: string } | null>(null);

  useEffect(() => {
    if (!slug) return;
    (async () => {
      // Uma chamada devolve o deck do slug (publicado, ou privado do próprio
      // dono). As tabelas não são mais legíveis por visitantes.
      const { data } = await supabase.rpc("get_shared_presentation", { _slug: slug });
      const unavailable = data as unknown as { unavailable?: boolean; is_owner?: boolean; presentation?: { title?: string; purge_at?: string } | null } | null;
      if (unavailable?.unavailable) {
        setOffline({ isOwner: !!unavailable.is_owner, title: unavailable.presentation?.title, purgeAt: unavailable.presentation?.purge_at });
        setLoading(false);
        return;
      }
      const deck = data as unknown as { presentation: Pres; slides: SlideRow[] } | null;
      const p = deck?.presentation;
      if (!p) { setLoading(false); return; }
      setPres({ ...p, presenters_names: Array.isArray(p.presenters_names) ? p.presenters_names : [] });
      setSlides(numberSlides((deck.slides ?? []).map((row) => ({ ...row, presenters_data: Array.isArray(row.presenters_data) ? row.presenters_data : [] }))));
      setLoading(false);
      // O servidor só conta deck publicado, sem o dono e sem repetir o visitante.
      if (p.is_published && !p.is_owner) supabase.rpc("record_slide_view", { _presentation_id: p.id }).then(() => {});
    })();
  }, [slug]);

  // Imagens pendentes (geração salva no servidor): o DONO que abre a
  // apresentação também as resolve — antes só o Editor fazia isso, e um deck
  // compartilhado sem passar pelo Editor ficava sem fotos. Visitantes não
  // disparam buscas (custo e cota são do dono).
  const { user } = useAuth();
  const isOwner = !!user && !!pres?.is_owner;
  const slidesRef = useRef(slides);
  useEffect(() => { slidesRef.current = slides; }, [slides]);
  const onAssetResolved = useCallback(async (slideId: string, patch: AssetPatch) => {
    setSlides((prev) => numberSlides(prev.map((r) => (r.id === slideId ? { ...r, content: { ...r.content, ...patch } } : r))));
    const row = slidesRef.current.find((r) => r.id === slideId);
    if (row) await saveResolvedAsset(row, patch);
  }, []);
  useProgressiveAssets({ presentationId: pres?.id, slides, enabled: isOwner && !loading, onResolved: onAssetResolved });

  const next = useCallback(() => setIdx((i) => Math.min(i + 1, slides.length - 1)), [slides.length]);
  const prev = useCallback(() => setIdx((i) => Math.max(i - 1, 0)), []);

  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      // iPhone (Safari) não oferece tela cheia para a página: a chamada lançava
      // "requestFullscreen is not a function" e o botão não fazia nada.
      if (typeof document.documentElement.requestFullscreen !== "function") {
        toast.message("Tela cheia indisponível neste navegador. Gire o celular para ampliar o slide.");
        return;
      }
      document.documentElement.requestFullscreen().catch(() => {});
    }
    else document.exitFullscreen();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      // Digitando, num menu/diálogo (falas, compartilhar) ou num botão com
      // foco (espaço/enter ativam o botão): as teclas não trocam de slide.
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable='true'], [role='dialog'], [role='menu'], [data-radix-popper-content-wrapper]")) return;
      const onControl = !!el?.closest("button, a, [role='tab']");
      if (e.key === "ArrowRight" || e.key === "PageDown" || (e.key === " " && !onControl)) { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); prev(); }
      else if (e.key === "Escape" && document.fullscreenElement) document.exitFullscreen();
      else if (e.key === "f" || e.key === "F") toggleFullscreen();
      else if (e.key === "Home") { e.preventDefault(); setIdx(0); }
      else if (e.key === "End") { e.preventDefault(); setIdx(slides.length - 1); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, slides.length, toggleFullscreen]);

  useEffect(() => {
    const onFs = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // Tela baixa (celular deitado): a barra de navegação fixa cobre a parte de
  // baixo do slide. Ali os controles também se escondem sozinhos, como no
  // YouTube ou no Google Slides, e qualquer toque, mouse ou tecla os traz de volta.
  const [shortViewport, setShortViewport] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(max-height: 500px)").matches === true,
  );
  useEffect(() => {
    const mq = window.matchMedia?.("(max-height: 500px)");
    if (!mq) return;
    const onChange = () => setShortViewport(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const autoHideUI = fullscreen || shortViewport;

  // Auto-hide UI in fullscreen (e em telas baixas)
  useEffect(() => {
    if (!autoHideUI) { setHideUI(false); return; }
    let t: any;
    const reset = () => {
      setHideUI(false);
      clearTimeout(t);
      t = setTimeout(() => setHideUI(true), 2500);
    };
    reset();
    // Teclado também revela os controles (quem navega sem mouse precisa vê-los).
    window.addEventListener("mousemove", reset, { passive: true });
    window.addEventListener("touchstart", reset, { passive: true });
    window.addEventListener("keydown", reset);
    return () => {
      clearTimeout(t);
      window.removeEventListener("mousemove", reset);
      window.removeEventListener("touchstart", reset);
      window.removeEventListener("keydown", reset);
    };
  }, [autoHideUI]);

  const copyLink = () => {
    navigator.clipboard.writeText(window.location.href);
    toast.success(pres?.is_published === false ? "Link copiado. Publique para que outras pessoas consigam abrir." : "Link copiado!");
  };

  const [publishing, setPublishing] = useState(false);
  const togglePublished = async () => {
    if (!pres) return;
    setPublishing(true);
    const next = !pres.is_published;
    const { error } = await supabase.from("presentations").update({ is_published: next }).eq("id", pres.id);
    setPublishing(false);
    if (error) { toast.error("Não foi possível alterar a visibilidade."); return; }
    setPres((cur) => (cur ? { ...cur, is_published: next } : cur));
    toast.success(next ? "Apresentação publicada: quem tiver o link consegue abrir." : "Apresentação privada: só você abre.");
  };

  // Export a partir do que já está na tela (o visitante não lê as tabelas).
  const getDeck = useCallback((): ExportDeck => ({
    slides: slidesRef.current,
    dynamicTheme: pres?.dynamic_theme ?? null,
    creativeBrief: pres?.creative_brief ?? null,
  }), [pres?.dynamic_theme, pres?.creative_brief]);

  // Gesto de arrastar só sobre o palco (antes valia na janela inteira: rolar
  // as falas no celular trocava de slide). Horizontal e com distância mínima.
  const stageRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    let startX = 0;
    let startY = 0;
    const onStart = (e: TouchEvent) => { startX = e.touches[0].clientX; startY = e.touches[0].clientY; };
    const onEnd = (e: TouchEvent) => {
      const dx = e.changedTouches[0].clientX - startX;
      const dy = e.changedTouches[0].clientY - startY;
      if (Math.abs(dx) <= 50 || Math.abs(dx) <= Math.abs(dy) * 1.5) return;
      if (dx < 0) next();
      else prev();
    };
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchend", onEnd, { passive: true });
    return () => { el.removeEventListener("touchstart", onStart); el.removeEventListener("touchend", onEnd); };
  }, [next, prev, loading]);

  // Fluidez: a imagem do PRÓXIMO slide (e a do anterior) já fica no cache do
  // navegador — a transição não espera o download. Só os vizinhos: memória baixa.
  useEffect(() => {
    const urls = [slides[idx + 1], slides[idx - 1]].flatMap((s) => imageUrlsOf(s?.content));
    for (const u of urls) {
      const img = new Image();
      img.decoding = "async";
      img.src = u;
    }
  }, [idx, slides]);

  // Deck de impressão montado só quando alguém imprime (antes todos os slides
  // eram renderizados, escondidos, em toda visita). flushSync: o navegador
  // tira o retrato da página logo depois do beforeprint.
  const [printDeck, setPrintDeck] = useState(autoPrint);
  useEffect(() => {
    const onBeforePrint = () => flushSync(() => setPrintDeck(true));
    window.addEventListener("beforeprint", onBeforePrint);
    return () => window.removeEventListener("beforeprint", onBeforePrint);
  }, []);

  // Auto-print when arrived with ?print=1
  useEffect(() => {
    if (autoPrint && !loading && slides.length > 0) {
      const t = setTimeout(() => window.print(), 800);
      return () => clearTimeout(t);
    }
  }, [autoPrint, loading, slides.length]);

  if (loading) return <div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  // Fora do ar ou inexistente: noindex (a página não tem conteúdo para os buscadores).
  if (offline) return (
    <>
      <Seo title="Apresentação indisponível | SlideAI" description="Esta apresentação está fora do ar no momento." path={`/slides/${slug ?? ""}`} noindex />
      <PresentationOffline isOwner={offline.isOwner} title={offline.title} purgeAt={offline.purgeAt} />
    </>
  );
  if (!pres) return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-background">
      <Seo title="Apresentação não encontrada | SlideAI" description="O link pode estar incorreto, ou o autor deixou a apresentação privada." path={`/slides/${slug ?? ""}`} noindex />
      <div className="text-center">
        <h1 className="font-display text-3xl font-bold">Apresentação não encontrada</h1>
        <p className="text-muted-foreground mt-2">O link pode estar incorreto, ou o autor deixou a apresentação privada.</p>
        <Link to="/" className="text-primary underline mt-4 inline-block">Voltar para o início</Link>
      </div>
    </main>
  );

  const progress = slides.length ? ((idx + 1) / slides.length) * 100 : 0;
  const current = slides[idx];
  // Bloco 12: dynamic_theme vive em pres.dynamic_theme; fallback p/ slides legados
  const dynamicTheme = pres?.dynamic_theme ?? current?.content?.dynamic_theme ?? slides[0]?.content?.dynamic_theme ?? null;

  // Publicada: pode ser indexada (Termos, cláusula 12.1). Privada (o dono vendo a própria): noindex.
  const seoDescription = truncateDescription(
    pres.description?.trim() || `Apresentação "${pres.title}" com ${slides.length} slides, criada com o SlideAI. Assista online em qualquer dispositivo.`,
  );

  return (
    <div className="slide-viewer min-h-screen bg-black text-white flex flex-col select-none">
      <Seo
        title={`${pres.title} | SlideAI`}
        description={seoDescription}
        path={`/slides/${pres.slug || slug}`}
        type="article"
        noindex={!pres.is_published}
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "PresentationDigitalDocument",
          name: pres.title,
          description: seoDescription,
          url: absoluteUrl(`/slides/${pres.slug || slug}`),
          inLanguage: "pt-BR",
        }}
      />
      {/* Progress bar */}
      <div
        className={`fixed top-0 left-0 right-0 h-1 bg-white/10 z-50 transition-opacity ${hideUI ? "opacity-0" : "opacity-100"}`}
        role="progressbar"
        aria-label="Progresso da apresentação"
        aria-valuemin={1}
        aria-valuemax={Math.max(1, slides.length)}
        aria-valuenow={idx + 1}
        aria-valuetext={`Slide ${idx + 1} de ${slides.length}`}
      >
        <div className="h-full bg-gradient-primary transition-[width] duration-500" style={{ width: `${progress}%` }} />
      </div>
      {/* Leitores de tela ouvem o slide atual a cada troca. */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {current ? `Slide ${idx + 1} de ${slides.length}${current.content?.headline ? `: ${current.content.headline}` : ""}` : ""}
      </div>

      {/* Top bar */}
      {!fullscreen && (
        <header className="relative z-40 flex items-center justify-between px-4 md:px-6 py-3 border-b border-white/10 flex-shrink-0">
          <button type="button" onClick={() => navigate(-1)} aria-label="Voltar" className="flex shrink-0 items-center justify-center gap-2 rounded-lg text-sm text-white/70 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11">
            <ArrowLeft className="h-4 w-4" aria-hidden /> <span className="hidden sm:inline">Voltar</span>
          </button>
          <div className="text-sm font-medium truncate min-w-0 flex-1 text-center px-2 md:flex-none md:max-w-md">{pres.title}</div>
          <div className="flex items-center gap-1 md:gap-2">
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" aria-label="Compartilhar"><Share2 className="h-4 w-4" aria-hidden /></Button>
              </PopoverTrigger>
              <PopoverContent className="w-64">
                <div className="space-y-2">
                  {isOwner && (
                    <div className="rounded-md border border-border p-2.5 space-y-2">
                      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                        {pres.is_published ? <Globe className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        {pres.is_published ? "Publicada: quem tiver o link abre." : "Privada: só você abre."}
                      </p>
                      <Button size="sm" variant={pres.is_published ? "outline" : "default"} className="w-full" onClick={togglePublished} disabled={publishing}>
                        {publishing && <Loader2 className="h-4 w-4 animate-spin" />}
                        {pres.is_published ? "Tornar privada" : "Publicar"}
                      </Button>
                    </div>
                  )}
                  <Button variant="outline" size="sm" className="w-full justify-start" onClick={copyLink}><Copy className="h-4 w-4" /> Copiar link</Button>
                  <Button asChild variant="outline" size="sm" className="w-full justify-start">
                    <a href={`https://wa.me/?text=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer">WhatsApp</a>
                  </Button>
                  <Button asChild variant="outline" size="sm" className="w-full justify-start">
                    <a href={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(window.location.href)}`} target="_blank" rel="noreferrer">Gerar QR Code</a>
                  </Button>
                </div>
              </PopoverContent>
            </Popover>
            {pres.include_speeches && (
              <PresenterNotesPopover slide={current} slideIndex={idx} presentersNames={pres.presenters_names ?? []} />
            )}
            <ExportMenu
              presentationId={pres.id} getDeck={getDeck} getCurrentIndex={() => idx} title={pres.title} themeId={pres.theme} fontId={pres.font_style}
              slug={pres.slug} includeSpeeches={!!pres.include_speeches} presentersNames={pres.presenters_names ?? []}
              variant="ghost" size="sm" className="text-white hover:bg-white/10 hover:text-white"
            />
            <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" onClick={toggleFullscreen} aria-label={fullscreen ? "Sair da tela cheia" : "Apresentar em tela cheia"}>
              {fullscreen ? <Minimize2 className="h-4 w-4" aria-hidden /> : <Maximize2 className="h-4 w-4" aria-hidden />}
              <span className="hidden md:inline ml-1">Apresentar</span>
            </Button>
          </div>
        </header>
      )}

      {/* Floating presenter notes button (visible during fullscreen presentation) */}
      {fullscreen && pres.include_speeches && (
        <div className={`fixed top-4 right-4 z-50 transition-opacity ${hideUI ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
          <PresenterNotesPopover slide={current} slideIndex={idx} presentersNames={pres.presenters_names ?? []} floating />
        </div>
      )}

      {/* Slide canvas — fullscreen: 100vw/100vh com letterbox 16:9 */}
      <main ref={stageRef} className={`flex-1 flex items-center justify-center relative ${fullscreen ? "p-0" : "p-2 md:p-6"}`}>
        <div
          role="region"
          aria-roledescription="slide"
          aria-label={`Slide ${idx + 1} de ${slides.length}`}
          className={`relative ${fullscreen ? "shadow-none rounded-none" : "shadow-elegant rounded-2xl"} overflow-hidden bg-black`}
          style={fullscreen
            ? { width: "min(100vw, calc(100vh * 16 / 9))", height: "min(100vh, calc(100vw * 9 / 16))" }
            : { width: "100%", maxWidth: "1400px", aspectRatio: "16 / 9" }}
        >
          <SlideStage
            slideId={current?.id}
            slide={current as any}
            themeId={pres.theme}
            fontId={pres.font_style}
            dynamicTheme={dynamicTheme}
            idx={idx}
            prevIdxRef={prevIdxRef}
            layoutGroupId={pres.id}
            enableVideo
            creativeBrief={pres.creative_brief}
          />

          {!fullscreen && (
            <Link to="/" className="absolute bottom-3 right-3 text-[10px] bg-black/50 text-white px-2 py-1 rounded-full backdrop-blur hover:bg-black/70 flex items-center gap-1 z-10">
              <Sparkles className="h-3 w-3" /> Criado com SlideAI
            </Link>
          )}
        </div>

        {/* Nav arrows */}
        <button type="button" onClick={prev} disabled={idx === 0} aria-label="Slide anterior" title="Slide anterior (←)"
          className={`absolute left-2 md:left-6 top-1/2 -translate-y-1/2 h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 hover:bg-black/60 disabled:opacity-30 flex items-center justify-center transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${hideUI ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
          <ChevronLeft className="h-5 w-5 md:h-6 md:w-6" aria-hidden />
        </button>
        <button type="button" onClick={next} disabled={idx === slides.length - 1} aria-label="Próximo slide" title="Próximo slide (→)"
          className={`absolute right-2 md:right-6 top-1/2 -translate-y-1/2 h-11 w-11 md:h-12 md:w-12 rounded-full bg-black/40 hover:bg-black/60 disabled:opacity-30 flex items-center justify-center transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${hideUI ? "opacity-0 pointer-events-none" : "opacity-100"}`}>
          <ChevronRight className="h-5 w-5 md:h-6 md:w-6" aria-hidden />
        </button>
      </main>

      {/* Cinematic HUD — Progress Tracker global com glow + ato narrativo */}
      <CinematicHUD
        total={slides.length}
        current={idx}
        onJump={setIdx}
        hidden={hideUI}
        accent={dynamicTheme?.accent ?? "#A855F7"}
        acts={slides.map((s, i) => ((s as any).content?.narrative_act as NarrativeAct) ?? actForSlide(i, slides.length, s.slide_type)) as NarrativeAct[]}
      />
      {fullscreen && !hideUI && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 text-[10px] uppercase tracking-[0.3em] text-white/40 pointer-events-none">
          ESC para sair
        </div>
      )}
      {/* Hidden print-only deck — every slide becomes a printable A4-landscape page */}
      {printDeck && (
        <div className="print-deck hidden print:block">
          {/* Sem data-no-print: a regra [data-no-print] do index.css esconde o
              elemento na impressão qualquer que seja o valor (o deck saía em
              branco). Na impressão só este deck aparece (.slide-viewer no
              index.css); animações pulam para o estado final. */}
          <MotionConfig skipAnimations>
          {slides.map((s, i) => (
            <div key={s.id} className="print-slide" style={{ width: 1920, height: 1080 }}>
              <SlideRenderer
                slide={s as any}
                themeId={pres.theme}
                fontId={pres.font_style}
                // Tema da apresentação (antes só o legado em slides[].content, e
                // decks novos saíam impressos com o tema padrão).
                dynamicTheme={dynamicTheme}
                creativeBrief={pres.creative_brief}
                index={i}
                noAnimate
              />
            </div>
          ))}
          </MotionConfig>
        </div>
      )}
    </div>
  );
};

/** Popover compacto para consultar falas/notas do slide atual durante a apresentação. */
const PresenterNotesPopover = ({
  slide,
  slideIndex = 0,
  presentersNames,
  floating,
}: {
  slide?: SlideRow;
  slideIndex?: number;
  presentersNames: string[];
  floating?: boolean;
}) => {
  // Fallback: quando presenters_data vem vazio (apresentações antigas ou IA
  // que não preencheu), derivamos a fala do conteúdo real do slide.
  const presenters = useMemo(
    () => ensurePresenterSpeeches(slide as any, presentersNames, slideIndex) as PresenterEntry[],
    [slide, presentersNames, slideIndex],
  );

  // Aba ativa por ÍNDICE (estável entre slides). O índice do apresentador
  // que de fato fala neste slide; se ninguém fala, mantém o primeiro.
  const activeIndex = useMemo(() => {
    const idx = presenters.findIndex((p) => (p.exact_speech || "").trim().length > 0);
    return idx >= 0 ? idx : 0;
  }, [presenters]);
  const [tab, setTab] = useState<string>(String(activeIndex));
  // Reseta sempre que o slide muda (mesmo se o índice continuar igual).
  useEffect(() => { setTab(String(activeIndex)); }, [activeIndex, slide?.id]);

  const triggerCls = floating
    ? "h-10 w-10 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur border border-white/15 text-white flex items-center justify-center shadow-elegant"
    : "";

  return (
    <Popover>
      <PopoverTrigger asChild>
        {floating ? (
          <button type="button" className={triggerCls} title="Consultar falas e notas" aria-label="Consultar falas e notas">
            <Users className="h-4 w-4" aria-hidden />
          </button>
        ) : (
          <Button variant="ghost" size="sm" className="text-white hover:bg-white/10" title="Consultar falas e notas" aria-label="Consultar falas e notas">
            <Users className="h-4 w-4" />
            <span className="hidden md:inline ml-1">Falas</span>
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent className="w-[calc(100vw-1.5rem)] sm:w-[380px] p-0" align="end">
        <div className="px-3 py-2 border-b border-border flex items-center justify-between">
          <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Users className="h-3.5 w-3.5 text-primary" /> Falas & Notas
          </span>
          <span className="text-[10px] text-muted-foreground">
            Slide {(slide?.position ?? 0) + 1}
          </span>
        </div>
        {presenters.length === 0 ? (
          <div className="p-4 text-xs text-muted-foreground text-center">
            Nenhuma fala registrada para este slide.
          </div>
        ) : (
          <Tabs value={tab} onValueChange={setTab} className="flex flex-col">
            <TabsList
              className="mx-2 mt-2 grid"
              style={{ gridTemplateColumns: `repeat(${presenters.length}, minmax(0, 1fr))` }}
            >
              {presenters.map((p, i) => {
                const speaks = (p.exact_speech || "").trim().length > 0;
                return (
                  <TabsTrigger key={i} value={String(i)} className="text-[11px] truncate gap-1">
                    <span className="opacity-60">{i + 1}.</span> {p.name || "Apresentador"}
                    {speaks && <span className="h-1.5 w-1.5 rounded-full bg-primary inline-block" />}
                  </TabsTrigger>
                );
              })}
            </TabsList>
            <ScrollArea className="max-h-[60vh]">
              {presenters.map((p, i) => (
                <TabsContent key={i} value={String(i)} className="px-3 py-3 space-y-3 mt-0">
                  {p.transition_anchor && (
                    <div className="text-[11px] italic text-muted-foreground border-l-2 border-primary/40 pl-2">
                      ↪ {p.transition_anchor}
                    </div>
                  )}
                  {p.exact_speech && (
                    <div className="space-y-1">
                      <div className="text-[10px] uppercase tracking-wide text-primary font-semibold">🎤 Fala exata</div>
                      <p className="text-sm leading-relaxed font-medium whitespace-pre-wrap bg-muted/40 rounded-md p-2">
                        {p.exact_speech}
                      </p>
                    </div>
                  )}
                  {p.technical_notes && (
                    <div className="space-y-1">
                      <div className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">📚 Nota técnica</div>
                      <p className="text-xs leading-relaxed whitespace-pre-wrap text-muted-foreground">
                        {p.technical_notes}
                      </p>
                    </div>
                  )}
                  {!p.exact_speech && !p.technical_notes && !p.transition_anchor && (
                    <div className="text-xs text-muted-foreground text-center py-4">
                      Nenhuma anotação para {p.name}.
                    </div>
                  )}
                </TabsContent>
              ))}
            </ScrollArea>
          </Tabs>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default SlideViewer;
