// Confere que as apresentações antigas continuam iguais.
//
// Monta decks com o compositor de uma versão anterior (sem a marca de modelo),
// desenha cada slide nas duas versões do código e compara pixel a pixel.
//
//   node --experimental-strip-types scripts/deck-bench/compare-legacy.ts
//
// Opções: --como arquivo (compara o que sai no PDF e nas imagens, em vez da
// tela), --ref 456626a (versão de referência), --themes auto,..., --par 6 e
// --out pasta (padrão: node_modules/.cache/deck-bench/antigos).
// As capturas da versão de referência não mudam: ficam guardadas e a segunda
// execução só desenha a versão atual (--fresh 1 refaz).
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Page } from "playwright";
import type { BenchDeck } from "./decks.ts";
import { arg, CACHE, capture, launch, openPage, pool, ROOT, serve, show } from "./lib.ts";

const REF = arg("ref", "456626a");
const FILE = arg("como", "tela") === "arquivo";
/** Até esta fração dos pixels, as duas capturas são a mesma. */
const SAME = 0.0002;
const OUT = resolve(arg("out", join(CACHE, "antigos")));
// Fora de node_modules: o Node não executa TypeScript lá dentro.
const OLD = join(tmpdir(), `deck-bench-${REF}`);
const SAVED = join(CACHE, `antes-${REF}`);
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

// No arquivo, os slides com foto mudaram de propósito: o zoom lento era capturado
// no meio do caminho e agora sai parado.
const jobs = decks.flatMap((deck) => deck.slides.map((_, i) => ({ deck, i }))).filter(({ deck, i }) => !(FILE && deck.slides[i].content.image_url));
const before = await serve(OLD, `versao-${REF}`);
const after = await serve();
const browser = await launch();
const different: { where: string; share: number }[] = [];
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
if (arg("fresh", "0") === "1") rmSync(SAVED, { recursive: true, force: true });
mkdirSync(SAVED, { recursive: true });
try {
  // A página da versão antiga só abre quando falta alguma captura dela.
  const old = new Map<Page, Promise<Page>>();
  await pool(jobs, +arg("par", "6"), async () => {
    const now = await openPage(browser, after.url);
    now.context.on("close", () => void old.get(now.page)?.then((p) => p.context().close()).catch(() => {}));
    return now;
  }, async ({ deck, i }, page) => {
    // Slides com foto usam o quadro final das animações (o "menos movimento"
    // deles foi corrigido de propósito); os demais, o quadro parado.
    const input = { slide: deck.slides[i], themeId: deck.theme, fontId: deck.fontId, dynamicTheme: deck.dynamicTheme, index: i, noAnimate: !deck.slides[i].content.image_url };
    const saved = join(SAVED, `${createHash("sha1").update(`${FILE ? "arquivo" : ""}${JSON.stringify(input)}`).digest("hex")}.png`);
    const thenPage = () => {
      if (!old.has(page)) old.set(page, openPage(browser, before.url).then((o) => o.page));
      return old.get(page)!;
    };
    const draw = async (p: Page, wait = 0): Promise<Buffer> => {
      if (FILE) return capture(p, input);
      await show(p, input);
      await p.waitForTimeout(wait);
      return p.screenshot({ type: "png" });
    };
    const compare = async (a: Buffer, b: Buffer) => (a.equals(b) ? 0 : difference(page, a, b));
    const [a0, b0] = await Promise.all([
      existsSync(saved) ? readFileSync(saved) : thenPage().then((p) => draw(p)),
      draw(page),
    ]);
    let a = a0, b = b0;
    let share = await compare(a, b);
    // Gráfico ainda se desenhando com a máquina ocupada: confere de novo antes de acusar.
    if (share > SAME) {
      [a, b] = await Promise.all([thenPage().then((p) => draw(p, 1200)), draw(page, 1200)]);
      share = await compare(a, b);
    }
    writeFileSync(saved, a);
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
