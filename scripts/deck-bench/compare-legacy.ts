// Confere que as apresentações antigas continuam iguais.
//
// Monta decks com o compositor de uma versão anterior (sem a marca de modelo),
// desenha cada slide nas duas versões do código e compara pixel a pixel.
//
//   node --experimental-strip-types scripts/deck-bench/compare-legacy.ts
//
// Opções: --ref 456626a (versão de referência), --themes auto,..., --par 6 e
// --out pasta (padrão: node_modules/.cache/deck-bench/antigos).
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "playwright";
import type { BenchDeck } from "./decks.ts";
import { arg, CACHE, launch, openPage, pool, ROOT, serve, show } from "./lib.ts";

const REF = arg("ref", "456626a");
/** Até esta fração dos pixels, as duas capturas são a mesma. */
const SAME = 0.0002;
const OUT = resolve(arg("out", join(CACHE, "antigos")));
// Fora de node_modules: o Node não executa TypeScript lá dentro.
const OLD = join(tmpdir(), `deck-bench-${REF}`);
const here = dirname(fileURLToPath(import.meta.url));

if (!existsSync(join(OLD, "src"))) {
  mkdirSync(OLD, { recursive: true });
  const tar = execFileSync("git", ["-C", ROOT, "archive", REF], { maxBuffer: 1 << 29 });
  execFileSync("tar", ["-x", "-C", OLD], { input: tar });
  symlinkSync(join(ROOT, "node_modules"), join(OLD, "node_modules"));
}
rmSync(join(OLD, "scripts/deck-bench"), { recursive: true, force: true });
cpSync(here, join(OLD, "scripts/deck-bench"), { recursive: true });
const decks: BenchDeck[] = JSON.parse(execFileSync(
  process.execPath,
  ["--experimental-strip-types", "--no-warnings", join(OLD, "scripts/deck-bench/dump.ts"), arg("themes", "auto,elegante-escuro,minimalista-branco")],
  { maxBuffer: 1 << 28 },
).toString());

/** Fração de pixels diferentes entre as duas capturas (tolerância de 6 em 255 por canal). */
const difference = (page: Page, a: Buffer, b: Buffer) => page.evaluate(async ([x, y]) => {
  const read = async (data: string) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const ctx = new OffscreenCanvas(bmp.width, bmp.height).getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    return ctx.getImageData(0, 0, bmp.width, bmp.height).data;
  };
  const [p, q] = await Promise.all([read(x), read(y)]);
  let n = 0;
  for (let i = 0; i < p.length; i += 4) if (Math.max(Math.abs(p[i] - q[i]), Math.abs(p[i + 1] - q[i + 1]), Math.abs(p[i + 2] - q[i + 2])) > 6) n++;
  return n / (p.length / 4);
}, [a.toString("base64"), b.toString("base64")]);

const jobs = decks.flatMap((deck) => deck.slides.map((_, i) => ({ deck, i })));
const before = await serve(OLD, `versao-${REF}`);
const after = await serve();
const browser = await launch();
const different: { where: string; share: number }[] = [];
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
try {
  const old = new Map<Page, Page>();
  await pool(jobs, +arg("par", "6"), async () => {
    const now = await openPage(browser, after.url);
    const then = await openPage(browser, before.url);
    old.set(now.page, then.page);
    now.context.on("close", () => void then.context.close().catch(() => {}));
    return now;
  }, async ({ deck, i }, page) => {
    // Slides com foto usam o quadro final das animações (o "menos movimento"
    // deles foi corrigido de propósito); os demais, o quadro parado.
    const input = { slide: deck.slides[i], themeId: deck.theme, fontId: deck.fontId, dynamicTheme: deck.dynamicTheme, index: i, noAnimate: !deck.slides[i].content.image_url };
    const then = old.get(page)!;
    await Promise.all([show(page, input), show(then, input)]);
    const capture = () => Promise.all([then.screenshot({ type: "png" }), page.screenshot({ type: "png" })]);
    let [a, b] = await capture();
    let share = await difference(page, a, b);
    // Gráfico ainda se desenhando com a máquina ocupada: confere de novo antes de acusar.
    if (share > SAME) {
      await page.waitForTimeout(1200);
      [a, b] = await capture();
      share = await difference(page, a, b);
    }
    if (share > SAME) {
      const name = `${deck.slug}_${String(i + 1).padStart(2, "0")}`;
      writeFileSync(join(OUT, `${name}_antes.png`), a);
      writeFileSync(join(OUT, `${name}_agora.png`), b);
      different.push({ where: `${name} (${deck.slides[i].layout_template})`, share });
    }
  });
} finally {
  await browser.close();
  await Promise.all([before.server.close(), after.server.close()]);
}
console.log(`${jobs.length - different.length} de ${jobs.length} slides antigos iguais aos da versão ${REF}`);
for (const d of different.sort((a, b) => b.share - a.share)) console.log(`  ${d.where}: ${(d.share * 100).toFixed(2)}% dos pixels`);
if (different.length) console.log(`capturas das diferenças em ${OUT}`);
process.exitCode = different.length ? 1 : 0;
