// Painéis do editor para os slides com marca de modelo de design: modelo de
// página, o bloco do slide (diagrama, gráfico, indicadores ou cartões), recado,
// fonte, referências e galeria. Os slides de apresentações antigas não passam
// por aqui.
import { useMemo, useState, type ComponentProps, type ReactNode } from "react";
import { ImageIcon, List, Video } from "lucide-react";
import { toast } from "sonner";
import { SlideRendererWithChoreo } from "@/components/SlideRendererWithChoreo";
import type { SlideData } from "@/components/SlideRenderer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { CHART_LABELS, pageLabels } from "@/lib/pageLabels";
import { fetchSlideImage, fetchSlideVideo } from "@/lib/slideImage";
import { itemFromBullet } from "@/lib/visualItems";
import { photosOf, sceneOf, shapeOf, splitBullet, videoOf } from "../../../supabase/functions/_shared/arrangement.ts";
import { chartToBullets, type ChartSpec, type ChartType } from "../../../supabase/functions/_shared/chartSpec.ts";
import { cardLine, MAX_CARDS, MAX_METRICS, MAX_PHOTOS, metricLine } from "../../../supabase/functions/_shared/deckContent.ts";
import type { CardItem, DeckFields, GalleryPhoto, Metric } from "../../../supabase/functions/_shared/deckFields.ts";
import { pageKey, pageOptions, videoLayout } from "../../../supabase/functions/_shared/layoutPicker.ts";
import { SCENE_ENGINE_VERSION } from "../../../supabase/functions/_shared/sceneMedia.ts";
import { identityOf } from "../../../supabase/functions/_shared/typeIdentity.ts";
import { IconSelect, LinesField, NumberInput, RowList, TextField } from "./fields";

type Content = SlideData["content"] & DeckFields;
interface DeckSlideRow { slide_type: string; layout_template: string; content: Content }
type Patch = Partial<Record<keyof Content, unknown>>;
/** Muda o conteúdo e, se vier, o modelo de página; a função recebe o conteúdo do momento. */
type Change = (patch: Patch | ((c: Content) => Patch), layout?: string) => void;
interface PanelProps { slide: DeckSlideRow; change: Change }

const isCover = (slide: DeckSlideRow) => sceneOf(shapeOf(slide)) === "cover";

// ── Modelo de página ─────────────────────────────────────────────────

type Look = Omit<ComponentProps<typeof SlideRendererWithChoreo>, "slide" | "noAnimate">;

/** O próprio slide desenhado em cada modelo de página que o conteúdo comporta. */
export function PagePicker({ slide, change, look }: PanelProps & { look: Look }) {
  const options = useMemo(() => pageOptions(shapeOf(slide)), [slide]);
  const labels = pageLabels(options.map((o) => o.arrangement));
  const now = pageKey(shapeOf(slide));
  return (
    <fieldset className="space-y-2">
      <legend className="text-xs font-medium">Modelo da página</legend>
      <div className="grid grid-cols-2 gap-2">
        {options.map(({ layout, patch, arrangement: { key } }, i) => (
          <label key={key} className="cursor-pointer space-y-1">
            <input type="radio" name="page-model" className="peer sr-only" aria-label={labels[i]} checked={key === now} onChange={() => change(patch, layout)} />
            <span aria-hidden className="relative block aspect-video overflow-hidden rounded-md ring-1 ring-border transition-shadow hover:ring-muted-foreground/60 peer-checked:ring-2 peer-checked:ring-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring">
              <SlideRendererWithChoreo {...look} noAnimate slide={{ ...slide, layout_template: layout, content: { ...slide.content, ...patch } } as SlideData} />
            </span>
            <span aria-hidden className="block text-[11px] leading-tight text-muted-foreground">{labels[i]}</span>
          </label>
        ))}
      </div>
      {options.length === 1 && <p className="text-[11px] text-muted-foreground">Este conteúdo tem um modelo só. Sem a foto ou sem o bloco visual aparecem outros.</p>}
    </fieldset>
  );
}

// ── Bloco do slide ───────────────────────────────────────────────────

const STARTERS: { name: string; layout: string; create: (bullets: string[]) => Patch }[] = [
  { name: "Diagrama", layout: "visual-hero", create: (b) => ({
    engine_version: SCENE_ENGINE_VERSION,
    motion: { preset: "connect-draw" },
    visual: { intent: "EXPLAIN", render_mode: "native", command: b.length === 2 ? "SEQUENCE" : "PROCESS_FLOW", items: b.length ? b.map(itemFromBullet) : [1, 2, 3].map((n) => ({ label: `Etapa ${n}` })) },
  }) },
  { name: "Cartões", layout: "cards", create: (b) => ({ cards: b.length ? b.map(splitBullet) : [1, 2, 3].map((n) => ({ label: `Cartão ${n}` })) }) },
  { name: "Indicadores", layout: "metrics", create: () => ({ metrics: [1, 2, 3].map((n) => ({ value: "0", label: `Indicador ${n}` })) }) },
  { name: "Gráfico", layout: "data-chart", create: () => ({ chart: { type: "bar", labels: ["Item 1", "Item 2", "Item 3"], values: [1, 2, 3] } }) },
];

interface Point { label: string; value: number }

function ChartFields({ chart, change }: { chart: ChartSpec; change: Change }) {
  const set = (patch: Partial<ChartSpec>) => change({ chart: { ...chart, ...patch } });
  const points: Point[] = chart.labels.map((label, i) => ({ label, value: Number(chart.values[i]) || 0 }));
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="deck-chart-type" className="text-xs">Tipo de gráfico</Label>
        <Select value={chart.type} onValueChange={(v) => set({ type: v as ChartType })}>
          <SelectTrigger id="deck-chart-type"><SelectValue /></SelectTrigger>
          <SelectContent>{Object.entries(CHART_LABELS).map(([id, name]) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <RowList label="Valores" unit="valor" items={points} max={12}
        onChange={(next) => set({ labels: next.map((p) => p.label), values: next.map((p) => p.value) })}
        create={(n) => ({ label: `Item ${n}`, value: 0 })}
        main={(p, edit, name) => (
          <>
            <Input className="h-8 px-2 text-base" aria-label={`Nome do ${name}`} value={p.label} onChange={(e) => edit({ label: e.target.value })} />
            <NumberInput label={`Número do ${name}`} value={p.value} onChange={(value) => edit({ value })} />
          </>
        )} />
      <TextField id="deck-chart-unit" label="Unidade" value={chart.unit} placeholder="%, R$, kg…" onChange={(unit) => set({ unit })} />
      <TextField id="deck-chart-source" label="Fonte dos números" value={chart.source} placeholder="Instituto e ano" onChange={(source) => set({ source })} />
    </div>
  );
}

/** Editor do bloco que ocupa o miolo do slide, ou os botões para criar um. */
export function DeckBlock({ slide, change, diagram }: PanelProps & { /** Painel do diagrama. */ diagram: ReactNode }) {
  const c = slide.content;
  const toList = (field: "chart" | "metrics" | "cards", lines: string[]) => (
    <Button variant="outline" size="sm" className="w-full"
      onClick={() => change((now) => ({ [field]: undefined, bullets: [...(now.bullets ?? []), ...lines] }), "title-content")}>
      <List className="h-4 w-4" /> Transformar em lista
    </Button>
  );
  if (isCover(slide)) return <p className="text-xs leading-relaxed text-muted-foreground">A capa mostra só o título, o apoio e a foto. Para mudar o desenho dela, use a aba Layout.</p>;
  if (c.visual) return <>{diagram}</>;
  if (c.chart) return (
    <div className="space-y-4">
      <ChartFields chart={c.chart as ChartSpec} change={change} />
      {toList("chart", chartToBullets(c.chart as ChartSpec))}
    </div>
  );
  if (c.metrics?.length) return (
    <div className="space-y-4">
      <RowList<Metric> label="Indicadores" unit="indicador" items={c.metrics} max={MAX_METRICS} onChange={(metrics) => change({ metrics })}
        create={(n) => ({ value: "0", label: `Indicador ${n}` })}
        main={(m, edit, name) => <Input className="h-8 text-base" aria-label={`Número do ${name}`} value={m.value} onChange={(e) => edit({ value: e.target.value })} />}>
        {(m, edit, name) => <Input className="h-8 text-base md:text-xs" aria-label={`Descrição do ${name}`} value={m.label} onChange={(e) => edit({ label: e.target.value })} />}
      </RowList>
      {toList("metrics", c.metrics.map(metricLine))}
    </div>
  );
  if (c.cards?.length) return (
    <div className="space-y-4">
      <RowList<CardItem> label="Cartões" unit="cartão" items={c.cards} max={MAX_CARDS} onChange={(cards) => change({ cards })}
        create={(n) => ({ label: `Cartão ${n}` })}
        main={(card, edit, name) => <Input className="h-8 text-base" aria-label={`Título do ${name}`} value={card.label} onChange={(e) => edit({ label: e.target.value })} />}>
        {(card, edit, name) => (
          <>
            <Textarea className="min-h-[44px] text-base md:text-xs" rows={2} aria-label={`Texto do ${name}`} value={card.detail ?? ""} onChange={(e) => edit({ detail: e.target.value || undefined })} />
            <IconSelect label={`Ícone do ${name}`} value={card.icon} onChange={(icon) => edit({ icon })} />
          </>
        )}
      </RowList>
      {toList("cards", c.cards.map(cardLine))}
    </div>
  );
  return (
    <div className="space-y-3">
      <p className="text-xs leading-relaxed text-muted-foreground">Este slide não tem bloco visual. Escolha um: os tópicos viram os itens do diagrama ou dos cartões.</p>
      <div className="grid grid-cols-2 gap-2">
        {STARTERS.map(({ name, layout, create }) => (
          <Button key={name} variant="outline" size="sm" onClick={() => change((now) => {
            const bullets = now.bullets ?? [];
            const used = name === "Diagrama" || name === "Cartões" ? bullets.slice(0, MAX_CARDS) : [];
            return { ...create(used.length > 1 ? used : []), ...(used.length > 1 ? { bullets: bullets.slice(used.length) } : {}) };
          }, layout)}>{name}</Button>
        ))}
      </div>
    </div>
  );
}

// ── Textos de apoio ──────────────────────────────────────────────────

/** Recado, fonte e referências (as referências, só no último slide). */
export function DeckTexts({ slide, change, last }: PanelProps & { last: boolean }) {
  const c = slide.content;
  if (isCover(slide)) return null;
  const aside = c.design ? identityOf(c.design.identity).aside[c.design.lang ?? "pt"] : "";
  return (
    <>
      <TextField id="deck-aside" label={`Recado: ${aside}`} rows={2} value={c.aside} onChange={(v) => change({ aside: v })} />
      <TextField id="deck-source" label="Fonte" value={c.source} placeholder="Instituto e ano" onChange={(v) => change({ source: v })} />
      {(last || !!c.references?.length) && (
        <LinesField id="deck-references" label="Referências (uma por linha)" rows={4} value={c.references ?? []} onChange={(references) => change({ references })} />
      )}
    </>
  );
}

// ── Vídeo ────────────────────────────────────────────────────────────

/** Vídeo no lugar da foto principal; a capa dele fica como imagem do slide. */
export function DeckVideo({ slide, change }: PanelProps) {
  const c = slide.content;
  const [busy, setBusy] = useState(false);
  const video = videoOf(c);
  if (video) {
    return (
      <div className="space-y-2">
        <video src={video.url} poster={video.poster} controls muted loop playsInline preload="none" className="aspect-video w-full rounded-lg object-cover" />
        <p className="text-[11px] text-muted-foreground">Toca ao apresentar no computador. No celular, no PDF e no PowerPoint aparece a imagem.</p>
        <Button variant="outline" size="sm" className="w-full" onClick={() => change({ video: null })}>
          <ImageIcon className="h-4 w-4" /> Usar só a imagem
        </Button>
      </div>
    );
  }
  const query = c.image_query?.trim();
  const search = async () => {
    setBusy(true);
    const found = await fetchSlideVideo(query!);
    setBusy(false);
    if (!found) { toast.error("Não encontramos um vídeo para esse termo."); return; }
    const patch = { image_url: found.poster, video: found, asset: null };
    change(patch, videoLayout(shapeOf(slide), { ...c, ...patch }));
  };
  return (
    <Button variant="outline" size="sm" className="w-full" disabled={!query || busy} onClick={search}>
      <Video className="h-4 w-4" /> {busy ? "Buscando…" : "Buscar vídeo"}
    </Button>
  );
}

// ── Galeria ──────────────────────────────────────────────────────────

/** Fotos da galeria. `taken` são as que o resto da apresentação já usa. */
export function DeckGallery({ slide, change, taken }: PanelProps & { taken: string[] }) {
  const c = slide.content;
  const [busy, setBusy] = useState<string | null>(null);
  const gallery = c.gallery ?? [];
  const count = photosOf(c).length;
  // Com um bloco, número ou citação, o slide mostra uma foto só.
  const alone = !c.visual && !c.chart && !c.metrics?.length && !c.cards?.length && !c.stat_value && !c.quote_text;
  if (isCover(slide) || (!gallery.length && (!count || !alone))) return null;

  const search = async (query: string) => {
    setBusy(query);
    const url = await fetchSlideImage({ query, image_strategy: "pexels", avoidUrls: taken });
    setBusy(null);
    if (!url) { toast.error("Não foi possível buscar a imagem."); return; }
    // A linha pode ter mudado de lugar enquanto a foto vinha.
    change((now) => ({ gallery: (now.gallery ?? []).map((g) => (g.image_query === query ? { ...g, image_url: url, asset: undefined } : g)) }));
  };
  return (
    <RowList<GalleryPhoto> label="Fotos da galeria" unit="foto" items={gallery} max={MAX_PHOTOS} room={MAX_PHOTOS - (c.image_url ? 1 : 0)}
      onChange={(next) => change({ gallery: next.length ? next : undefined })}
      create={() => ({ image_query: "", image_url: null })}
      main={(g, edit, name) => <Input className="h-8 text-base" aria-label={`Busca da ${name}`} placeholder="ex: school garden" value={g.image_query} onChange={(e) => edit({ image_query: e.target.value })} />}>
      {(g, edit, name) => (
        <>
          {g.image_url && <img src={g.image_url} alt="" className="aspect-video w-full rounded-md object-cover" />}
          <Input className="h-8 text-base md:text-xs" aria-label={`Legenda da ${name}`} placeholder="Legenda" value={g.caption ?? ""} onChange={(e) => edit({ caption: e.target.value || undefined })} />
          <Button variant="outline" size="sm" className="w-full" disabled={!g.image_query.trim() || busy !== null} onClick={() => search(g.image_query)}>
            <ImageIcon className="h-4 w-4" /> {busy === g.image_query ? "Buscando…" : g.image_url ? "Trocar foto" : "Buscar foto"}
          </Button>
        </>
      )}
    </RowList>
  );
}
