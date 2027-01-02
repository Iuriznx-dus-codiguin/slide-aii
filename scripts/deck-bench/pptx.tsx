// Página da bancada do PowerPoint: exporta um deck como o app exporta, confere o
// arquivo e compara os desenhos.
import "../../src/index.css";
import { exportPresentationToPptx } from "../../src/lib/exportPptx";

interface Deck { slug: string; theme: string; fontId: string; dynamicTheme: Record<string, unknown> | null; slides: never[] }

/** Metade do slide, em EMU². */
const HALF = (12_192_000 * 6_858_000) / 2;

/** Confere o XML de um slide. `before`: nomes que se ligam ao slide anterior. */
function inspect(xml: string, { index, dynamic, marked, before }: { index: number; dynamic: boolean; marked: boolean; before: string[] }) {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const issues: string[] = [];
  if (doc.querySelector("parsererror")) return { issues: ["XML inválido"], linked: [], entering: 0, objects: 0 };
  const all = (name: string) => [...doc.getElementsByTagName(name)];
  const objects = all("p:cNvPr").filter((n) => /^p:nv(Sp|Pic)Pr$/.test(n.parentElement!.nodeName));
  const repeated = (values: (string | null)[]) => [...new Set(values.filter((v, i) => values.indexOf(v) !== i))];
  const names = objects.map((n) => n.getAttribute("name"));
  const ids = objects.map((n) => n.getAttribute("id"));
  for (const v of repeated(names)) issues.push(`nome repetido: ${v}`);
  for (const v of repeated(ids)) issues.push(`id repetido: ${v}`);
  const nameOf = new Map(ids.map((id, i) => [id, names[i]]));
  const targets = [...new Set(all("p:spTgt").map((n) => n.getAttribute("spid")))];
  for (const id of targets) if (!nameOf.has(id)) issues.push(`animação de objeto que não existe: ${id}`);
  const linked = (names as string[]).filter((n) => n.startsWith("!!"));
  for (const id of targets) if (before.includes(nameOf.get(id)!)) issues.push(`veio do slide anterior e entra de novo: ${nameOf.get(id)}`);
  const order = [...doc.documentElement.children].map((n) => n.nodeName).join(" ");
  if (!/^p:cSld p:clrMapOvr mc:AlternateContent( p:timing)?$/.test(order)) issues.push(`ordem do slide: ${order}`);
  const morph = all("p159:morph").length > 0;
  if (morph !== (dynamic && index > 0)) issues.push(morph ? "Transformar fora do modo dinâmico" : "sem Transformar");
  if (!dynamic && linked.length) issues.push("peça ligada fora do modo dinâmico");
  if (!marked && targets.length) issues.push("entrada animada em apresentação antiga");
  // O título e o que cobre a tela já chegam com a troca de slide: sem mais nada, não há o que entrar.
  const later = objects.filter((n, i) => {
    const size = [...n.parentElement!.parentElement!.getElementsByTagName("a:ext")].find((e) => e.hasAttribute("cx"))!;
    return !/^(Título|!!titulo)/.test(names[i]!) && +size.getAttribute("cx")! * +size.getAttribute("cy")! < HALF;
  });
  if (marked && index && later.length && !targets.length && !linked.some((n) => before.includes(n))) issues.push("nada entra nem se move");
  return { issues, linked, entering: targets.length, objects: objects.length };
}

const read = async (src: string, W: number) => {
  const bmp = await createImageBitmap(await (await fetch(src)).blob());
  const ctx = new OffscreenCanvas(W, (W * 9) / 16).getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, W, (W * 9) / 16);
  return ctx.getImageData(0, 0, W, (W * 9) / 16).data;
};
/** O pixel `i` de uma imagem e o `j` da outra têm cores diferentes? */
const far = (p: Uint8ClampedArray, i: number, q: Uint8ClampedArray, j: number) =>
  Math.abs(p[i * 4] - q[j * 4]) > 24 || Math.abs(p[i * 4 + 1] - q[j * 4 + 1]) > 24 || Math.abs(p[i * 4 + 2] - q[j * 4 + 2]) > 24;

/** Parte do slide que muda entre as duas imagens, em manchas: a borda das formas não conta. */
async function compare(a: string, b: string) {
  const W = 480, H = 270;
  const [p, q] = await Promise.all([read(a, W), read(b, W)]);
  const off = Array.from({ length: W * H }, (_, i) => far(p, i, q, i));
  let n = 0;
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) if ([-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => off[(y + dy) * W + x + dx]))) n++;
  return n / off.length;
}

/**
 * O pedaço de 40 × 40 em que mais muda: pega um ícone cortado, que some na conta
 * do slide inteiro. Um pixel muda quando a cor dele não cabe entre as dos vizinhos
 * na outra imagem, e só contam manchas de 2 × 2: o desenho que andou uma fração de
 * pixel passa. As `photos` (x, y, largura, altura) ficam fora: têm detalhe demais.
 */
async function worstSpot(a: string, b: string, photos: number[][]) {
  const W = 1920, H = 1080, S = 20, COLS = W / S + 1;
  const [p, q] = await Promise.all([read(a, W), read(b, W)]);
  const around = [0, -W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1];
  const fits = (u: Uint8ClampedArray, v: Uint8ClampedArray, i: number) => [0, 1, 2].every((c) => {
    const near = around.map((d) => v[(i + d) * 4 + c]).filter((n) => n !== undefined);
    return u[i * 4 + c] >= Math.min(...near) - 24 && u[i * 4 + c] <= Math.max(...near) + 24;
  });
  const off = Array.from({ length: W * H }, (_, i) => {
    if (!far(p, i, q, i) || (fits(p, q, i) && fits(q, p, i))) return false;
    const x = i % W, y = Math.floor(i / W);
    return !photos.some(([l, t, w, h]) => x >= l - 2 && x <= l + w + 2 && y >= t - 2 && y <= t + h + 2);
  });
  const cells = new Uint16Array(COLS * (H / S + 1));
  off.forEach((v, i) => { if (v && off[i + 1] && off[i + W] && off[i + W + 1]) cells[Math.floor(i / W / S) * COLS + Math.floor((i % W) / S)]++; });
  let worst = 0;
  for (let i = 0; i + COLS + 1 < cells.length; i++) worst = Math.max(worst, cells[i] + cells[i + 1] + cells[i + COLS] + cells[i + COLS + 1]);
  return worst;
}

(window as unknown as { bench: unknown }).bench = {
  inspect, compare, worstSpot,
  save: (deck: Deck) => exportPresentationToPptx({ title: deck.slug, slides: deck.slides, themeId: deck.theme, fontId: deck.fontId, dynamicTheme: deck.dynamicTheme }),
};
