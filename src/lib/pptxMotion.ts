// Movimento e acabamento do arquivo do PowerPoint.
//
// A biblioteca que monta o .pptx não escreve troca de slide, animação, degradê
// nem cantos de foto. Estas funções completam o XML de cada slide depois que ele
// foi montado:
//   • modo dinâmico → Transformar (Morph): o PowerPoint leva cada objeto com
//     nome "!!…" até o de mesmo nome no slide seguinte, como na tela;
//   • modo clássico → a troca do PowerPoint mais próxima de cada transição;
//   • o que é novo no slide entra em ordem de leitura, sozinho, sem clique.
// Versões sem o Transformar mostram um fade no lugar.
import JSZip from "jszip";
import { FONTS } from "@/lib/slugify";
import type { SlideTransition } from "@/lib/slideTransitions";

const EMU = 914400 / 144; // px do slide de 1920 → EMU
const NS = {
  mc: "http://schemas.openxmlformats.org/markup-compatibility/2006",
  p14: "http://schemas.microsoft.com/office/powerpoint/2010/main",
  p159: "http://schemas.microsoft.com/office/powerpoint/2015/09/main",
};

/** Objetos com o mesmo nome em slides vizinhos, começado por "!!", se transformam um no outro. */
export const MORPH_PREFIX = "!!";

// ── Troca de slide ───────────────────────────────────────────────────

/** Efeito e, quando ele só existe a partir do PowerPoint 2010, o que o substitui. */
const CLASSIC: Record<Exclude<SlideTransition, "dynamic">, [effect: string, older?: string]> = {
  mosaic: ['<p:checker dir="horz"/>'],
  iris: ["<p:circle/>"],
  shatter: ["<p:dissolve/>"],
  ribbon: ['<p:comb dir="horz"/>'],
  blinds: ['<p:blinds dir="vert"/>'],
  fold: ['<p14:flip dir="l"/>', '<p:push dir="l"/>'],
  portal: ['<p14:warp dir="in"/>', '<p:zoom dir="in"/>'],
  wipe: ['<p:wipe dir="r"/>'],
  split: ['<p:split orient="horz" dir="out"/>'],
  morph: ["<p:fade/>"],
  stack: ['<p:cover dir="u"/>'],
  letterbox: ['<p:fade thruBlk="1"/>'],
};
const FADE = "<p:fade/>";

const change = (needs: "p14" | "p159", effect: string, ms: number, older: string) =>
  `<mc:AlternateContent xmlns:mc="${NS.mc}"><mc:Choice xmlns:p14="${NS.p14}"${needs === "p14" ? "" : ` xmlns:${needs}="${NS[needs]}"`} Requires="${needs}">`
  + `<p:transition spd="slow" p14:dur="${ms}">${effect}</p:transition></mc:Choice>`
  + `<mc:Fallback><p:transition spd="med">${older}</p:transition></mc:Fallback></mc:AlternateContent>`;

interface Opening {
  /** Abre a apresentação: não há de onde transformar. */
  first?: boolean;
  /** Cada slide é uma imagem só: nada para mover. */
  images?: boolean;
}

/** Troca do PowerPoint para a transição que a tela usa ao entrar no slide. */
export function transitionXml(transition: SlideTransition, { first, images }: Opening = {}): string {
  if (transition === "dynamic") return first || images ? change("p14", FADE, 600, FADE) : change("p159", '<p159:morph option="byObject"/>', 900, FADE);
  const [effect, older = effect] = CLASSIC[transition];
  return change("p14", effect, 1000, older);
}

// ── Entrada em ordem de leitura ──────────────────────────────────────

/** Objeto do slide no PowerPoint, com o lugar dele na tela (px de 1920). */
export interface PptxObject {
  name: string;
  /** Posição na leitura do slide. */
  order: number;
  x: number;
  y: number;
  w: number;
  h: number;
  title?: boolean;
  /** Forma com lugar próprio (cartão, painel, foto): o que está dentro entra com ela. */
  slot?: boolean;
}

const SLIDE_AREA = 1920 * 1080;
const holds = (box: PptxObject, o: PptxObject) => {
  const x = o.x + o.w / 2, y = o.y + o.h / 2;
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
};

/**
 * Quem entra em cada passo. O título já chega com o slide; o que ocupa mais da
 * metade dele também, para a troca não mostrar um slide vazio; e o que veio do
 * slide anterior (`kept`) viaja em vez de entrar.
 */
export function readingSteps(objects: PptxObject[], kept: Set<string>): string[][] {
  const wide = (o: PptxObject) => o.w * o.h > SLIDE_AREA / 2;
  const frames = objects.filter((o) => o.slot && !wide(o));
  const steps = new Map<number, string[]>();
  for (const o of [...objects].sort((a, b) => a.order - b.order)) {
    if (o.title || wide(o) || kept.has(o.name)) continue;
    // A menor moldura em volta: cartão dentro de painel conta como cartão.
    const frame = frames.filter((f) => f !== o && f.w * f.h > o.w * o.h && holds(f, o)).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    const turn = o.slot || !frame ? o.order : frame.order;
    steps.set(turn, [...(steps.get(turn) ?? []), o.name]);
  }
  return [...steps].sort(([a], [b]) => a - b).map(([, names]) => names);
}

/** "Apagar": revela a peça a partir de um lado, como a barra que cresce na tela. */
const WIPE = { top: [1, "up"], right: [2, "right"], bottom: [4, "down"], left: [8, "left"] } as const;
export type Edge = keyof typeof WIPE;

const ENTER_MS = 450;
/** Intervalo entre passos, e o tempo do último: um slide cheio não faz ninguém esperar. */
const STEP_MS = 100;
const LAST_MS = 1200;

interface Target {
  id: string;
  /** Aceita texto: o PowerPoint lista à parte. */
  text: boolean;
  /** Forma com cor ou borda: o fundo entra junto. */
  box: boolean;
  grows?: Edge;
}

/** Linha do tempo que o PowerPoint escreve para "Surgir" e "Apagar", começando sozinha depois da troca. */
function timingXml(steps: Target[][]): string {
  let id = 4;
  const gap = Math.min(STEP_MS, Math.floor(LAST_MS / Math.max(1, steps.length - 1)));
  const effects = steps.flatMap((targets, k) => targets.map((t, i) => {
    const target = `<p:tgtEl><p:spTgt spid="${t.id}"/></p:tgtEl>`;
    const [subtype, side] = t.grows ? WIPE[t.grows] : [0];
    return `<p:par><p:cTn id="${++id}" presetID="${side ? 22 : 10}" presetClass="entr" presetSubtype="${subtype}" fill="hold"${t.text ? ' grpId="0"' : ""} nodeType="${k + i ? "with" : "after"}Effect">`
      + `<p:stCondLst><p:cond delay="${k * gap}"/></p:stCondLst><p:childTnLst>`
      + `<p:set><p:cBhvr><p:cTn id="${++id}" dur="1" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst></p:cTn>${target}<p:attrNameLst><p:attrName>style.visibility</p:attrName></p:attrNameLst></p:cBhvr><p:to><p:strVal val="visible"/></p:to></p:set>`
      + `<p:animEffect transition="in" filter="${side ? `wipe(${side})` : "fade"}"><p:cBhvr><p:cTn id="${++id}" dur="${ENTER_MS}"/>${target}</p:cBhvr></p:animEffect>`
      + "</p:childTnLst></p:cTn></p:par>";
  })).join("");
  const texts = steps.flat().filter((t) => t.text).map((t) => `<p:bldP spid="${t.id}" grpId="0"${t.box ? ' animBg="1"' : ""}/>`).join("");
  const move = (event: string) => `<p:cond evt="${event}" delay="0"><p:tgtEl><p:sldTgt/></p:tgtEl></p:cond>`;
  return '<p:timing><p:tnLst><p:par><p:cTn id="1" dur="indefinite" restart="never" nodeType="tmRoot"><p:childTnLst>'
    + '<p:seq concurrent="1" nextAc="seek"><p:cTn id="2" dur="indefinite" nodeType="mainSeq"><p:childTnLst>'
    + '<p:par><p:cTn id="3" fill="hold"><p:stCondLst><p:cond delay="indefinite"/><p:cond evt="onBegin" delay="0"><p:tn val="2"/></p:cond></p:stCondLst><p:childTnLst>'
    + `<p:par><p:cTn id="4" fill="hold"><p:stCondLst><p:cond delay="0"/></p:stCondLst><p:childTnLst>${effects}</p:childTnLst></p:cTn></p:par>`
    + "</p:childTnLst></p:cTn></p:par>"
    + `</p:childTnLst></p:cTn><p:prevCondLst>${move("onPrev")}</p:prevCondLst><p:nextCondLst>${move("onNext")}</p:nextCondLst></p:seq>`
    + `</p:childTnLst></p:cTn></p:par></p:tnLst>${texts ? `<p:bldLst>${texts}</p:bldLst>` : ""}</p:timing>`;
}

export interface SlideMotion extends Opening {
  transition: SlideTransition;
  /** Nomes dos objetos que entram em cada passo (readingSteps). */
  steps?: string[][];
  /** Lado preso dos que crescem, pelo nome. */
  grows?: Record<string, Edge | undefined>;
}

const AFTER = "</p:clrMapOvr>";

/** Põe a troca de slide e a entrada dos objetos no XML do slide. */
export function withMotion(xml: string, { transition, steps = [], grows = {}, ...opening }: SlideMotion): string {
  const targets = steps.map((names) => names.flatMap((name): Target[] => {
    const own = segmentOf(xml, name)?.xml ?? "";
    const id = /<p:cNvPr id="(\d+)"/.exec(own)?.[1];
    return id ? [{ id, text: own.startsWith("<p:sp>"), box: own.startsWith("<p:sp>") && !own.includes('txBox="1"'), grows: grows[name] }] : [];
  })).filter((s) => s.length);
  return xml.replace(AFTER, `${AFTER}${transitionXml(transition, opening)}${targets.length ? timingXml(targets) : ""}`);
}

// ── Acabamento dos objetos ───────────────────────────────────────────

export interface GradientFill {
  /** Ângulo do CSS: 0 aponta para cima, sentido horário. */
  deg: number;
  stops: { hex: string; alpha: number; /** 0–1. */ pos: number }[];
}

export function gradientXml({ deg, stops }: GradientFill): string {
  const gs = stops.map((s) => `<a:gs pos="${Math.round(s.pos * 100000)}"><a:srgbClr val="${s.hex}">${s.alpha < 0.995 ? `<a:alpha val="${Math.round(s.alpha * 100000)}"/>` : ""}</a:srgbClr></a:gs>`).join("");
  return `<a:gradFill rotWithShape="1"><a:gsLst>${gs}</a:gsLst><a:lin ang="${Math.round(((((deg - 90) % 360) + 360) % 360) * 60000)}" scaled="0"/></a:gradFill>`;
}

/** Contorno de um retângulo de `w`×`h` px com um raio por canto (a partir do de cima à esquerda, sentido horário). */
export function geometryXml(w: number, h: number, radii: [number, number, number, number]): string {
  const half = Math.min(w, h) / 2;
  const r = radii.map((v) => Math.max(0, Math.min(v, half)));
  const preset = (name: string, adj = "") => `<a:prstGeom prst="${name}"><a:avLst>${adj}</a:avLst></a:prstGeom>`;
  if (r.every((v) => v < 0.5)) return preset("rect");
  if (r.every((v) => Math.abs(v - r[0]) < 0.5)) {
    if (half - r[0] < 0.5 && Math.abs(w - h) < 1.5) return preset("ellipse");
    return preset("roundRect", `<a:gd name="adj" fmla="val ${Math.round((r[0] / (half * 2)) * 100000)}"/>`);
  }
  const e = (px: number) => Math.round(px * EMU);
  const point = (x: number, y: number) => `<a:pt x="${e(x)}" y="${e(y)}"/>`;
  const line = (x: number, y: number) => `<a:lnTo>${point(x, y)}</a:lnTo>`;
  const arc = (radius: number, from: number) => (radius >= 0.5 ? `<a:arcTo wR="${e(radius)}" hR="${e(radius)}" stAng="${from * 60000}" swAng="5400000"/>` : "");
  const [tl, tr, br, bl] = r;
  return '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/><a:pathLst>'
    + `<a:path w="${e(w)}" h="${e(h)}"><a:moveTo>${point(tl, 0)}</a:moveTo>${line(w - tr, 0)}${arc(tr, 270)}${line(w, h - br)}${arc(br, 0)}${line(bl, h)}${arc(bl, 90)}${line(0, tl)}${arc(tl, 180)}<a:close/></a:path>`
    + "</a:pathLst></a:custGeom>";
}

/** Trecho do XML de um objeto, pelo nome. */
function segmentOf(xml: string, name: string): { start: number; xml: string } | null {
  const at = xml.indexOf(` name="${name}"`);
  if (at < 0) return null;
  const start = Math.max(xml.lastIndexOf("<p:sp>", at), xml.lastIndexOf("<p:pic>", at));
  const close = xml.startsWith("<p:pic>", start) ? "</p:pic>" : "</p:sp>";
  return { start, xml: xml.slice(start, xml.indexOf(close, at) + close.length) };
}

/** Troca a geometria e o preenchimento de um objeto. */
export function restyle(xml: string, name: string, { geometry, fill }: { geometry?: string; fill?: string }): string {
  const found = segmentOf(xml, name);
  if (!found) return xml;
  let next = found.xml;
  if (geometry) next = next.replace(/<a:prstGeom [\s\S]*?<\/a:prstGeom>/, geometry);
  if (fill) next = next.replace(/(<\/a:(?:prst|cust)Geom>|<a:custGeom\/>)\s*(<a:solidFill>[\s\S]*?<\/a:solidFill>|<a:noFill\/>)/, `$1${fill}`);
  return xml.slice(0, found.start) + next + xml.slice(found.start + found.xml.length);
}

// 18 = com serifa, 49 = largura fixa. A biblioteca escreve 34 (sem serifa) em
// todas, e no computador sem a fonte um título com serifa virava Arial.
const PITCH: Record<string, number> = { serif: 18, monospace: 49 };
const families = new Map<string, number>();
for (const { family, display } of Object.values(FONTS)) {
  for (const stack of [family, display]) {
    const names = stack?.split(",").map((f) => f.trim().replace(/^'|'$/g, "")) ?? [];
    const pitch = PITCH[names[names.length - 1]];
    if (pitch) families.set(names[0], pitch);
  }
}

/** Diz ao PowerPoint o jeito de cada fonte, para a substituta ser parecida. */
export const fontFamilies = (xml: string): string =>
  xml.replace(/typeface="([^"]+)" pitchFamily="34"/g, (all, name: string) => (families.has(name) ? `typeface="${name}" pitchFamily="${families.get(name)}"` : all));

// ── Arquivo ──────────────────────────────────────────────────────────

/** Reescreve o XML de cada slide e fecha o arquivo; as imagens já vêm comprimidas. */
export async function editSlides(file: ArrayBuffer, count: number, edit: (xml: string, index: number) => string): Promise<Blob> {
  const source = await JSZip.loadAsync(file);
  const zip = new JSZip();
  for (const [path, entry] of Object.entries(source.files)) {
    // Pastas vazias da biblioteca: há serviço na nuvem que recusa o arquivo com elas.
    if (entry.dir) continue;
    const slide = Number(/^ppt\/slides\/slide(\d+)\.xml$/.exec(path)?.[1] ?? 0);
    zip.file(path, slide && slide <= count ? edit(await entry.async("string"), slide - 1) : await entry.async("uint8array"),
      { createFolders: false, compression: path.startsWith("ppt/media/") ? "STORE" : "DEFLATE" });
  }
  return zip.generateAsync({ type: "blob", compression: "DEFLATE", mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation" });
}
