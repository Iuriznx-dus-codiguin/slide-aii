// Motor de rasterização dos exports (PDF, PPTX e imagens).
//
// Cada slide é desenhado pelo MESMO SlideRenderer da tela, sem animação, num
// iframe próprio de 1920×1080 (mesma origem) e capturado com html2canvas.
// O iframe resolve três problemas do motor anterior, que desenhava o slide
// fora da tela no documento da página:
//   • vw/vh, media queries e as medições do Quality Gate (FitText, slot
//     medido) valem para uma tela de 1920×1080 em qualquer aparelho — antes,
//     no celular ou numa janela estreita, o slide era medido num viewport e
//     pintado em outro (textos cortados, cartões baixos);
//   • o html2canvas clona o documento inteiro a cada captura: no Editor isso
//     era a interface toda (miniaturas, painéis) por slide; agora só o slide;
//   • uma sessão serve o deck todo: estilos, fontes e imagens carregam uma vez.
//
// Fidelidade (o html2canvas não sabe desenhar tudo o que o navegador desenha):
//   • animações do framer-motion pulam para o estado final (MotionConfig
//     skipAnimations) — elementos que entravam com opacidade 0 ignorando
//     `noAnimate` (número do slide de estatística, foto do layout imagem +
//     texto) saíam invisíveis;
//   • object-fit (cover/contain) vira background-size no clone — o
//     html2canvas esticava as fotos;
//   • as fontes usadas pelo slide são carregadas no iframe, no clone e na
//     página (o canvas desenha com as fontes do documento principal);
//   • efeitos sem suporte usam os fallbacks estáticos (SceneRenderContext).
import html2canvas from "html2canvas";
import { createRoot, type Root } from "react-dom/client";
import { createElement } from "react";
import { MotionConfig } from "framer-motion";
import { SlideRenderer } from "@/components/SlideRenderer";
import { SceneRenderProvider, type SceneRenderOptions } from "@/components/scene/SceneRenderContext";
import { analyzeImage } from "@/lib/imageAnalysis";
import { FONTS, type ThemeColors } from "@/lib/slugify";
import { slideFontsReady } from "@/lib/slideFonts";
import type { CreativeBrief } from "@/lib/creativeBrief";
import { throwIfAborted } from "@/lib/exportFiles";
import { readDesign } from "../../supabase/functions/_shared/designModel.ts";
import { imageUrlsOf } from "../../supabase/functions/_shared/sceneMedia.ts";

export const SLIDE_W = 1920;
export const SLIDE_H = 1080;

export interface RasterSlide {
  id?: string;
  position?: number;
  slide_type: string;
  layout_template: string | null;
  // Coluna JSON livre (slides.content): cada layout lê campos diferentes.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  content: any;
}

/** Aparência do deck: a mesma que a tela usa. */
export interface DeckLook {
  themeId: string;
  fontId: string;
  dynamicTheme?: Partial<ThemeColors> | null;
  creativeBrief?: CreativeBrief | null;
}

/** Trecho de texto com estilo próprio dentro de um bloco. */
export interface TextRun {
  text: string;
  /** Cor CSS resolvida (hex sem "#"). */
  color: string;
  /** 0–1, já multiplicado pela opacidade dos ancestrais. */
  alpha: number;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  /** px no slide de 1920×1080. */
  fontSize: number;
  fontFamily: string;
  letterSpacing: number;
  /** Quebra de linha forçada (<br>) antes deste trecho. */
  breakBefore?: boolean;
}

/** Linha de texto como o navegador quebrou (px no slide de 1920×1080). */
export interface TextLine {
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSize: number;
}

/** Bloco de texto (parágrafo, título, item de lista) medido na tela. */
export interface TextBlock {
  /** Caixa do conteúdo em px (largura do container em que o texto quebrou). */
  x: number;
  y: number;
  w: number;
  h: number;
  align: "left" | "center" | "right" | "justify";
  /** px; 0 = "normal". */
  lineHeight: number;
  /** Trechos com a quebra natural (o PowerPoint quebra as linhas). */
  runs: TextRun[];
  /** Os mesmos trechos com quebra forçada onde o navegador quebrou cada linha. */
  lineRuns: TextRun[];
  lines: TextLine[];
  /** Texto torto: as medidas acima são do texto reto, girado `deg` graus (sentido horário) em torno deste ponto. */
  tilt?: { deg: number; x: number; y: number };
  /** Posição do elemento no slide: a ordem de leitura. */
  order?: number;
}

export interface CaptureOptions {
  /** Multiplicador de 1920×1080. Padrão 1. */
  scale?: number;
  /** Cor de fundo do canvas; null = transparente. */
  background?: string | null;
  /** Mede os blocos de texto (PDF pesquisável, PPTX editável). */
  collectText?: boolean;
  /** Pinta o slide SEM o texto (fica só no que foi medido). */
  hideText?: boolean;
  /** Mexe no clone do slide antes da pintura (as formas que viram objetos no PowerPoint saem dele). */
  prepare?: (root: HTMLElement) => void;
  render?: SceneRenderOptions;
}

export interface SlideCapture {
  canvas: HTMLCanvasElement;
  text: TextBlock[];
}

export interface SlideRasterizer {
  /** Quantos slides a sessão captura ao mesmo tempo. */
  concurrency: number;
  capture(slide: RasterSlide, index: number, opts?: CaptureOptions): Promise<SlideCapture>;
  dispose(): void;
}

// ────────────────────────────────────────────────────────────────
// Utilitários
// ────────────────────────────────────────────────────────────────

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
const frames = async (n: number) => { for (let i = 0; i < n; i++) await nextFrame(); };
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T | undefined> =>
  Promise.race([p, sleep(ms).then(() => undefined)]);

/** Amostra com acentos: garante o subconjunto latin-ext das fontes do Google. */
const FONT_SAMPLE = "AaÁáÃãÇçÉéÍíÓóÕõÚú 0123456789";

/** Primeira família de uma pilha CSS ("'Unbounded', 'Sora', sans-serif" → "Unbounded"). */
export function primaryFamily(stack: string): string {
  const first = (stack || "").split(",")[0]?.trim() ?? "";
  return first.replace(/^['"]|['"]$/g, "") || "Calibri";
}

export function cssColorToHex(color: string): { hex: string; alpha: number } {
  const m = color.match(/rgba?\(([^)]+)\)/i);
  if (!m) {
    const h = color.match(/^#([0-9a-f]{6})/i);
    return { hex: h ? h[1].toUpperCase() : "000000", alpha: 1 };
  }
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).map((v) => v.trim());
  const [r, g, b] = parts.slice(0, 3).map((v) => Math.max(0, Math.min(255, Math.round(parseFloat(v)))));
  const a = parts[3] !== undefined ? (parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3])) : 1;
  const hex = [r, g, b].map((v) => (Number.isFinite(v) ? v : 0).toString(16).padStart(2, "0")).join("").toUpperCase();
  return { hex, alpha: Number.isFinite(a) ? a : 1 };
}

/** URLs de imagem do deck (para baixar e analisar uma vez, em paralelo). */
function deckImageUrls(slides: RasterSlide[]): string[] {
  return [...new Set(slides.flatMap((s) => imageUrlsOf(s?.content)))];
}

function preloadImage(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve();
    img.onerror = () => resolve();
    img.src = url;
  });
}

/** Baixa e analisa as imagens do deck antes do primeiro slide (cache do navegador e da análise). */
export async function preloadDeckImages(slides: RasterSlide[], timeoutMs = 8000): Promise<void> {
  const urls = deckImageUrls(slides);
  if (!urls.length) return;
  await withTimeout(
    Promise.all(urls.map((u) => Promise.all([preloadImage(u), analyzeImage(u).catch(() => null)]))),
    timeoutMs,
  );
}

// ────────────────────────────────────────────────────────────────
// Palco: iframe de 1920×1080 com os estilos do app
// ────────────────────────────────────────────────────────────────

const EXPORT_CSS = `
  html, body { margin: 0 !important; padding: 0 !important; background: transparent !important; overflow: hidden !important; width: ${SLIDE_W}px; height: ${SLIDE_H}px; }
  *, *::before, *::after { animation: none !important; transition: none !important; caret-color: transparent !important; }
  #slide-export-root { position: relative; width: ${SLIDE_W}px; height: ${SLIDE_H}px; overflow: hidden; }
`;

// O html2canvas mede a linha de base de cada fonte no documento PRINCIPAL com
// um <img> 1×1 alinhado ao texto. O preflight do Tailwind deixa todo <img>
// como display:block: a imagem caía para a linha de baixo e o texto inteiro
// saía pintado ~0,4em abaixo do lugar (cortado em cartões com
// overflow:hidden). A regra pega só a imagem de medição do html2canvas.
const H2C_METRICS_IMG = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
function ensureMetricsFix(): void {
  if (document.getElementById("slideai-h2c-metrics")) return;
  const style = document.createElement("style");
  style.id = "slideai-h2c-metrics";
  style.textContent = `img[src="${H2C_METRICS_IMG}"] { display: inline !important; vertical-align: baseline; }`;
  document.head.appendChild(style);
}

async function waitStylesheets(doc: Document, timeoutMs: number): Promise<void> {
  const links = Array.from(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'));
  await withTimeout(Promise.all(links.map((l) => (l.sheet ? Promise.resolve() : new Promise<void>((res) => {
    l.addEventListener("load", () => res(), { once: true });
    l.addEventListener("error", () => res(), { once: true });
  })))), timeoutMs);
}

async function createStage(): Promise<{ frame: HTMLIFrameElement; doc: Document; mount: HTMLDivElement }> {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.setAttribute("tabindex", "-1");
  frame.title = "export";
  frame.style.cssText = `position:fixed;left:-${SLIDE_W * 4}px;top:0;width:${SLIDE_W}px;height:${SLIDE_H}px;border:0;pointer-events:none;z-index:-1;`;
  document.body.appendChild(frame);
  try {
    return await fillStage(frame);
  } catch (e) {
    frame.remove();
    throw e;
  }
}

async function fillStage(frame: HTMLIFrameElement): Promise<{ frame: HTMLIFrameElement; doc: Document; mount: HTMLDivElement }> {
  const doc = frame.contentDocument;
  if (!doc) throw new Error("Não foi possível preparar a exportação neste navegador");
  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"></head><body><div id="slide-export-root"></div></body></html>`);
  doc.close();
  doc.documentElement.lang = document.documentElement.lang || "pt-BR";
  // URLs relativas (imagens, folhas) resolvem como na página.
  const base = doc.createElement("base");
  base.href = document.baseURI;
  doc.head.appendChild(base);
  // Classes do <html> (tema claro/escuro) e todas as folhas do app, inclusive
  // a das fontes dos slides.
  doc.documentElement.className = document.documentElement.className;
  for (const node of Array.from(document.head.querySelectorAll('style, link[rel="stylesheet"]'))) {
    doc.head.appendChild(node.cloneNode(true));
  }
  const style = doc.createElement("style");
  style.textContent = EXPORT_CSS;
  doc.head.appendChild(style);
  await waitStylesheets(doc, 6000);
  return { frame, doc, mount: doc.getElementById("slide-export-root") as HTMLDivElement };
}

// ────────────────────────────────────────────────────────────────
// Espera o slide ficar estável
// ────────────────────────────────────────────────────────────────

async function waitImages(root: HTMLElement, timeoutMs: number): Promise<void> {
  const imgs = Array.from(root.querySelectorAll("img"));
  await withTimeout(Promise.all(imgs.map((img) => (img.complete && img.naturalWidth > 0
    ? img.decode?.().catch(() => undefined) ?? Promise.resolve()
    : new Promise<void>((res) => {
        img.addEventListener("load", () => res(), { once: true });
        img.addEventListener("error", () => res(), { once: true });
      })))), timeoutMs);
  // No clone a imagem ainda pode estar chegando: quem falhou fica anotado aqui.
  for (const img of imgs) if (!img.naturalWidth) img.dataset.broken = "";
}

/** Resolve quando o DOM do slide fica `quietMs` sem mudar (estado assíncrono, medições). */
function waitQuiet(root: HTMLElement, quietMs: number, maxMs: number): Promise<void> {
  return new Promise((resolve) => {
    const win = root.ownerDocument.defaultView ?? window;
    let timer = 0;
    const done = () => { observer.disconnect(); clearTimeout(timer); clearTimeout(cap); resolve(); };
    const observer = new win.MutationObserver(() => { clearTimeout(timer); timer = window.setTimeout(done, quietMs); });
    observer.observe(root, { subtree: true, childList: true, attributes: true, characterData: true });
    timer = window.setTimeout(done, quietMs);
    const cap = window.setTimeout(done, maxMs);
  });
}

/** Fontes ("italic 700 Unbounded") que o texto do slide usa de fato. */
function usedFontSpecs(root: HTMLElement): Set<string> {
  const win = root.ownerDocument.defaultView!;
  const specs = new Set<string>();
  const seen = new Set<Element>();
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || seen.has(el) || !/\S/.test(n.nodeValue ?? "")) continue;
    seen.add(el);
    const cs = win.getComputedStyle(el);
    for (const fam of cs.fontFamily.split(",").slice(0, 2)) {
      const family = fam.trim().replace(/^['"]|['"]$/g, "");
      if (!family || /^(serif|sans-serif|monospace|system-ui|cursive|fantasy|ui-\w+|-apple-system|BlinkMacSystemFont)$/i.test(family)) continue;
      specs.add(`${cs.fontStyle === "italic" ? "italic" : "normal"} ${cs.fontWeight} "${family}"`);
    }
  }
  return specs;
}

async function loadFonts(docs: Document[], specs: Iterable<string>, timeoutMs: number): Promise<void> {
  const loads: Promise<unknown>[] = [];
  for (const spec of specs) {
    for (const d of docs) {
      if (!d.fonts?.load) continue;
      loads.push(d.fonts.load(`${spec.replace(/^(\S+) (\S+) /, "$1 $2 32px ")}`, FONT_SAMPLE).catch(() => []));
    }
  }
  await withTimeout(Promise.all(loads), timeoutMs);
  await withTimeout(Promise.all(docs.map((d) => d.fonts?.ready ?? Promise.resolve())), timeoutMs);
}

/** Pilhas da fonte do deck nos pesos usados pelo renderer. */
function deckFontSpecs(fontId: string): string[] {
  const f = FONTS[fontId] ?? FONTS["modern-sans"];
  const families = [...new Set([primaryFamily(f.family), primaryFamily(f.display ?? f.family)])];
  const specs: string[] = [];
  for (const fam of families) {
    for (const w of [400, 500, 600, 700, 800]) specs.push(`normal ${w} "${fam}"`);
    specs.push(`italic 400 "${fam}"`);
  }
  return specs;
}

// ────────────────────────────────────────────────────────────────
// Ajustes no clone do html2canvas
// ────────────────────────────────────────────────────────────────

/** object-fit não existe no html2canvas: a foto vira fundo com background-size. */
function replaceObjectFit(root: HTMLElement): void {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  for (const img of Array.from(root.querySelectorAll("img"))) {
    const cs = win.getComputedStyle(img);
    const fit = cs.objectFit;
    if (!fit || fit === "fill") continue;
    const src = img.currentSrc || img.src;
    if (!src) continue;
    const div = doc.createElement("div");
    div.className = img.className;
    div.setAttribute("style", img.getAttribute("style") ?? "");
    const s = div.style;
    if (cs.position === "static") s.position = "relative";
    s.display = cs.display === "inline" ? "inline-block" : cs.display;
    s.width = cs.width;
    s.height = cs.height;
    s.backgroundImage = `url("${src.replace(/"/g, '\\"')}")`;
    s.backgroundSize = fit === "none" ? "auto" : fit === "scale-down" ? "contain" : fit;
    s.backgroundPosition = cs.objectPosition || "50% 50%";
    s.backgroundRepeat = "no-repeat";
    img.replaceWith(div);
  }
}

const BLOCK_DISPLAY = /^(block|flex|grid|list-item|table|table-cell|table-caption|flow-root)$/;

/** Ancestral de bloco mais próximo — o container em que o texto quebra linha. */
function blockOf(el: Element, win: Window, root: HTMLElement): HTMLElement {
  let cur: Element | null = el;
  while (cur && cur !== root) {
    // instanceof falharia: o elemento é do iframe, não da página.
    if (cur.namespaceURI === "http://www.w3.org/1999/xhtml" && BLOCK_DISPLAY.test(win.getComputedStyle(cur).display)) return cur as HTMLElement;
    cur = cur.parentElement;
  }
  return root;
}

function cumulativeOpacity(el: Element, win: Window, root: HTMLElement): number {
  let o = 1;
  for (let cur: Element | null = el; cur && cur !== root.parentElement; cur = cur.parentElement) {
    o *= parseFloat(win.getComputedStyle(cur).opacity || "1");
    if (o < 0.02) return 0;
  }
  return o;
}

interface ClipBox { l: number; t: number; r: number; b: number }

/**
 * Área visível de um elemento: interseção das caixas dos ancestrais com
 * overflow diferente de visible (cartões com overflow:hidden, line-clamp).
 * Segue a regra do bloco de contenção: um ancestral não posicionado não corta
 * um descendente absolute cujo bloco de contenção está acima dele.
 */
function clipBoxOf(el: Element, win: Window, root: HTMLElement): ClipBox {
  const rr = root.getBoundingClientRect();
  let box: ClipBox = { l: rr.left, t: rr.top, r: rr.right, b: rr.bottom };
  let escaping: "" | "absolute" | "fixed" = "";
  for (let cur: Element | null = el; cur && cur !== root; cur = cur.parentElement) {
    const cs = win.getComputedStyle(cur);
    if (escaping) {
      const isCb = cs.transform !== "none" || (escaping === "absolute" && cs.position !== "static");
      if (!isCb) continue;
      escaping = "";
    }
    // O próprio pai do texto também corta (o texto é descendente dele).
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
      const r = cur.getBoundingClientRect();
      box = { l: Math.max(box.l, r.left), t: Math.max(box.t, r.top), r: Math.min(box.r, r.right), b: Math.min(box.b, r.bottom) };
    }
    if (cs.position === "absolute" || cs.position === "fixed") escaping = cs.position;
  }
  return box;
}

const insideClip = (r: DOMRect, c: ClipBox) => {
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  return x >= c.l - 1 && x <= c.r + 1 && y >= c.t - 1 && y <= c.b + 1;
};

const applyTransform = (text: string, transform: string): string =>
  transform === "uppercase" ? text.toLocaleUpperCase("pt-BR")
    : transform === "lowercase" ? text.toLocaleLowerCase("pt-BR")
    : transform === "capitalize" ? text.replace(/(^|\s)(\S)/g, (_m, a, b) => a + b.toLocaleUpperCase("pt-BR"))
    : text;

/** Giro que os ancestrais dão ao elemento: graus no sentido horário e quem gira. */
function tiltOf(el: HTMLElement, win: Window, root: HTMLElement): { deg: number; turned: HTMLElement[] } {
  let deg = 0;
  const turned: HTMLElement[] = [];
  for (let cur: HTMLElement | null = el; cur && cur !== root; cur = cur.parentElement) {
    const [, a, b] = /^matrix\(([^,]+),([^,]+)/.exec(win.getComputedStyle(cur).transform) ?? [];
    const own = a ? (Math.atan2(Number(b), Number(a)) * 180) / Math.PI : 0;
    if (Math.abs(own) > 0.2) { deg += own; turned.push(cur); }
  }
  return { deg, turned };
}

/** Centralizado pela caixa (número dentro do círculo), sem text-align. */
function centredByBox(cs: CSSStyleDeclaration): boolean {
  if (cs.display === "flex") return (cs.flexDirection.startsWith("column") ? cs.alignItems : cs.justifyContent) === "center";
  return cs.display === "grid" && cs.justifyItems === "center";
}

/**
 * Mede os blocos de texto HTML do slide. Texto de SVG (eixos de gráfico,
 * rótulos de diagrama) fica no desenho: dezenas de caixinhas soltas só
 * atrapalhariam quem edita.
 */
export function extractTextBlocks(root: HTMLElement): TextBlock[] {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const origin = root.getBoundingClientRect();
  const groups = new Map<HTMLElement, (Text | HTMLBRElement)[]>();
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
    acceptNode: (n) => {
      if (n.nodeType === 1) {
        const el = n as Element;
        if (el.namespaceURI === "http://www.w3.org/2000/svg" || el.tagName === "SCRIPT" || el.tagName === "STYLE") return NodeFilter.FILTER_REJECT;
        return el.tagName === "BR" ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
      // Nós só de espaço também entram: separam palavras em spans
      // (títulos animados palavra a palavra).
      return (n.nodeValue ?? "").length > 0 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    },
  });
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const parent = n.nodeType === 1 ? (n as Element).parentElement : n.parentElement;
    if (!parent) continue;
    const block = blockOf(n.nodeType === 1 ? (n as Element) : parent, win, root);
    const list = groups.get(block) ?? [];
    list.push(n as Text | HTMLBRElement);
    groups.set(block, list);
  }

  type RunStyle = Omit<TextRun, "text" | "breakBefore">;
  const range = doc.createRange();
  const clipCache = new Map<Element, ClipBox>();
  const clipFor = (el: Element) => {
    let c = clipCache.get(el);
    if (!c) { c = clipBoxOf(el, win, root); clipCache.set(el, c); }
    return c;
  };
  const measure = (block: HTMLElement, nodes: (Text | HTMLBRElement)[]): TextBlock | null => {
    const bcs = win.getComputedStyle(block);
    // Escala de transform nos ancestrais (getBoundingClientRect já vem
    // escalado; font-size não): corrige o tamanho que vai para o PowerPoint.
    const layoutW = block.offsetWidth;
    const scaleRaw = layoutW > 0 ? block.getBoundingClientRect().width / layoutW : 1;
    const scale = Number.isFinite(scaleRaw) && Math.abs(scaleRaw - 1) > 0.02 ? scaleRaw : 1;
    const runs: TextRun[] = [];
    const styles: RunStyle[] = [];
    // `glued`: nada separa a palavra da anterior ("90" e "%" em nós vizinhos).
    const words: { text: string; r: DOMRect; fontSize: number; style: number; glued: boolean }[] = [];
    let pendingBreak = false;
    let pendingSpace = false;
    let open = false;
    for (const node of nodes) {
      if (node.nodeType === 1) { pendingBreak = runs.length > 0; pendingSpace = open = false; continue; }
      const textNode = node as Text;
      const raw = textNode.nodeValue ?? "";
      if (!/\S/.test(raw)) { pendingSpace = runs.length > 0; open = false; continue; }
      const touches = open;
      open = !/\s$/.test(raw);
      const el = textNode.parentElement!;
      const cs = win.getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      const alphaFromOpacity = cumulativeOpacity(el, win, root);
      if (alphaFromOpacity <= 0) continue;
      const { hex, alpha } = cssColorToHex(cs.color);
      const decoration = cs.textDecorationLine || "";
      const style: RunStyle = {
        color: hex,
        alpha: alpha * alphaFromOpacity,
        bold: (parseInt(cs.fontWeight, 10) || 400) >= 600,
        italic: cs.fontStyle === "italic",
        underline: decoration.includes("underline"),
        strike: decoration.includes("line-through"),
        fontSize: (parseFloat(cs.fontSize) || 16) * scale,
        fontFamily: primaryFamily(cs.fontFamily),
        letterSpacing: (parseFloat(cs.letterSpacing) || 0) * scale,
      };
      // Palavras com a posição em que o navegador as pintou. As que ficam
      // fora da área visível (cortadas por overflow ou line-clamp) não
      // existem para quem vê a tela: ficam de fora do arquivo também.
      const clip = clipFor(el);
      const visible: string[] = [];
      let clipped = false;
      for (const m of raw.matchAll(/\S+/g)) {
        range.setStart(textNode, m.index!);
        range.setEnd(textNode, m.index! + m[0].length);
        const r = range.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) continue;
        if (!insideClip(r, clip)) { clipped = true; continue; }
        visible.push(m[0]);
        words.push({ text: applyTransform(m[0], cs.textTransform), r, fontSize: style.fontSize, style: styles.length, glued: touches && m.index === 0 });
      }
      if (!visible.length) continue;
      styles.push(style);
      const source = clipped ? visible.join(" ") : raw;
      let text = applyTransform(/^(pre|pre-wrap|break-spaces)$/.test(cs.whiteSpace) ? source : source.replace(/\s+/g, " "), cs.textTransform);
      const prev = runs[runs.length - 1];
      if (pendingSpace && prev && !/\s$/.test(prev.text) && !/^\s/.test(text)) text = ` ${text}`;
      runs.push({ ...style, text, breakBefore: pendingBreak || undefined });
      pendingBreak = false;
      pendingSpace = false;
    }
    if (!runs.length || !words.length) return null;
    // Espaços nas pontas do bloco não fazem parte do texto.
    runs[0].text = runs[0].text.replace(/^\s+/, "");
    runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/, "");

    // Linhas: palavras agrupadas pela altura em que foram pintadas.
    words.sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left);
    const lineWords: (typeof words)[] = [];
    let cur: typeof words = [];
    for (const w of words) {
      const ref = cur[0];
      if (ref && Math.abs(w.r.top - ref.r.top) > Math.min(w.r.height, ref.r.height) * 0.5) { lineWords.push(cur); cur = []; }
      cur.push(w);
    }
    if (cur.length) lineWords.push(cur);
    const spaced = (lw: typeof words, i: number) => (i === 0 || (lw[i].glued && lw[i].r.left - lw[i - 1].r.right < lw[i].fontSize * 0.15) ? "" : " ") + lw[i].text;
    const lines: TextLine[] = lineWords.map((lw) => {
      lw.sort((a, b) => a.r.left - b.r.left);
      const left = Math.min(...lw.map((w) => w.r.left));
      const right = Math.max(...lw.map((w) => w.r.right));
      const top = Math.min(...lw.map((w) => w.r.top));
      const bottom = Math.max(...lw.map((w) => w.r.bottom));
      return {
        text: lw.map((_w, i) => spaced(lw, i)).join(""),
        x: left - origin.left, y: top - origin.top, w: right - left, h: bottom - top,
        fontSize: Math.max(...lw.map((w) => w.fontSize)),
      };
    });

    // Os mesmos trechos, quebrados exatamente onde o navegador quebrou.
    const lineRuns: TextRun[] = [];
    lineWords.forEach((lw, li) => {
      lw.forEach((w, wi) => {
        const last = lineRuns[lineRuns.length - 1];
        if (wi > 0 && last && sameStyle(last, styles[w.style])) {
          last.text += spaced(lw, wi);
        } else {
          lineRuns.push({ ...styles[w.style], text: spaced(lw, wi), breakBefore: li > 0 && wi === 0 ? true : undefined });
        }
      });
    });

    // Caixa: largura do container (onde o texto quebrou), altura do texto.
    const br = block.getBoundingClientRect();
    const padL = parseFloat(bcs.paddingLeft) || 0;
    const padR = parseFloat(bcs.paddingRight) || 0;
    const top = Math.min(...lines.map((l) => l.y));
    const bottom = Math.max(...lines.map((l) => l.y + l.h));
    const textLeft = Math.min(...lines.map((l) => l.x));
    const textRight = Math.max(...lines.map((l) => l.x + l.w));
    const boxLeft = Math.min(textLeft, br.left - origin.left + padL);
    const boxRight = Math.max(textRight, br.right - origin.left - padR);
    const ta = bcs.textAlign;
    const align: TextBlock["align"] = ta === "center" || (lines.length === 1 && centredByBox(bcs)) ? "center" : ta === "right" || ta === "end" ? "right" : ta === "justify" ? "justify" : "left";
    return {
      x: boxLeft, y: top, w: Math.max(1, boxRight - boxLeft), h: Math.max(1, bottom - top),
      align,
      lineHeight: (parseFloat(bcs.lineHeight) || 0) * scale,
      runs: runs.filter((r) => r.text.length > 0),
      lineRuns,
      lines,
    };
  };

  const centre = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2 - origin.left, y: r.top + r.height / 2 - origin.top };
  };
  const blocks: TextBlock[] = [];
  const all = Array.from(root.querySelectorAll("*"));
  for (const [block, nodes] of groups) {
    const { deg, turned } = tiltOf(block, win, root);
    const order = all.indexOf(block);
    if (!turned.length) {
      const found = measure(block, nodes);
      if (found) blocks.push({ ...found, order });
      continue;
    }
    // Girado, cada palavra só informa o retângulo em volta dela: mede o texto
    // reto e guarda o giro. O centro da caixa é o mesmo ponto antes e depois.
    const seen = centre(block);
    const before = turned.map((el) => el.getAttribute("style"));
    turned.forEach((el) => el.style.setProperty("transform", "none", "important"));
    const straight = centre(block);
    const found = measure(block, nodes);
    turned.forEach((el, i) => (before[i] === null ? el.removeAttribute("style") : el.setAttribute("style", before[i]!)));
    if (!found) continue;
    const dx = seen.x - straight.x;
    const dy = seen.y - straight.y;
    const move = <T extends { x: number; y: number }>(box: T): T => ({ ...box, x: box.x + dx, y: box.y + dy });
    blocks.push({ ...move(found), lines: found.lines.map(move), tilt: { deg, ...seen }, order });
  }
  return blocks;
}

function sameStyle(a: Omit<TextRun, "text">, b: Omit<TextRun, "text">): boolean {
  return a.color === b.color && a.alpha === b.alpha && a.bold === b.bold && a.italic === b.italic && a.underline === b.underline
    && a.strike === b.strike && a.fontSize === b.fontSize && a.fontFamily === b.fontFamily && a.letterSpacing === b.letterSpacing;
}

/** Estilos da caixa do desenho, que não dizem nada sobre o que está dentro dela. */
const BOX_STYLE = /^(margin|inset|(top|right|bottom|left|transform|rotate|scale|translate|opacity)$)/;

/**
 * O html2canvas pinta cada SVG como imagem, com todo o estilo copiado para
 * dentro: margem, giro e opacidade valiam para o elemento e de novo na cópia (o
 * ícone com margem saía cortado; a figura girada, reta). Numa folha de estilos,
 * a regra vale para o elemento e fica fora da cópia.
 */
export function styleDrawingsOnce(root: HTMLElement): void {
  const doc = root.ownerDocument;
  const rules: string[] = [];
  for (const svg of root.querySelectorAll<SVGSVGElement>("svg")) {
    const own = Array.from(svg.style).filter((name) => BOX_STYLE.test(name));
    if (svg.ownerSVGElement || !own.length) continue;
    const moved = own.map((name) => `${name}: ${svg.style.getPropertyValue(name)} !important;`);
    own.forEach((name) => svg.style.removeProperty(name));
    svg.dataset.drawing = `${rules.length}`;
    rules.push(`svg[data-drawing="${rules.length}"] { ${moved.join(" ")} }`);
  }
  if (rules.length) doc.head.append(Object.assign(doc.createElement("style"), { textContent: rules.join("\n") }));
}

/** Esconde o texto HTML no clone (o PPTX o recoloca como caixa editável). */
function hideHtmlText(root: HTMLElement): void {
  const doc = root.ownerDocument;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement && n.parentElement.namespaceURI !== "http://www.w3.org/2000/svg" && /\S/.test(n.nodeValue ?? "")
      ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT),
  });
  const nodes: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n as Text);
  for (const n of nodes) {
    const span = doc.createElement("span");
    span.style.setProperty("color", "transparent", "important");
    span.style.setProperty("-webkit-text-fill-color", "transparent", "important");
    span.style.setProperty("text-shadow", "none", "important");
    span.style.setProperty("text-decoration-color", "transparent", "important");
    n.replaceWith(span);
    span.appendChild(n);
  }
}

// ────────────────────────────────────────────────────────────────
// Sessão
// ────────────────────────────────────────────────────────────────

/**
 * Dois palcos em paralelo por padrão; um só em aparelho com pouca memória
 * (cada captura 4K ocupa ~33 MB de canvas, e o iOS limita o total).
 */
function defaultConcurrency(): number {
  if (typeof navigator === "undefined") return 1;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return ios || (memory !== undefined && memory < 4) ? 1 : 2;
}

interface Stage {
  frame: HTMLIFrameElement;
  doc: Document;
  mount: HTMLDivElement;
  root: Root;
  key: number;
}

/**
 * Abre uma sessão de rasterização para o deck. Reaproveita os mesmos palcos
 * (iframe + raiz React) em todos os slides; chame `dispose()` no fim.
 *
 * Com `concurrency` 2, um palco monta e estabiliza o próximo slide enquanto o
 * html2canvas captura o anterior: as esperas (imagens, fontes, clone) se
 * sobrepõem em vez de somar.
 */
export async function createSlideRasterizer(
  look: DeckLook,
  slides: RasterSlide[] = [],
  signal?: AbortSignal,
  { concurrency }: { concurrency?: number } = {},
): Promise<SlideRasterizer> {
  ensureMetricsFix();
  // A folha das fontes dos slides entra no <head> quando o SlideRenderer é
  // importado — no painel, só agora. Sem esperar por ela, document.fonts.load
  // resolve vazio e o canvas desenha com a fonte reserva.
  await slideFontsReady(6000);
  const count = Math.max(1, Math.min(3, concurrency ?? defaultConcurrency(), slides.length || 1));
  const stages: Stage[] = [];
  try {
    await Promise.all([
      Promise.all(Array.from({ length: count }, async () => {
        const st = await createStage();
        stages.push({ ...st, root: createRoot(st.mount), key: 0 });
      })),
      preloadDeckImages(slides),
    ]);
  } catch (e) {
    // Palco que chegou a ser criado não fica pendurado na página.
    for (const s of stages) { try { s.root.unmount(); } catch { /* ignore */ } s.frame.remove(); }
    throw e;
  }
  const free: Stage[] = [...stages];
  const waiting: ((s: Stage) => void)[] = [];
  const acquire = () => new Promise<Stage>((resolve) => {
    const s = free.pop();
    if (s) resolve(s); else waiting.push(resolve);
  });
  const release = (s: Stage) => {
    const next = waiting.shift();
    if (next) next(s); else free.push(s);
  };
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    for (const s of stages) {
      try { s.root.unmount(); } catch { /* ignore */ }
      s.frame.remove();
    }
  };
  if (signal?.aborted) { dispose(); throwIfAborted(signal); }

  // Fontes do deck em todos os documentos antes do primeiro slide: o FitText
  // mede o texto já com a fonte certa.
  const loadedSpecs = new Set<string>();
  const initial = deckFontSpecs(look.fontId);
  await loadFonts([document, ...stages.map((s) => s.doc)], initial, 6000);
  initial.forEach((s) => loadedSpecs.add(s));

  const render = async (stage: Stage, slide: RasterSlide, index: number, renderOpts: SceneRenderOptions) => {
    stage.key++;
    stage.root.render(
      createElement(MotionConfig, { skipAnimations: true },
        createElement(SceneRenderProvider, { value: renderOpts },
          createElement(SlideRenderer, {
            key: stage.key,
            // layout_template nulo segue nulo: o renderer tem fallbacks próprios
            // (?? / ||) e trocar por "" mudaria o layout de alguns slides.
            slide: { slide_type: slide.slide_type, layout_template: slide.layout_template as string, content: slide.content ?? {} },
            themeId: look.themeId,
            fontId: look.fontId,
            dynamicTheme: look.dynamicTheme ?? null,
            index,
            creativeBrief: look.creativeBrief ?? null,
            noAnimate: true,
          }))),
    );
    await frames(2);
    await waitImages(stage.mount, 8000);
    await waitQuiet(stage.mount, 60, 1600);
    await frames(1);
  };

  return {
    concurrency: count,
    async capture(slide, index, opts = {}) {
      if (disposed) throw new Error("Sessão de exportação encerrada");
      const stage = await acquire();
      try {
        throwIfAborted(signal);
        const renderOpts = opts.render ?? { staticEffects: true };
        await render(stage, slide, index, renderOpts);
        // Fonte nova (fora do par do deck): carrega e redesenha, para o texto
        // ser medido e pintado com ela.
        const specs = usedFontSpecs(stage.mount);
        const missing = [...specs].filter((s) => !loadedSpecs.has(s));
        if (missing.length) {
          await loadFonts([document, ...stages.map((s) => s.doc)], missing, 5000);
          missing.forEach((s) => loadedSpecs.add(s));
          await render(stage, slide, index, renderOpts);
        }
        throwIfAborted(signal);

        let text: TextBlock[] = [];
        const canvas = await html2canvas(stage.mount, {
          backgroundColor: opts.background === undefined ? null : opts.background,
          scale: opts.scale ?? 1,
          width: SLIDE_W,
          height: SLIDE_H,
          windowWidth: SLIDE_W,
          windowHeight: SLIDE_H,
          scrollX: 0,
          scrollY: 0,
          useCORS: true,
          allowTaint: false,
          logging: false,
          imageTimeout: 10000,
          onclone: async (cloneDoc: Document, cloneEl: HTMLElement) => {
            // O clone recarrega as folhas: força o layout e espera as fontes,
            // senão a quebra de linha sai medida com a fonte reserva.
            void cloneDoc.body?.offsetHeight;
            await loadFonts([cloneDoc], specs, 4000);
            opts.prepare?.(cloneEl);
            // Nas apresentações antigas o arquivo segue como sempre foi.
            if (readDesign(slide.content)) styleDrawingsOnce(cloneEl);
            replaceObjectFit(cloneEl);
            if (opts.collectText) text = extractTextBlocks(cloneEl);
            if (opts.hideText) hideHtmlText(cloneEl);
          },
        });
        return { canvas, text };
      } finally {
        release(stage);
      }
    },
    dispose,
  };
}

/**
 * Captura todos os slides com a concorrência da sessão e entrega cada
 * resultado a `handle` (na ordem em que terminam); devolve os resultados na
 * ordem dos slides.
 */
export async function captureEach<T>(
  raster: SlideRasterizer,
  slides: RasterSlide[],
  opts: CaptureOptions | ((index: number) => CaptureOptions),
  handle: (capture: SlideCapture, index: number) => T,
  { signal, onProgress }: { signal?: AbortSignal; onProgress?: (done: number, total: number) => void } = {},
): Promise<T[]> {
  const results: T[] = new Array(slides.length);
  let next = 0;
  let done = 0;
  let failed = false;
  const worker = async () => {
    try {
      while (next < slides.length && !failed) {
        const i = next++;
        throwIfAborted(signal);
        const cap = await raster.capture(slides[i], i, typeof opts === "function" ? opts(i) : opts);
        results[i] = handle(cap, i);
        onProgress?.(++done, slides.length);
      }
    } catch (e) {
      // O outro palco para no próximo slide em vez de capturar o deck inteiro à toa.
      failed = true;
      throw e;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, raster.concurrency) }, worker));
  return results;
}

/** Canvas → bytes (codificação assíncrona; libera a memória do canvas). */
export async function canvasToBytes(canvas: HTMLCanvasElement, type: "image/jpeg" | "image/png", quality = 0.92): Promise<Uint8Array> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Falha ao codificar a imagem do slide"))), type, quality);
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  canvas.width = 0;
  canvas.height = 0;
  return bytes;
}

/**
 * Igual a canvasToBytes, para quando a imagem só é lida no fim do export:
 * marca a promessa como tratada, para uma falha num slide não aparecer como
 * rejeição solta enquanto os anteriores são montados (o erro continua
 * chegando a quem fizer await).
 */
export function encodeLater(canvas: HTMLCanvasElement, type: "image/jpeg" | "image/png", quality = 0.92): Promise<Uint8Array> {
  const p = canvasToBytes(canvas, type, quality);
  p.catch(() => undefined);
  return p;
}

/** Converte bytes em data URL (pptxgenjs recebe imagens assim). */
export function bytesToDataUrl(bytes: Uint8Array, type: string): string {
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return `data:${type};base64,${btoa(bin)}`;
}
