// Bancada do PowerPoint: exporta os decks como o app exporta e confere o arquivo.
//
//   node --experimental-strip-types scripts/deck-bench/pptx.ts
//
// Em cada slide: nomes e ids sem repetição, animação só de objeto que existe,
// troca certa para o modo, e o que se liga ao slide anterior. Com o LibreOffice
// e o pdftoppm instalados, abre o arquivo e compara o desenho com a tela, sem o
// texto (a fonte pode não estar instalada). O desenho do capturador, que é o do
// PDF e das imagens, passa pela mesma comparação.
//
// Opções:
//   --models, --types, --images, --lens, --modes, --themes, --catalog   como em run.ts
//   --old 1       sem a marca de modelo, como as apresentações antigas
//   --draw 0      só a estrutura     --par 3
//   --limit 0.2   maior diferença aceita no desenho, em % dos pixels
//   --spot 10     o mesmo para o PDF, em pixels do pedaço de 40 × 40 que mais muda
//   --out pasta   padrão: node_modules/.cache/deck-bench/powerpoint
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import JSZip from "jszip";
import type { Page } from "playwright";
import { buildCatalog } from "./catalog.ts";
import type { Len } from "./content.ts";
import { buildDecks, type BenchDeck } from "./decks.ts";
import { arg, CACHE, capture, launch, openPage, pool, serve, show } from "./lib.ts";

const run = promisify(execFile);
const list = (name: string, fallback: string) => arg(name, fallback).split(",").filter(Boolean);
const OUT = resolve(arg("out", join(CACHE, "powerpoint")));
const LIMIT = +arg("limit", "0.2") / 100;
const SPOT = +arg("spot", "10");
const PAR = +arg("par", "3");
const OLD = arg("old", "0") === "1";
const has = (cmd: string) => { try { execFileSync("which", [cmd]); return true; } catch { return false; } };
const DRAW = arg("draw", "1") === "1" && has("soffice") && has("pdftoppm");
if (!DRAW && arg("draw", "1") === "1") console.log("sem LibreOffice ou pdftoppm: só a estrutura");

const catalog = arg("catalog", "0");
const options = {
  models: list("models", "original,studio"), types: list("types", ""), lens: list("lens", "curto") as Len[],
  images: list("images", "com,sem").map((v) => v === "com"), modes: list("modes", "din").map((v) => v === "din"), themes: list("themes", "auto"),
};
let decks: BenchDeck[] = catalog === "0" ? buildDecks(options) : await buildCatalog({ ...options, crowded: catalog === "cheio" });
// O catálogo é um deck só, com mais de cem slides: em pedaços, cabe na memória e anda em paralelo.
decks = decks.flatMap((d) => Array.from({ length: Math.ceil(d.slides.length / 24) }, (_, k) => ({ ...d, slug: d.slides.length > 24 ? `${d.slug}_${k + 1}` : d.slug, slides: d.slides.slice(k * 24, k * 24 + 24) })));
if (OLD) for (const s of decks.flatMap((d) => d.slides)) delete s.content.design;

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const bench = <T>(page: Page, name: string, ...args: unknown[]) =>
  page.evaluate(([n, a]) => (window as unknown as { bench: Record<string, (...v: unknown[]) => unknown> }).bench[n as string](...(a as unknown[])), [name, args] as const) as Promise<T>;

/** O slide na tela do navegador, só o desenho: o texto continua no lugar, sem cor. */
async function screen(page: Page, input: unknown): Promise<Buffer> {
  await show(page, input);
  await page.evaluate(() => {
    const words = new Highlight();
    const walker = document.createTreeWalker(document.getElementById("stage")!, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!(n.parentElement instanceof SVGElement)) { const r = new Range(); r.selectNodeContents(n); words.add(r); }
    CSS.highlights.set("bench-words", words);
  });
  return page.screenshot({ type: "png" });
}
const HIDE_WORDS = "::highlight(bench-words) { color: transparent; -webkit-text-fill-color: transparent; text-shadow: none; text-decoration-color: transparent; }";

const problems: { where: string; detail: string }[] = [];
const total = { slides: 0, objects: 0, entering: 0, linked: 0 };
const worst = { powerpoint: 0, pdf: 0, spot: 0 };
const started = Date.now();
const { server, url } = await serve();
const browser = await launch();
const screens = new Map<Page, Promise<Page>>();
try {
  await pool(decks, PAR, () => openPage(browser, url.replace("page.html", "pptx.html"), 1), async (deck, page) => {
    if (DRAW && !screens.has(page)) {
      screens.set(page, openPage(browser, url, 1).then(async (o) => (await o.page.addStyleTag({ content: HIDE_WORDS }), o.page)));
      page.context().on("close", () => void screens.get(page)!.then((p) => p.context().close()).catch(() => {}));
    }
    const dir = join(OUT, deck.slug);
    mkdirSync(dir);
    const wait = page.waitForEvent("download", { timeout: 100_000 });
    const [download] = await Promise.all([wait, bench<void>(page, "save", deck)]);
    await download.saveAs(join(dir, "deck.pptx"));

    const zip = await JSZip.loadAsync(readFileSync(join(dir, "deck.pptx")));
    if (Object.values(zip.files).some((f) => f.dir)) problems.push({ where: deck.slug, detail: "arquivo com pasta vazia" });
    let before: string[] = [];
    for (let i = 0; i < deck.slides.length; i++) {
      const path = `ppt/slides/slide${i + 1}.xml`;
      const xml = await zip.file(path)!.async("string");
      const seen = await bench<{ issues: string[]; linked: string[]; entering: number; objects: number }>(page, "inspect", xml, { index: i, dynamic: deck.dynamic, marked: !OLD, before });
      for (const detail of seen.issues) problems.push({ where: `${deck.slug} #${i + 1} (${deck.slides[i].layout_template})`, detail });
      total.slides++; total.objects += seen.objects; total.entering += seen.entering; total.linked += seen.linked.filter((n) => before.includes(n)).length;
      before = seen.linked;
      // Sem as caixas de texto, a comparação é só do desenho.
      if (DRAW) zip.file(path, xml.replace(/<p:sp>(?:(?!<\/p:sp>)[\s\S])*?txBox="1"[\s\S]*?<\/p:sp>/g, ""));
    }
    if (!DRAW) return;
    writeFileSync(join(dir, "desenho.pptx"), await zip.generateAsync({ type: "nodebuffer" }));
    await run("soffice", [`-env:UserInstallation=file://${dir}/perfil`, "--headless", "--convert-to", "pdf", "--outdir", dir, join(dir, "desenho.pptx")], { timeout: 100_000 });
    await run("pdftoppm", ["-r", "96", "-png", join(dir, "desenho.pdf"), join(dir, "p")]);
    rmSync(join(dir, "perfil"), { recursive: true, force: true });
    const drawn = readdirSync(dir).filter((f) => /^p-\d+\.png$/.test(f)).sort();
    for (let i = 0; i < deck.slides.length; i++) {
      const input = { slide: deck.slides[i], themeId: deck.theme, fontId: deck.fontId, dynamicTheme: deck.dynamicTheme, index: i };
      const browserPage = await screens.get(page)!;
      const seen = await screen(browserPage, input);
      const data = (png: Buffer) => `data:image/png;base64,${png.toString("base64")}`;
      const photos = await browserPage.evaluate(() => [...document.querySelectorAll("#stage img")].map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
      for (const [name, png] of [["powerpoint", readFileSync(join(dir, drawn[i]))], ["pdf", await capture(browserPage, input, true)]] as const) {
        const share = await bench<number>(page, "compare", data(seen), data(png));
        // O PDF sai do mesmo navegador: dá para olhar de perto.
        const spot = name === "pdf" ? await bench<number>(page, "worstSpot", data(seen), data(png), photos) : 0;
        worst[name] = Math.max(worst[name], share);
        worst.spot = Math.max(worst.spot, spot);
        if (share <= LIMIT && spot <= SPOT) continue;
        problems.push({ where: `${deck.slug} #${i + 1} (${deck.slides[i].layout_template})`, detail: `desenho do ${name} diferente da tela em ${(share * 100).toFixed(2)}% dos pixels${spot ? `, ${spot} num pedaço só` : ""}` });
        const n = String(i + 1).padStart(2, "0");
        writeFileSync(join(dir, `${n}_tela.png`), seen);
        writeFileSync(join(dir, `${n}_${name}.png`), png);
      }
      rmSync(join(dir, drawn[i]));
    }
    if (existsSync(join(dir, "desenho.pdf"))) rmSync(join(dir, "desenho.pdf"));
  });
} finally {
  await browser.close();
  await server.close();
}
console.log(`${total.slides} slides de ${decks.length} arquivos em ${Math.round((Date.now() - started) / 1000)} s: ${total.objects} objetos, ${total.linked} levados de um slide ao outro, ${total.entering} entradas`);
if (DRAW) console.log(`maior diferença para a tela: PowerPoint ${(worst.powerpoint * 100).toFixed(2)}% dos pixels, PDF ${(worst.pdf * 100).toFixed(2)}% (${worst.spot} num pedaço só)`);
if (!problems.length) console.log("nenhum problema");
for (const p of problems.slice(0, +arg("show", "30"))) console.log(`  ${p.where}: ${p.detail}`);
if (problems.length > +arg("show", "30")) console.log(`  … e mais ${problems.length - +arg("show", "30")}`);
if (problems.length) console.log(`arquivos em ${OUT}`);
process.exitCode = problems.length ? 1 : 0;
