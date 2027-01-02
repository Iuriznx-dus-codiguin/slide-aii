// Painel "Visual" do Editor (motor v2): troca o comando entre os compatíveis
// com os itens atuais, edita os itens, regenera a imagem e muda fundo e
// preset de movimento. Tudo escreve em `content` (visual/background/motion/
// asset), com merge sobre o valor anterior — o mesmo contrato do chat-editor.
// Nos slides com marca de modelo de design só aparecem os diagramas que eles
// desenham; fundo, movimento e foto não pertencem ao diagrama.
import { useMemo } from "react";
import { ImagePlus, List, Shapes, Trash2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { ThemeColors } from "@/lib/slugify";
import { DIAGRAM_LABELS } from "@/lib/pageLabels";
import { itemFromBullet } from "@/lib/visualItems";
import { DECK_DIAGRAMS, type DeckDiagram } from "../../../supabase/functions/_shared/arrangement.ts";
import { itemLine } from "../../../supabase/functions/_shared/deckContent.ts";
import { readDesign } from "../../../supabase/functions/_shared/designModel.ts";
import { checkCommand, compatibleCommands, type SceneVisual, type VisualItem } from "../../../supabase/functions/_shared/visualBlock.ts";
import { getCommand, needsMedia, type VisualCommandSpec } from "../../../supabase/functions/_shared/visualCommands.ts";
import { MOTION_PRESETS, MOTION_PRESET_LABELS } from "../../../supabase/functions/_shared/motionPresets.ts";
import { BACKGROUND_KINDS, SCENE_ENGINE_VERSION } from "../../../supabase/functions/_shared/sceneMedia.ts";
import { aiAssetFor, photoAssetFor, type AssetContext } from "../../../supabase/functions/_shared/sceneResolver.ts";
import { isDomain } from "../../../supabase/functions/_shared/sceneCatalog.ts";
import { IconSelect, RowList } from "./fields";

const BACKGROUND_LABELS: Record<string, string> = {
  solid: "Sólido",
  "gradient-mesh": "Gradient mesh",
  aurora: "Aurora (blobs)",
  grain: "Grão editorial",
  grid: "Grade geométrica",
  "photo-duotone": "Foto em duotone",
  spotlight: "Palco com spotlight",
};

const STATUS_LABEL: Record<string, string> = {
  pending: "gerando…",
  ready: "pronta",
  failed: "falhou — usando o desenho nativo",
};

interface Props {
  slide: { id: string; slide_type: string; layout_template: string; content: any };
  theme: ThemeColors;
  brief?: { visual_style?: string; domain?: string } | null;
  onContentChange: (patch: Record<string, unknown>) => void;
  onLayoutChange: (layout: string) => void;
  /** O Editor recoloca o ativo do slide na fila de resolução. */
  onRequestMedia: () => void;
}

/** Campo esvaziado sai do item (o rótulo continua, vazio). */
function tidy(item: VisualItem): VisualItem {
  const next = Object.fromEntries(Object.entries(item).filter(([, v]) => v !== "" && v !== undefined && !(typeof v === "number" && !Number.isFinite(v)))) as unknown as VisualItem;
  next.label ??= "";
  return next;
}

export const VisualPanel = ({ slide, theme, brief, onContentChange, onLayoutChange, onRequestMedia }: Props) => {
  const c = slide.content ?? {};
  const visual: SceneVisual | undefined = c.visual;
  const spec = visual ? getCommand(visual.command) : undefined;
  const deck = !!readDesign(c);
  const compatible = useMemo(
    () => (visual ? compatibleCommands(visual).filter((s) => !deck || (DECK_DIAGRAMS as readonly string[]).includes(s.id)) : []),
    [visual, deck],
  );
  const check = visual && spec ? checkCommand(spec, visual) : null;

  const briefDomain = brief?.domain;
  const assetCtx: AssetContext = {
    palette: { bg: theme.bg, text: theme.text, accent: theme.accent, accent2: theme.accent2 },
    style: brief?.visual_style,
    domain: isDomain(briefDomain) ? briefDomain : undefined,
    budgetMode: "balanced",
    fallbackSubject: c.headline ?? "",
  };

  const setVisual = (next: SceneVisual, extra: Record<string, unknown> = {}) =>
    onContentChange({ engine_version: SCENE_ENGINE_VERSION, visual: next, ...extra });

  const requestMedia = (next: SceneVisual) => {
    const s = getCommand(next.command);
    if (!s) return;
    const asset = s.photoEligible
      ? photoAssetFor(s, next, assetCtx, c.image_query || next.subject || c.headline || "", true)
      : aiAssetFor(s, next, assetCtx, slide.layout_template);
    setVisual({ ...next, render_mode: undefined }, { asset, image_url: null });
    onRequestMedia();
  };

  const changeCommand = (id: string) => {
    if (!visual) return;
    const s = getCommand(id);
    if (!s) return;
    if (deck) return setVisual({ ...visual, command: id, render_mode: "native" }, { motion: { preset: s.motion } });
    const next: SceneVisual = { ...visual, command: id, render_mode: undefined };
    if (!s.layouts.includes(slide.layout_template as never)) onLayoutChange(s.layouts[0]);
    if (needsMedia(s) && !c.image_url) {
      requestMedia(next);
    } else {
      setVisual(next, { motion: { preset: s.motion }, ...(needsMedia(s) ? {} : { asset: undefined }) });
    }
  };

  const updateItems = (items: VisualItem[]) => visual && setVisual({ ...visual, items: items.map(tidy) });

  if (!visual || !spec) {
    const bullets: string[] = Array.isArray(c.bullets) ? c.bullets : [];
    return (
      <div className="space-y-3">
        <p className="text-xs text-muted-foreground leading-relaxed">
          Este slide não tem bloco visual. Transforme os bullets em um diagrama nativo (editável, animado e sem custo de IA).
        </p>
        <Button
          variant="outline" size="sm" className="w-full"
          onClick={() => {
            const items = bullets.length ? bullets.slice(0, 6).map(itemFromBullet) : [{ label: "Etapa 1" }, { label: "Etapa 2" }, { label: "Etapa 3" }];
            const command = items.length >= 3 ? "PROCESS_FLOW" : "SEQUENCE";
            onContentChange({
              engine_version: SCENE_ENGINE_VERSION,
              visual: { intent: "EXPLAIN", command, items },
              bullets: undefined,
              motion: { preset: "connect-draw" },
              background: c.background ?? { kind: "grid", intensity: 0.3 },
            });
            onLayoutChange("visual-hero");
          }}
        >
          <Shapes className="h-4 w-4" /> Adicionar bloco visual
        </Button>
      </div>
    );
  }

  const media = !deck && spec.renderMode !== "native";
  const graph = spec.itemShape === "graph";
  const rows = spec.id === "BEFORE_AFTER";
  const grouped = spec.id === "WORKFLOW" || spec.id === "FEATURE_COMPARISON" || graph;
  const status: string | undefined = c.asset?.status;
  const nameOf = (s: VisualCommandSpec) => deck
    ? DIAGRAM_LABELS[s.id as DeckDiagram] ?? s.id
    : `${s.id.replace(/_/g, " ").toLowerCase()} · ${s.renderMode === "native" ? "nativo" : s.renderMode === "hybrid" ? "híbrido" : "imagem"}`;

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="visual-command" className="text-xs">{deck ? "Diagrama" : "Comando visual"}</Label>
        <Select value={visual.command} onValueChange={changeCommand}>
          <SelectTrigger id="visual-command"><SelectValue /></SelectTrigger>
          <SelectContent>
            {[spec, ...compatible.filter((s) => s.id !== spec.id)].map((s) => (
              <SelectItem key={s.id} value={s.id}>{nameOf(s)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!deck && <p className="text-[11px] text-muted-foreground">{spec.contract}</p>}
        {check && !check.ok && <p className="text-[11px] text-amber-500">Atenção: {check.reason}.</p>}
      </div>

      {(spec.requires?.subject || media || spec.component === "ConceptMap" || spec.component === "CycleDiagram") && (
        <div className="space-y-1.5">
          <Label htmlFor="visual-subject" className="text-xs">Assunto (objeto, cena ou conceito central)</Label>
          <Input id="visual-subject" value={visual.subject ?? ""} onChange={(e) => setVisual({ ...visual, subject: e.target.value || undefined })} />
        </div>
      )}

      <RowList<VisualItem>
        label="Itens" unit="item" items={visual.items} max={spec.maxItems} room={spec.maxItems + (graph ? spec.maxItems : 0)}
        onChange={updateItems}
        create={(n) => ({ label: `Item ${n}` })}
        main={(item, set, name) => <Input className="h-8 text-base" aria-label={`Rótulo do ${name}`} value={item.label} placeholder="Rótulo" onChange={(e) => set({ label: e.target.value })} />}
      >
        {(item, set, name) => (
          <>
            <Textarea className="text-base md:text-xs min-h-[44px]" rows={2} aria-label={`Detalhe do ${name}`} value={item.detail ?? ""} placeholder="Detalhe" onChange={(e) => set({ detail: e.target.value })} />
            <div className="grid grid-cols-2 gap-1.5">
              <Input
                className="h-8 text-base" type="number" placeholder="Valor" aria-label={`Valor do ${name}`}
                value={item.value ?? ""}
                onChange={(e) => set({ value: e.target.value === "" ? undefined : Number(e.target.value) })}
              />
              <IconSelect label={`Ícone do ${name}`} value={item.icon} onChange={(icon) => set({ icon })} />
              {grouped && (
                <Input className="h-8 text-base col-span-2" aria-label={`Grupo do ${name}`} placeholder={graph ? "Camada (group)" : "Grupo / lado"} value={item.group ?? ""} onChange={(e) => set({ group: e.target.value })} />
              )}
              {(graph || rows) && (
                <>
                  <Input className="h-8 text-base" aria-label={`Início do ${name}`} placeholder={rows ? "Antes (from)" : "De (from)"} value={item.from ?? ""} onChange={(e) => set({ from: e.target.value })} />
                  <Input className="h-8 text-base" aria-label={`Fim do ${name}`} placeholder={rows ? "Depois (to)" : "Para (to)"} value={item.to ?? ""} onChange={(e) => set({ to: e.target.value })} />
                </>
              )}
            </div>
          </>
        )}
      </RowList>

      {media && (
        <div className="space-y-1.5 rounded-lg border border-border p-2">
          <Label className="text-xs">Imagem do visual</Label>
          <p className="text-[11px] text-muted-foreground">
            {visual.render_mode === "native" ? "Desenho nativo (sem imagem)." : status ? `Status: ${STATUS_LABEL[status] ?? status}.` : c.image_url ? "Imagem pronta." : "Sem imagem."}
          </p>
          <div className="flex gap-1.5">
            <Button size="sm" variant="outline" className="flex-1" onClick={() => requestMedia(visual)} disabled={status === "pending"}>
              <ImagePlus className="h-3.5 w-3.5" /> {c.image_url ? "Gerar de novo" : "Gerar imagem"}
            </Button>
            {spec.nativeComponent && visual.render_mode !== "native" && (
              <Button size="sm" variant="ghost" onClick={() => setVisual({ ...visual, render_mode: "native" }, { asset: undefined })}>
                <Wand2 className="h-3.5 w-3.5" /> Nativo
              </Button>
            )}
          </div>
        </div>
      )}

      {!deck && <div className="space-y-1.5">
        <Label className="text-xs">Nota do visual</Label>
        <Input value={visual.annotation ?? ""} onChange={(e) => setVisual({ ...visual, annotation: e.target.value || undefined })} placeholder="Fonte, legenda curta…" />
      </div>}

      {!deck && <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1.5">
          <Label className="text-xs">Fundo</Label>
          <Select value={c.background?.kind ?? "solid"} onValueChange={(v) => onContentChange({ background: { kind: v, intensity: c.background?.intensity ?? 0.32 } })}>
            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {BACKGROUND_KINDS.map((k) => <SelectItem key={k} value={k}>{BACKGROUND_LABELS[k] ?? k}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs">Movimento</Label>
          <Select value={c.motion?.preset ?? spec.motion} onValueChange={(v) => onContentChange({ motion: { ...(c.motion ?? {}), preset: v } })}>
            <SelectTrigger className="h-9 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {MOTION_PRESETS.map((m) => <SelectItem key={m} value={m}>{MOTION_PRESET_LABELS[m]}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>}

      <Button
        variant={deck ? "outline" : "ghost"} size="sm" className={`w-full ${deck ? "" : "text-destructive"}`}
        onClick={() => {
          onContentChange({
            visual: undefined,
            ...(deck ? {} : { asset: undefined }),
            bullets: deck
              ? [...(c.bullets ?? []), ...visual.items.map(itemLine)]
              : visual.items.filter((it) => !(it.from && it.to)).map((it) => (it.detail ? `${it.label}: ${it.detail}` : it.label)),
          });
          onLayoutChange("title-content");
        }}
      >
        {deck ? <><List className="h-4 w-4" /> Transformar em lista</> : <><Trash2 className="h-4 w-4" /> Remover bloco visual</>}
      </Button>
    </div>
  );
};
