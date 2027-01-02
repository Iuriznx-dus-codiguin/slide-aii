// Vídeo como conteúdo: passa pelos slides com vídeo no palco do visualizador e
// confere que ele começa depois da entrada, cobre exatamente a capa e para na
// saída. O vídeo é gravado na própria página; nada é buscado fora.
//
//   node --experimental-strip-types scripts/deck-bench/clip.ts
//
// Opções:
//   --models, --types, --modes   como em run.ts    --layouts video,full-image
//   --check ritmo   um deck por vez, com e sem vídeo: compara os quadros lentos das trocas
//   --par 3   --out pasta
import { mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import type { Page } from "playwright";
import { buildDecks, type BenchDeck } from "./decks.ts";
import { arg, CACHE, launch, openPage, pool, serve } from "./lib.ts";

const list = (name: string, fallback: string) => arg(name, fallback).split(",").filter(Boolean);
const OUT = resolve(arg("out", join(CACHE, "video")));
const RHYTHM = arg("check", "vídeo") === "ritmo";
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const decks = buildDecks({ models: list("models", "original,studio"), types: list("types", ""), lens: ["curto"], images: [true], modes: list("modes", "din").map((v) => v === "din"), themes: ["auto"] });
const layouts = list("layouts", "video");
const { server, url } = await serve();
const browser = await launch();
const problems: string[] = [];
const started = Date.now();
const open = () => openPage(browser, url.replace("page.html", "motion.html"), 0.5, { reducedMotion: "no-preference" });

type Bench = { clip(): Promise<{ url: string; poster: string }>; load(d: unknown): void; timed(i: number, ms: number): Promise<number[]>; fonts(): Promise<void> };
declare const window: { bench: Bench };

/** O deck da bancada com os slides de vídeo entre os dele. */
function film(deck: BenchDeck, video: { url: string; poster: string }) {
  const [, second, third] = deck.slides;
  const { design, transition } = second.content;
  const filmed = layouts.flatMap((layout_template) => ["a", "b"].map((layout_variant) => ({
    slide_type: "image_text", layout_template,
    content: { headline: "O mar de perto", subtitle: "A força do vento vira movimento", design, transition, layout_variant, image_url: video.poster, video },
  })));
  return [second, ...filmed.flatMap((s) => [s, third])];
}

async function start(page: Page, deck: BenchDeck, slides: unknown[], playing: boolean, video: unknown) {
  // O fundo dos slides de texto do Original também pede um vídeo: recebe o mesmo.
  await page.route("**/functions/v1/**", (r) => r.fulfill({ headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }, json: video as object }));
  await page.evaluate(async (d) => { window.bench.load(d); await window.bench.fonts(); }, { ...deck, slug: `${deck.slug}-${playing}`, slides, playing });
  await page.waitForTimeout(1200);
}
const playingClip = (page: Page) => page.waitForFunction(() => {
  const v = document.querySelector<HTMLVideoElement>("[data-photo] video");
  return !!v && v.currentTime > 0 && !v.paused && getComputedStyle(v).opacity === "1";
}, undefined, { timeout: 6000 });

async function check(deck: BenchDeck, page: Page) {
  const slides = film(deck, video);
  await start(page, deck, slides, true, video);
  for (let i = 1; i < slides.length; i++) {
    const { layout_template, content } = slides[i];
    const where = `${deck.slug} ${layout_template}/${content.layout_variant ?? ""}`;
    await page.evaluate((n) => window.bench.timed(n, 800), i);
    // O slide que saiu fica um instante embaixo do novo; o vídeo dele já parou.
    const early = await page.evaluate(() => [...document.querySelectorAll<HTMLVideoElement>("[data-photo] video")].some((v) => !v.paused));
    if (early) problems.push(`${where}: vídeo tocando durante a troca`);
    if (!content.video) continue;
    if (!await playingClip(page).then(() => true, () => false)) { problems.push(`${where}: o vídeo não tocou`); continue; }
    problems.push(...(await page.evaluate(() => {
      const v = document.querySelector<HTMLVideoElement>("[data-photo] video")!, a = v.getBoundingClientRect(), b = v.closest("[data-photo]")!.getBoundingClientRect();
      const off = Math.abs(a.width - b.width) + Math.abs(a.height - b.height) + Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
      return [...(v.muted && v.loop ? [] : ["com som ou sem repetição"]), ...(off > 2 ? ["não cobre a capa"] : [])];
    })).map((issue) => `${where}: ${issue}`));
    await page.screenshot({ path: join(OUT, `${deck.slug}_${layout_template}_${content.layout_variant}.jpg`), type: "jpeg", quality: 85 });
  }
}

/** Quadros acima de 50 ms nas trocas, com o vídeo tocando e só com a capa. */
async function rhythm(deck: BenchDeck, page: Page) {
  const slides = film(deck, video);
  for (const playing of [false, true]) {
    await start(page, deck, slides, playing, video);
    const gaps: number[] = [];
    for (let i = 1; i < slides.length; i++) {
      gaps.push(...await page.evaluate((n) => window.bench.timed(n, 1000), i));
      if (playing && slides[i].content.video) await playingClip(page).catch(() => problems.push(`${deck.slug}: o vídeo não tocou`));
      else await page.waitForTimeout(700);
    }
    const slow = gaps.filter((g) => g > 50).length;
    console.log(`${deck.slug} ${playing ? "com vídeo" : "só a capa"}: ${slow} de ${gaps.length} quadros acima de 50 ms (${((slow / gaps.length) * 100).toFixed(1)}%), pior ${Math.round(Math.max(...gaps))} ms`);
  }
}

let video: Awaited<ReturnType<Bench["clip"]>>;
try {
  const { page, context } = await open();
  video = await page.evaluate(() => window.bench.clip());
  await context.close();
  await pool(decks, RHYTHM ? 1 : +arg("par", "3"), open, RHYTHM ? rhythm : check);
  console.log(`${decks.length} decks em ${Math.round((Date.now() - started) / 1000)} s`);
  console.log(problems.length ? `${problems.length} problemas\n  ${problems.slice(0, 30).join("\n  ")}` : "nenhum problema");
} finally {
  await browser.close();
  await server.close();
}
