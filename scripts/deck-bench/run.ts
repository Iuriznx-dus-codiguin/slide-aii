// Bancada de slides: monta decks dos sete tipos, desenha cada slide com o
// componente do app e mede o que costuma quebrar.
//
//   node --experimental-strip-types scripts/deck-bench/run.ts
//
// Opções (listas separadas por vírgula):
//   --models original,studio   --types escolar,pitch   --images com,sem
//   --lens curto,longo         --modes din,cla         --themes auto,minimalista-branco
//   --catalog 1                no lugar dos decks: todos os modelos de página, variações e desenhos
//   --catalog cheio            slides com tudo ao mesmo tempo, como a edição à mão pode deixar
//   --slides 1-40              só este trecho de cada deck
//   --shots 0                  só mede, sem capturas   --par 6
//   --scale 1                  capturas em tamanho cheio (padrão 0.5, mais rápido)
//   --out pasta                padrão: node_modules/.cache/deck-bench/saida
// O Playwright vem da instalação global (NODE_PATH=$(npm root -g)).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { arrangementOf } from "../../supabase/functions/_shared/arrangement.ts";
import { buildCatalog } from "./catalog.ts";
import { buildDecks, type BenchDeck } from "./decks.ts";
import { arg, CACHE, contrasts, crooked, launch, measure, misfits, openPage, pool, serve, show, type TextItem } from "./lib.ts";
import type { Len } from "./content.ts";

const list = (name: string, fallback: string) => arg(name, fallback).split(",").filter(Boolean);
const OUT = resolve(arg("out", join(CACHE, "saida")));
const SHOTS = arg("shots", "1") === "1";

/** Menor corpo aceito em 1920 px: 13 pt para conteúdo e 10 pt para fonte e rodapé. */
const MIN_SIZE = 26;
const MIN_SMALL = 20;

const CROWDED = arg("catalog", "0") === "cheio";
const CATALOG = CROWDED || arg("catalog", "0") === "1";
const options = {
  models: list("models", "original"),
  types: list("types", ""),
  lens: list("lens", "curto,longo") as Len[],
  images: list("images", "com,sem").map((v) => v === "com"),
  modes: list("modes", "din").map((v) => v === "din"),
  themes: list("themes", "auto"),
};
const decks = CATALOG ? await buildCatalog({ ...options, crowded: CROWDED }) : buildDecks(options);
interface Result { deck: BenchDeck; i: number; misfits: string[]; crooked: string[]; items: (TextItem & { contrast: number | null })[] }
const [first, last = first] = arg("slides", "1-999").split("-").map(Number);
const jobs = decks.flatMap((deck) => deck.slides.map((_, i) => ({ deck, i }))).filter(({ i }) => i + 1 >= first && i < last);
const results: Result[] = [];
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const started = Date.now();
const { server, url } = await serve();
const browser = await launch();
try {
  await pool(jobs, +arg("par", "6"), () => openPage(browser, url, +arg("scale", "0.5")), async ({ deck, i }, page) => {
    await show(page, { slide: deck.slides[i], themeId: deck.theme, fontId: deck.fontId, dynamicTheme: deck.dynamicTheme, index: i });
    const items = await measure(page);
    if (SHOTS) await page.screenshot({ path: join(OUT, `${deck.slug}_${String(i + 1).padStart(2, "0")}.jpg`), type: "jpeg", quality: 85 });
    const contrast = await contrasts(page, items);
    results.push({ deck, i, misfits: await misfits(page), crooked: await crooked(page), items: items.map((it, k) => ({ ...it, contrast: contrast[k] })) });
  });

  // ── Resumo ────────────────────────────────────────────────────────────────
  const problems: { kind: string; where: string; detail: string }[] = [];
  const add = (kind: string, r: Result, detail: string) => {
    const s = r.deck.slides[r.i];
    problems.push({ kind, where: `${r.deck.slug} #${r.i + 1} (${s.layout_template})`, detail });
  };
  for (const r of results) for (const detail of r.misfits) add("desenho fora de medida", r, detail);
  for (const r of results) for (const detail of r.crooked) add("rótulo desalinhado", r, detail);
  for (const r of results) for (const it of r.items) {
    const label = `"${it.text.slice(0, 46)}"`;
    for (const issue of it.issues) add(issue.startsWith("sobre") ? "texto sobre texto" : issue.startsWith("fora") ? "fora do slide" : "texto cortado", r, `${label} ${issue}`);
    const large = it.fontSize >= 32 || (it.fontSize >= 24.9 && it.bold);
    if (it.contrast !== null && it.contrast < (large ? 3 : 4.5)) add("contraste", r, `${label} ${it.contrast}:1 ${it.color}`);
    if (!CROWDED && it.fontSize < (it.small ? MIN_SMALL : MIN_SIZE) - 0.1) add("texto pequeno", r, `${label} ${it.fontSize}px`);
  }
  for (const deck of CATALOG ? [] : decks) {
    const keys = deck.slides.map((s) => arrangementOf({ type: s.slide_type, layout: s.layout_template, c: s.content }).key);
    keys.forEach((key, i) => { if (i && key === keys[i - 1]) problems.push({ kind: "layout repetido", where: `${deck.slug} #${i + 1}`, detail: key }); });
  }

  const kinds = new Map<string, typeof problems>();
  for (const p of problems) kinds.set(p.kind, [...(kinds.get(p.kind) ?? []), p]);
  console.log(`${jobs.length} slides de ${decks.length} decks em ${Math.round((Date.now() - started) / 1000)} s`);
  if (!problems.length) console.log("nenhum problema");
  for (const [kind, all] of kinds) {
    console.log(`\n${kind}: ${all.length} em ${new Set(all.map((p) => p.where)).size} slides`);
    for (const p of all.slice(0, +arg("show", "6"))) console.log(`  ${p.where}: ${p.detail}`);
  }
  writeFileSync(join(OUT, "resultado.json"), JSON.stringify({ problems, slides: results.map((r) => ({ deck: r.deck.slug, i: r.i + 1, layout: r.deck.slides[r.i].layout_template, items: r.items })) }));

  // ── Folhas de contato (uma por deck) ──────────────────────────────────────
  if (SHOTS && !CATALOG) {
    const sheet = await browser.newPage({ viewport: { width: 1960, height: 600 } });
    for (const deck of decks) {
      const imgs = deck.slides.map((_, i) => `<img src="file://${join(OUT, `${deck.slug}_${String(i + 1).padStart(2, "0")}.jpg`)}">`).join("");
      const html = join(OUT, "folha.html");
      writeFileSync(html, `<style>body{margin:0;padding:10px;background:#777;display:grid;grid-template-columns:repeat(4,1fr);gap:10px}img{width:100%;display:block}</style>${imgs}`);
      await sheet.goto(`file://${html}`);
      await sheet.screenshot({ path: join(OUT, `folha_${deck.slug}.jpg`), type: "jpeg", quality: 85, fullPage: true });
    }
    rmSync(join(OUT, "folha.html"));
  }
  if (SHOTS) console.log(`\ncapturas em ${OUT}`);
} finally {
  await browser.close();
  await server.close();
}
