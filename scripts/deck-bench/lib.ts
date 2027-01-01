// Infraestrutura da bancada: servidor do Vite, navegador e medição do slide.
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react-swc";
import type { Browser, BrowserContext, BrowserContextOptions, Page } from "playwright";
import { PHOTOS } from "./photos.ts";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const CACHE = join(ROOT, "node_modules/.cache/deck-bench");
export const STAGE = { width: 1920, height: 1080 };

export const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};

/** Servidor só com o necessário para desenhar slides (sem os plugins de publicação). */
export async function serve(root = ROOT, name = "atual"): Promise<{ server: ViteDevServer; url: string }> {
  const server = await createServer({
    root,
    configFile: false,
    logLevel: "error",
    cacheDir: join(CACHE, `vite-${name}`),
    plugins: [react()],
    resolve: { alias: { "@": join(root, "src") }, dedupe: ["react", "react-dom"] },
    css: { postcss: root },
    server: { host: "127.0.0.1", port: 0, hmr: false, watch: null, fs: { strict: false } },
    optimizeDeps: { entries: ["scripts/deck-bench/page.tsx", "scripts/deck-bench/motion.tsx", "scripts/deck-bench/pptx.tsx"].filter((f) => existsSync(join(root, f))) },
  });
  await server.listen();
  const address = server.httpServer?.address();
  if (!address || typeof address === "string") throw new Error("o servidor da bancada não abriu");
  return { server, url: `http://127.0.0.1:${address.port}/scripts/deck-bench/page.html` };
}

/** O Playwright não é dependência do projeto: vem da instalação global. */
export async function launch(): Promise<Browser> {
  const require = createRequire(import.meta.url);
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" } : undefined;
  return require("playwright").chromium.launch({ proxy });
}

const fonts = new Map<string, { body: Buffer; type: string }>();

export async function openPage(browser: Browser, url: string, scale = 0.5, options: BrowserContextOptions = {}, prepare?: (page: Page) => Promise<void>): Promise<{ page: Page; context: BrowserContext }> {
  const context = await browser.newContext({ viewport: STAGE, deviceScaleFactor: scale, ignoreHTTPSErrors: true, locale: "pt-BR", reducedMotion: "reduce", ...options });
  await context.route("**/__bench-photos/*", (r) => {
    const svg = PHOTOS[new URL(r.request().url()).pathname.split("/").pop()!];
    return r.fulfill({ contentType: "image/svg+xml", headers: { "access-control-allow-origin": "*" }, body: svg });
  });
  // Nada sai para o servidor do app: a busca de vídeo e de imagem volta vazia.
  await context.route("**/functions/v1/**", (r) => r.fulfill({ headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, json: { url: null } }));
  // Fontes do Google: uma busca por arquivo, igual para todos os decks.
  await context.route(/fonts\.(googleapis|gstatic)\.com/, async (r) => {
    const key = r.request().url();
    try {
      if (!fonts.has(key)) {
        const res = await r.fetch();
        if (!res.ok()) return r.fulfill({ response: res });
        fonts.set(key, { body: await res.body(), type: res.headers()["content-type"] });
      }
      const hit = fonts.get(key)!;
      return r.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, contentType: hit.type, body: hit.body });
    } catch {
      return r.abort().catch(() => {});
    }
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("  erro na página:", e.message.split("\n")[0]));
  await prepare?.(page);
  await page.goto(url, { waitUntil: "load", timeout: 120_000 });
  await page.waitForFunction(() => "bench" in window, undefined, { timeout: 120_000 });
  return { page, context };
}

/** Roda `job` em `size` páginas ao mesmo tempo. */
export async function pool<T>(items: T[], size: number, open: () => Promise<{ page: Page; context: BrowserContext }>, job: (item: T, page: Page, i: number) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    const { page, context } = await open();
    try {
      while (next < items.length) {
        const i = next++;
        await job(items[i], page, i);
      }
    } finally {
      await context.close();
    }
  }));
}

export const show = (page: Page, input: unknown) =>
  page.evaluate((v) => (window as unknown as { bench: { show(i: unknown): Promise<void> } }).bench.show(v), input);

/** O slide como sai no PDF e nas imagens. */
export const capture = async (page: Page, input: unknown, hideText = false) =>
  Buffer.from((await page.evaluate(([v, h]) => (window as unknown as { bench: { capture(i: unknown, h: unknown): Promise<string> } }).bench.capture(v, h), [input, hideText])).split(",")[1], "base64");

export interface TextItem {
  text: string;
  tag: string;
  fontSize: number;
  bold: boolean;
  family: string;
  color: string;
  opacity: number;
  /** Texto de apoio marcado como fonte ou rodapé (mínimo menor). */
  small: boolean;
  issues: string[];
  rects: number[][];
  /** Só a altura das letras, sem a folga da fonte. */
  ink?: number[][];
}

/** Blocos de texto do slide e o que há de errado com eles. Roda na página. */
export const measure = (page: Page): Promise<TextItem[]> => page.evaluate(() => {
  const stage = document.getElementById("stage")!;
  const S = stage.getBoundingClientRect();
  const blocks = new Map<Element, { text: string; rects: DOMRect[]; el: Element }>();
  const walker = document.createTreeWalker(stage, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const text = n.textContent!.trim();
    if (!text) continue;
    const el = n.parentElement!;
    if (getComputedStyle(el).visibility === "hidden") continue;
    let block: Element = el;
    while (block !== stage && block.parentElement && /^(inline|inline-block|contents)$/.test(getComputedStyle(block).display) && !(block instanceof SVGElement)) block = block.parentElement;
    if (block.closest("svg")) block = el.closest("text") ?? el;
    const range = document.createRange();
    range.selectNodeContents(n);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    if (!rects.length) continue;
    const b = blocks.get(block) ?? { text: "", rects: [], el };
    b.text += (b.text ? " " : "") + text;
    b.rects.push(...rects);
    blocks.set(block, b);
  }
  const found: { block: Element; el: Element; item: TextItem }[] = [];
  for (const [block, b] of blocks) {
    let opacity = 1;
    for (let a: Element | null = b.el; a && a !== stage; a = a.parentElement) opacity *= +getComputedStyle(a).opacity;
    if (opacity < 0.02) continue;
    const cs = getComputedStyle(b.el);
    const L = Math.min(...b.rects.map((r) => r.left)), T = Math.min(...b.rects.map((r) => r.top));
    const R = Math.max(...b.rects.map((r) => r.right)), B = Math.max(...b.rects.map((r) => r.bottom));
    const issues: string[] = [];
    // Palavra gigante cortada na borda de propósito: marcada no próprio elemento.
    const bleed = !!b.el.closest("[data-bleed]");
    const out = Math.max(S.left - L, S.top - T, R - S.right, B - S.bottom);
    if (out > 2 && !bleed) issues.push(`fora do slide ${Math.round(out)}px`);
    for (let a: Element | null = b.el; a && a !== stage && !bleed; a = a.parentElement) {
      const c = getComputedStyle(a) as CSSStyleDeclaration & { webkitLineClamp?: string };
      const h = a as HTMLElement;
      const q = a.getBoundingClientRect();
      if (c.webkitLineClamp && c.webkitLineClamp !== "none" && h.scrollHeight > h.clientHeight + 2) { issues.push(`cortado em ${c.webkitLineClamp} linhas`); break; }
      if (c.textOverflow === "ellipsis" && c.overflowX === "hidden" && h.scrollWidth > h.clientWidth + 2) { issues.push("reticências"); break; }
      if (/hidden|clip/.test(c.overflowX + c.overflowY)) {
        const d = Math.max(q.left - L, q.top - T, R - q.right, B - q.bottom);
        if (d > 3) { issues.push(`cortado pela caixa ${Math.round(d)}px`); break; }
      }
    }
    found.push({
      block, el: b.el,
      item: {
        text: b.text.slice(0, 80), tag: b.el.tagName.toLowerCase(), fontSize: +parseFloat(cs.fontSize).toFixed(1),
        bold: +cs.fontWeight >= 700, family: cs.fontFamily.split(",")[0].replace(/["']/g, ""),
        color: b.el instanceof SVGElement ? cs.fill : cs.color, opacity: +opacity.toFixed(3),
        small: !!b.el.closest("[data-small]"), issues,
        rects: b.rects.map((r) => [r.left - S.left, r.top - S.top, r.width, r.height].map(Math.round)),
      },
    });
  }
  // A caixa do texto inclui a folga da fonte acima e abaixo da letra: para
  // sobreposição vale a tinta, senão título grande "encosta" no que vem depois.
  const pen = document.createElement("canvas").getContext("2d")!;
  for (const { el, item } of found) {
    const cs = getComputedStyle(el);
    pen.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const m = pen.measureText(item.text);
    const full = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent;
    const top = (m.fontBoundingBoxAscent - m.actualBoundingBoxAscent) / full, bottom = (m.fontBoundingBoxDescent - m.actualBoundingBoxDescent) / full;
    item.ink = item.rects.map(([x, y, w, h]) => [x, y + h * top, w, h * (1 - top - bottom)]);
  }
  const area = (rects: number[][]) => rects.reduce((s, r) => s + r[2] * r[3], 0);
  for (let i = 0; i < found.length; i++) for (let j = i + 1; j < found.length; j++) {
    const a = found[i], b = found[j];
    if (a.block.contains(b.block) || b.block.contains(a.block)) continue;
    let shared = 0;
    for (const p of a.item.ink!) for (const q of b.item.ink!) {
      const x = Math.min(p[0] + p[2], q[0] + q[2]) - Math.max(p[0], q[0]);
      const y = Math.min(p[1] + p[3], q[1] + q[3]) - Math.max(p[1], q[1]);
      if (x > 2 && y > 5) shared += x * y;
    }
    if (shared > 0.12 * Math.min(area(a.item.ink!), area(b.item.ink!))) a.item.issues.push(`sobre "${b.item.text.slice(0, 24)}"`);
  }
  return found.map((f) => f.item);
});

/**
 * Desenhos feitos para uma caixa de outro tamanho. Acontece quando o texto muda
 * o espaço do desenho e ele não acompanha, ou quando os dois não param de se ajustar.
 * Quem declara `preserveAspectRatio` já diz como se adapta e fica de fora.
 */
export const misfits = (page: Page): Promise<string[]> => page.evaluate(() =>
  [...document.querySelectorAll<SVGSVGElement>("#stage svg.absolute[viewBox]")].flatMap((svg) => {
    const { width, height } = svg.viewBox.baseVal, r = svg.getBoundingClientRect();
    if (svg.hasAttribute("preserveAspectRatio") || !r.height || !height) return [];
    const off = Math.abs((r.width / r.height) / (width / height) - 1);
    return off > 0.02 ? [`caixa de ${Math.round(r.width)} × ${Math.round(r.height)}, desenho para ${Math.round(width)} × ${Math.round(height)}`] : [];
  }));

/** Rótulos de blocos lado a lado, do mesmo tamanho, que não ficam na mesma linha. */
export const crooked = (page: Page): Promise<string[]> => page.evaluate(() => {
  const labels = [...document.querySelectorAll<HTMLElement>("#stage h3")].map((el) => {
    // O maior bloco que só tem este rótulo; quem só agrupa (display: contents) não tem caixa.
    let cell: HTMLElement = el;
    for (let up = el.parentElement; up?.querySelectorAll("h3").length === 1; up = up.parentElement) if (up.offsetHeight) cell = up;
    return { text: el.textContent!.trim().slice(0, 24), at: el.getBoundingClientRect(), cell: cell.getBoundingClientRect(), box: el.closest("[data-box]") };
  });
  const apart = (a: number, b: number) => Math.abs(a - b) > 2;
  return labels.flatMap((a, i) => {
    const b = labels.slice(i + 1).find((o) => o.box === a.box && !apart(o.cell.top, a.cell.top) && !apart(o.cell.bottom, a.cell.bottom)
      // Centrado dentro da própria forma também é alinhado.
      && apart(o.at.top, a.at.top) && apart(o.at.top + o.at.bottom, a.at.top + a.at.bottom));
    return b ? [`"${a.text}" e "${b.text}": ${Math.round(Math.abs(a.at.top - b.at.top))}px`] : [];
  }).slice(0, 1);
});

const HIDE_TEXT = `#stage * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }
  #stage svg text, #stage svg tspan { fill: transparent !important; }`;

/** Contraste de cada texto com os pixels que ficam atrás dele (percentil 10). */
export async function contrasts(page: Page, items: TextItem[]): Promise<(number | null)[]> {
  const style = await page.addStyleTag({ content: HIDE_TEXT });
  const png = await page.screenshot({ type: "png" });
  await style.evaluate((e) => (e as Element).remove());
  return page.evaluate(async ({ data, list, width }) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(bitmap, 0, 0);
    const k = bitmap.width / width;
    const lin = (v: number) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return list.map((it) => {
      const nums = it.color.match(/[\d.]+/g)?.map(Number);
      if (!nums || nums.length < 3) return null;
      if (it.color.startsWith("color(")) for (let i = 0; i < 3; i++) nums[i] *= 255;
      const alpha = (nums[3] ?? 1) * it.opacity;
      const ratios: number[] = [];
      for (const [x, y, w, h] of it.rects) {
        const x0 = Math.max(0, Math.round(x * k)), y0 = Math.max(0, Math.round(y * k));
        const x1 = Math.min(bitmap.width, Math.round((x + w) * k)), y1 = Math.min(bitmap.height, Math.round((y + h) * k));
        if (x1 <= x0 || y1 <= y0) continue;
        const px = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
        for (let i = 0; i < px.length; i += 12) {
          const bg = lum(px[i], px[i + 1], px[i + 2]);
          const fg = lum(...([0, 1, 2].map((c) => px[i + c] * (1 - alpha) + nums[c] * alpha) as [number, number, number]));
          ratios.push((Math.max(bg, fg) + 0.05) / (Math.min(bg, fg) + 0.05));
        }
      }
      if (!ratios.length) return null;
      ratios.sort((a, b) => a - b);
      return +ratios[Math.floor(ratios.length * 0.1)].toFixed(2);
    });
  }, { data: png.toString("base64"), list: items.map(({ color, opacity, rects }) => ({ color, opacity, rects })), width: STAGE.width });
}
