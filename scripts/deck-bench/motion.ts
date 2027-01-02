// Bancada de movimento: passa os decks pelo palco do app, no modo dinâmico ou
// no clássico, e confere cada troca de slide.
//
//   node --experimental-strip-types scripts/deck-bench/motion.ts
//
// Opções:
//   --models, --types, --images, --lens, --modes, --themes, --catalog   como em run.ts
//   --check quadros   relógio controlado: captura a troca em vários instantes,
//                     confere que nenhuma forma viaja escondida nem cresce fora
//                     da linha dela e que, no fim, sobra só o slide novo, parado
//                     e legível
//   --check ritmo     tempo real num celular simulado (processador 4× mais lento)
//   --at 100,250,400,600,900   instantes capturados, em ms    --slides 2-6
//   --shots 0   --par 4   --out pasta
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Page } from "playwright";
import { buildCatalog } from "./catalog.ts";
import type { Len } from "./content.ts";
import { buildDecks, type BenchDeck } from "./decks.ts";
import { arg, CACHE, launch, openPage, pool, serve } from "./lib.ts";

const list = (name: string, fallback: string) => arg(name, fallback).split(",").filter(Boolean);
const OUT = resolve(arg("out", join(CACHE, "movimento")));
const RHYTHM = arg("check", "quadros") === "ritmo";
const SHOTS = arg("shots", "1") === "1" && !RHYTHM;
const AT = list("at", "100,250,400,600,900").map(Number);
/** Instantes em que as formas são conferidas no meio da troca. */
const WATCH = [60, 160, 300, 450, 600, 750, 900, 1050, 1200, 1400, 1700, 2100];
const [first, last = first] = arg("slides", "2-999").split("-").map(Number);

const options = { models: list("models", "original"), types: list("types", ""), lens: list("lens", "curto") as Len[], themes: list("themes", "auto") };
const catalog = arg("catalog", "");
const decks = catalog ? await buildCatalog({ ...options, crowded: catalog === "cheio" }) : buildDecks({
  ...options, images: list("images", "sem").map((v) => v === "com"), modes: list("modes", "din").map((v) => v === "din"),
});
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

type Bench = { load(d: unknown): void; go(i: number): void; timed(i: number, ms: number): Promise<number[]>; fonts(): Promise<void>; watch(): string[]; strayed(): string[] };
const bench = <T>(page: Page, run: (b: Bench, v: never) => T, value?: unknown) =>
  page.evaluate(({ run, value }) => (0, eval)(`(${run})`)((window as unknown as { bench: unknown }).bench, value), { run: run.toString(), value }) as Promise<Awaited<T>>;

/** O que ficou errado depois que a troca terminou. */
const leftovers = (page: Page) => page.evaluate(() => {
  const stage = document.getElementById("stage")!, out: string[] = [];
  const slides = stage.querySelectorAll(".deck").length;
  if (slides !== 1) out.push(`${slides} slides na tela`);
  const S = stage.getBoundingClientRect();
  for (const el of stage.querySelectorAll<HTMLElement>("[data-t]")) {
    let opacity = 1;
    for (let a: Element | null = el; a && a !== stage; a = a.parentElement) opacity *= +getComputedStyle(a).opacity;
    const text = el.textContent!.trim().slice(0, 30);
    if (text && opacity < 0.99) out.push(`texto apagado (${opacity.toFixed(2)}): ${text}`);
    const r = el.getBoundingClientRect();
    if (text && (r.left < S.left - 2 || r.right > S.right + 2 || r.top < S.top - 2 || r.bottom > S.bottom + 2) && !el.closest("[data-bleed]")) out.push(`fora do slide: ${text}`);
  }
  for (const el of stage.querySelectorAll<HTMLElement>("[style*='transform']")) {
    const m = new DOMMatrix(getComputedStyle(el).transform);
    // Giro parado (fotos coladas, losango) é desenho; escala e deslocamento sobrando, não.
    if (Math.abs(Math.hypot(m.a, m.b) - 1) > 0.01 || Math.abs(Math.hypot(m.c, m.d) - 1) > 0.01) { if (!el.matches("img")) out.push("forma ainda esticada"); }
    else if (Math.hypot(m.e, m.f) > 1) out.push("forma fora do lugar");
  }
  return [...new Set(out)];
});

const problems: string[] = [];
const rhythm: { where: string; slow: number; frames: number; worst: number }[] = [];
const started = Date.now();
const { server, url } = await serve();
const browser = await launch();
const motionUrl = url.replace("page.html", "motion.html");
let steps = 0;

async function open() {
  const phone = RHYTHM ? { viewport: { width: 844, height: 475 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {};
  const { page, context } = await openPage(browser, motionUrl, 0.5, { reducedMotion: "no-preference", ...phone }, RHYTHM ? undefined : async (p) => {
    // Sem a animação nativa do navegador tudo segue o relógio da página, que a bancada controla.
    await p.addInitScript(() => { delete (Element.prototype as unknown as { animate?: unknown }).animate; });
    await p.clock.install();
  });
  if (!RHYTHM) await page.clock.pauseAt(new Date(Date.now() + 60_000));
  if (RHYTHM) await (await context.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return { page, context };
}

async function play(deck: BenchDeck, page: Page) {
  const wait = (ms: number) => (RHYTHM ? page.waitForTimeout(ms) : page.clock.runFor(ms));
  /** Uma troca inteira: confere as formas no caminho e o que sobrou no fim. */
  const turn = async (where: string, to: number, shot?: (k: number) => Promise<unknown>) => {
    const found: string[] = [];
    await bench(page, (b, n) => b.go(n), to);
    let now = 0;
    for (const t of [...new Set([...WATCH, ...(SHOTS && shot ? AT : [])])].sort((a, b) => a - b)) {
      await wait(t - now);
      now = t;
      found.push(...await bench(page, (b) => b.watch()));
      if (SHOTS && shot && AT.includes(t)) await shot(AT.indexOf(t));
    }
    await wait(4200 - now);
    found.push(...await bench(page, (b) => (b.watch(), b.strayed())), ...await leftovers(page));
    for (const issue of new Set(found.map((f) => f.replace(/apagado \([\d.]+\)/, "apagado")))) problems.push(`${where}: ${issue}`);
  };
  await bench(page, (b, d) => b.load(d), deck);
  await bench(page, (b) => b.fonts());
  if (first > 2) await bench(page, (b, i) => b.go(i), first - 2);
  await wait(3500);
  for (let i = Math.max(1, first - 1); i < Math.min(deck.slides.length, last); i++) {
    const where = `${deck.slug} ${i}→${i + 1}`;
    steps++;
    if (RHYTHM) {
      const gaps = await bench(page, (b, v: [number, number]) => b.timed(v[0], v[1]), [i, 2200]);
      rhythm.push({ where, frames: gaps.length, slow: gaps.filter((g) => g > 50).length, worst: Math.round(Math.max(...gaps)) });
      continue;
    }
    await turn(where, i, (k) => page.screenshot({ path: join(OUT, `${deck.slug}_${String(i + 1).padStart(2, "0")}_${k}.jpg`), type: "jpeg", quality: 80 }));
    if (SHOTS) await page.screenshot({ path: join(OUT, `${deck.slug}_${String(i + 1).padStart(2, "0")}_${AT.length}.jpg`), type: "jpeg", quality: 80 });
  }
  if (RHYTHM) return;
  // Quem apresenta também volta e passa correndo: cada troca interrompe a anterior.
  const end = deck.slides.length - 1;
  for (const [name, path] of [["voltando", [end - 1, end - 2]], ["correndo", [0, 1, 2, 3, 4, 3, 2, 3]]] as const) {
    for (const i of path) {
      if (name === "voltando") await turn(`${deck.slug} voltando ao ${i + 1}`, i);
      else {
        await bench(page, (b, n) => b.go(n), i);
        await wait(120);
      }
    }
    await wait(4200);
    for (const issue of await leftovers(page)) problems.push(`${deck.slug} ${name}: ${issue}`);
  }
}

try {
  await pool(decks, RHYTHM ? 1 : +arg("par", "4"), open, (deck, page) => play(deck, page));
  console.log(`${steps} trocas de ${decks.length} decks em ${Math.round((Date.now() - started) / 1000)} s`);
  if (RHYTHM) {
    const total = rhythm.reduce((n, r) => n + r.frames, 0), slow = rhythm.reduce((n, r) => n + r.slow, 0);
    console.log(`quadros acima de 50 ms: ${slow} de ${total} (${((slow / total) * 100).toFixed(1)}%)`);
    for (const r of [...rhythm].sort((a, b) => b.slow - a.slow).slice(0, 8)) console.log(`  ${r.where}: ${r.slow} de ${r.frames}, pior ${r.worst} ms`);
  } else {
    console.log(problems.length ? `${problems.length} problemas` : "nenhum problema");
    for (const p of problems.slice(0, +arg("show", "30"))) console.log(`  ${p}`);
  }
  // ── Uma folha por deck: cada linha é uma troca ────────────────────────────
  if (SHOTS) {
    const sheet = await browser.newPage({ viewport: { width: 1800, height: 600 } });
    for (const deck of decks) {
      const rows = deck.slides.map((_, i) => i).filter((i) => i >= Math.max(1, first - 1) && i < last);
      const imgs = rows.flatMap((i) => Array.from({ length: AT.length + 1 }, (_, k) => `<img src="file://${join(OUT, `${deck.slug}_${String(i + 1).padStart(2, "0")}_${k}.jpg`)}">`)).join("");
      const html = join(OUT, "folha.html");
      writeFileSync(html, `<style>body{margin:0;padding:8px;background:#777;display:grid;grid-template-columns:repeat(${AT.length + 1},1fr);gap:8px}img{width:100%;display:block}</style>${imgs}`);
      await sheet.goto(`file://${html}`);
      await sheet.screenshot({ path: join(OUT, `folha_${deck.slug}.jpg`), type: "jpeg", quality: 82, fullPage: true });
    }
    rmSync(join(OUT, "folha.html"));
    console.log(`capturas em ${OUT}`);
  }
} finally {
  await browser.close();
  await server.close();
}
