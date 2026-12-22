// Captura as telas do produto usadas na home (src/assets/landing/*.webp).
//
// As telas são o próprio app: o script abre as rotas reais no navegador e
// responde às chamadas do Supabase com as apresentações de exemplo de
// decks.ts. Nada vai para o banco e nenhum dado de cliente aparece.
//
//   1. npm run dev                                 (deixe rodando)
//   2. node --experimental-strip-types scripts/landing-screens/capture.ts
//
// Opções: `--base http://127.0.0.1:8080` (endereço do app), `--only editor`
// (nomes separados por vírgula) e `--out pasta`.
// O Playwright não é dependência do projeto: instale-o à parte (npm i -g
// playwright e NODE_PATH apontando para os módulos globais).
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page, Route } from "playwright";
import { buildDatabase, DECKS } from "./decks.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const BASE = arg("base", "http://127.0.0.1:8080").replace(/\/$/, "");
const OUT = resolve(root, arg("out", "src/assets/landing"));
const ONLY = arg("only", "");

const env = Object.fromEntries(
  readFileSync(join(root, ".env"), "utf8").split("\n").filter((l) => l.includes("="))
    .map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1).trim().replace(/^"|"$/g, "")]),
);
const API = env.VITE_SUPABASE_URL;
const STORAGE_KEY = `sb-${new URL(API).hostname.split(".")[0]}-auth-token`;

const legal = readFileSync(join(root, "src/lib/legal.ts"), "utf8");
const legalVersion = (key: string) => new RegExp(`${key}: "([^"]+)"`).exec(legal)?.[1] ?? "";

// ── Backend simulado ────────────────────────────────────────────────────────
const USER_ID = "11111111-1111-4111-8111-111111111111";
const user = {
  id: USER_ID, aud: "authenticated", role: "authenticated", email: "exemplo@slideai.com.br",
  app_metadata: { provider: "email" }, user_metadata: { full_name: "Conta de exemplo" }, created_at: "2026-01-01T00:00:00Z",
};
const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 86_400;
const session = {
  access_token: `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub: USER_ID, role: "authenticated", exp })}.exemplo`,
  refresh_token: "exemplo", token_type: "bearer", expires_in: 86_400, expires_at: exp, user,
};
const photoUrl = (file: string) => `${BASE}/__landing-photos/${file}`;
const db: Record<string, Record<string, unknown>[]> = {
  ...buildDatabase(USER_ID, photoUrl),
  profiles: [{
    id: USER_ID, plan: "mensal", credits_bonus: 0, credits_monthly: 1500, credits_cycle_anchor: new Date().toISOString(),
    subscription_renews_at: new Date(Date.now() + 25 * 86_400_000).toISOString(), subscription_status: "active",
    role: "professor", full_name: "Conta de exemplo", username: "exemplo", onboarding_completed: true,
  }],
  legal_acceptances: [{
    user_id: USER_ID, terms_version: legalVersion("termsVersion"), privacy_version: legalVersion("privacyVersion"), accepted_at: "2026-01-01T00:00:00Z",
  }],
};

/** Filtros do PostgREST usados pelas telas: eq, is.null e in. */
function select(table: string, params: URLSearchParams) {
  let rows = db[table] ?? [];
  for (const [key, value] of params) {
    if (["select", "order", "limit", "offset"].includes(key)) continue;
    if (value.startsWith("eq.")) rows = rows.filter((r) => String(r[key]) === value.slice(3));
    else if (value === "is.null") rows = rows.filter((r) => r[key] == null);
    else if (value.startsWith("in.(")) {
      const list = value.slice(4, -1).split(",").map((v) => v.replace(/"/g, ""));
      rows = rows.filter((r) => list.includes(String(r[key])));
    }
  }
  return rows;
}

function rpc(name: string, body: Record<string, unknown>) {
  if (name === "get_shared_presentation") {
    const presentation = db.presentations.find((p) => p.slug === body._slug);
    return presentation ? { presentation, slides: db.slides.filter((s) => s.presentation_id === presentation.id) } : null;
  }
  if (name === "presentation_is_hosted") return true;
  if (name === "my_hosting_status") return { active: true, reason: "subscription", active_until: null };
  return null;
}

const CHAT_REPLY = "Pronto. Troquei os tópicos por uma linha do tempo com os cinco marcos e mantive as cores do deck.";

async function answer(route: Route) {
  const req = route.request();
  const url = new URL(req.url());
  const headers = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  const json = (data: unknown, status = 200) => route.fulfill({ status, headers, contentType: "application/json", body: JSON.stringify(data) });
  if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers });
  if (url.pathname.startsWith("/auth/v1/user")) return json(user);
  if (url.pathname.startsWith("/auth/v1/")) return json(session);
  if (url.pathname.startsWith("/rest/v1/rpc/")) return json(rpc(url.pathname.split("/").pop()!, JSON.parse(req.postData() || "{}")));
  if (url.pathname.startsWith("/rest/v1/")) {
    if (req.method() !== "GET") return json([]);
    const rows = select(url.pathname.split("/").pop()!, url.searchParams);
    return json((req.headers().accept ?? "").includes("vnd.pgrst.object") ? rows[0] ?? null : rows);
  }
  if (url.pathname.endsWith("/generate-presentation")) return new Promise(() => {}); // segura a tela de geração
  if (url.pathname.endsWith("/chat-editor")) {
    const body = JSON.parse(req.postData() || "{}");
    return json({ slides: body.slides, changed_slides: [], deleted_slides: [], assistant_message: CHAT_REPLY, usage: { messages: 1, complex_edits: 1 } });
  }
  return json({});
}

// ── Telas ───────────────────────────────────────────────────────────────────
interface Shot {
  name: string;
  path: string;
  /** Tamanho da janela em px CSS; a captura sai com o dobro de densidade. */
  size: [number, number];
  /** Larguras publicadas, em px reais. */
  widths: number[];
  quality?: number;
  mobile?: boolean;
  selector?: string;
  clip?: { x: number; y: number; width: number; height: number };
  css?: string;
  prepare?: (page: Page) => Promise<void>;
}

const HIDE = "[data-sonner-toaster], [aria-label='Abrir suporte'] { display: none !important; }";
/** Só o slide, sem os controles do modo apresentação. */
const SLIDE_ONLY = `${HIDE}
  .slide-viewer main a[href="/"], .slide-viewer main > button, .slide-viewer > .fixed { display: none !important; }
  [aria-roledescription="slide"] { border-radius: 0 !important; box-shadow: none !important; }
`;
const slideRegion = '[aria-roledescription="slide"]';

const slideShots: Shot[] = DECKS.flatMap((deck) => deck.slides.map((_, i) => ({
  name: `${deck.slug}-${i + 1}`,
  path: `/slides/${deck.slug}`,
  size: [1280, 820] as [number, number],
  widths: [480, 960],
  selector: slideRegion,
  css: SLIDE_ONLY,
  prepare: async (page: Page) => {
    for (let k = 0; k < i; k++) { await page.keyboard.press("ArrowRight"); await page.waitForTimeout(350); }
  },
})));

/** Abre o slide no editor e tira o mouse de cima da miniatura. */
const openSlide = async (page: Page, n: number) => {
  await page.getByLabel(`Ir para o slide ${n}`).first().click();
  await page.mouse.move(700, 5);
};
const toggle = (page: Page, label: string) => page.locator(`header button[aria-label="${label}"]:visible`).click();
const FALAS = "Falas e notas por apresentador";

const PHONE: [number, number] = [390, 720];
const STEP: [number, number] = [390, 470];
/** Recortes na largura de um celular: na home aparecem em tamanho natural, com o texto legível. */
const productShots: Shot[] = [
  { name: "editor", path: "/editor/sistema-solar", size: [1440, 810], widths: [800, 1600], prepare: async (p) => {
    await toggle(p, FALAS); await openSlide(p, 3);
  } },
  { name: "passo-tema", path: "/gerar?tema=Sistema%20Solar", size: STEP, widths: [390, 780], mobile: true, prepare: async (p) => {
    await p.getByLabel(/Título/).first().evaluate((el: HTMLElement) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 70));
  } },
  { name: "passo-gerando", path: "/gerar?tema=Sistema%20Solar", size: STEP, widths: [390, 780], mobile: true, prepare: async (p) => {
    await p.getByRole("button", { name: /gerar/i }).last().click();
    await p.waitForTimeout(9000);
  } },
  { name: "passo-editor", path: "/editor/sistema-solar", size: [390, 560], widths: [390, 780], mobile: true, clip: { x: 0, y: 0, width: 390, height: 470 }, prepare: async (p) => {
    await p.getByLabel("Ir para o slide 3").first().tap();
  } },
  { name: "editor-celular", path: "/editor/sistema-solar", size: PHONE, widths: [390, 780], mobile: true, prepare: async (p) => {
    await p.getByLabel("Ir para o slide 3").first().tap();
    await p.locator('[aria-label="Ferramentas do editor"]:visible button').first().tap();
  } },
  { name: "assistente", path: "/editor/sistema-solar", size: [1600, 500], widths: [640], selector: "#editor-panel-chat", prepare: async (p) => {
    await toggle(p, FALAS); await toggle(p, "Assistente IA"); await openSlide(p, 4);
    await p.getByLabel("Pedido para a IA").fill("Transforme os tópicos em linha do tempo");
    await p.getByLabel("Enviar pedido à IA").click();
  } },
  { name: "falas", path: "/editor/sistema-solar", size: [1600, 600], widths: [768], selector: "#editor-panel-notes", prepare: (p) => openSlide(p, 3) },
  { name: "exportar", path: "/slides/sistema-solar", size: [1280, 800], widths: [520, 1040], clip: { x: 640, y: 4, width: 520, height: 400 }, prepare: async (p) => {
    await p.keyboard.press("ArrowRight"); await p.waitForTimeout(400); await p.keyboard.press("ArrowRight");
    await p.getByRole("button", { name: /exportar/i }).first().click();
  } },
  { name: "compartilhar", path: "/slides/sistema-solar", size: [1280, 800], widths: [520, 1040], clip: { x: 560, y: 4, width: 520, height: 400 }, prepare: async (p) => {
    await p.getByRole("button", { name: "Compartilhar" }).click();
    await p.mouse.move(300, 600);
  } },
];

async function main() {
  const require = createRequire(import.meta.url);
  const { chromium } = require("playwright");
  mkdirSync(OUT, { recursive: true });
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1,localhost" } : undefined;
  const browser = await chromium.launch({ proxy });
  const shots = [...slideShots, ...productShots].filter((s) => ONLY.split(",").some((o) => s.name.includes(o)));

  const capture = async (shot: Shot) => {
    const context = await browser.newContext({
      viewport: { width: shot.size[0], height: shot.size[1] }, deviceScaleFactor: 2, locale: "pt-BR",
      timezoneId: "America/Sao_Paulo", ignoreHTTPSErrors: !!proxy, isMobile: !!shot.mobile, hasTouch: !!shot.mobile,
    });
    await context.addInitScript(([k, v]: string[]) => localStorage.setItem(k, v), [STORAGE_KEY, JSON.stringify(session)]);
    await context.route(`${API}/**`, answer);
    await context.routeWebSocket(/\/realtime\//, () => {});
    await context.route(/googletagmanager|google-analytics/, (route: Route) => route.abort()); // a captura não conta como visita
    await context.route("**/__landing-photos/*", (route: Route) =>
      route.fulfill({ contentType: "image/jpeg", body: readFileSync(join(here, "photos", new URL(route.request().url()).pathname.split("/").pop()!)) }));
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    try {
      await page.goto(`${BASE}${shot.path}`, { waitUntil: "load" });
      await page.addStyleTag({ content: shot.css ?? HIDE });
      await page.waitForTimeout(1500);
      await shot.prepare?.(page);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(3500); // entradas dos slides terminam antes da foto
      const png: Buffer = shot.selector
        ? await page.locator(shot.selector).first().screenshot()
        : await page.screenshot(shot.clip ? { clip: shot.clip } : {});
      // Conversão no próprio navegador: sem depender de ferramenta de imagem.
      const files: { width: number; data: string }[] = await page.evaluate(async ({ src, widths, quality }: { src: string; widths: number[]; quality: number }) => {
        const bitmap = await createImageBitmap(await (await fetch(src)).blob());
        return Promise.all(widths.map(async (w: number) => {
          const width = Math.min(w, bitmap.width);
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = Math.round((bitmap.height * width) / bitmap.width);
          const ctx = canvas.getContext("2d")!;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          return { width: w, data: canvas.toDataURL("image/webp", quality).split(",")[1] };
        }));
      }, { src: `data:image/png;base64,${png.toString("base64")}`, widths: shot.widths, quality: shot.quality ?? 0.8 });
      const sizes = files.map((f) => {
        const buffer = Buffer.from(f.data, "base64");
        writeFileSync(join(OUT, `${shot.name}-${f.width}.webp`), buffer);
        return `${f.width}px ${(buffer.length / 1024).toFixed(0)} KB`;
      });
      console.log(`${shot.name}: ${sizes.join(", ")}`);
    } catch (e) {
      console.error(`${shot.name}: ${(e as Error).message.split("\n")[0]}`);
      process.exitCode = 1;
    } finally {
      await context.close();
    }
  };

  // Quatro janelas por vez: rápido sem sobrecarregar a máquina.
  const queue = [...shots];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let s = queue.shift(); s; s = queue.shift()) await capture(s); }));
  await browser.close();
}

await main();
