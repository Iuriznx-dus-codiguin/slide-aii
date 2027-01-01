// Formas do slide que viram objetos próprios no PowerPoint.
//
// No arquivo editável o slide entra como imagem de fundo, sem o texto. Aqui as
// formas com lugar na sequência (`data-slot`: cartão, nó, barra, painel, foto)
// saem dessa imagem e voltam como formas nativas: é o que permite ao
// Transformar do PowerPoint levar as mesmas que o modo dinâmico leva na tela.
// O que está pintado por cima de uma delas (ícone, filete, moldura) sai junto,
// senão ficaria escondido embaixo. O que não dá para refazer igual continua na
// imagem, com as formas que ele cobre. Slide sem `data-slot` não muda.
import { bytesToDataUrl, canvasToBytes, cssColorToHex, SLIDE_H, SLIDE_W } from "@/lib/exportRaster";
import type { GradientFill } from "@/lib/pptxMotion";

interface Rect { x: number; y: number; w: number; h: number }
type Radii = [number, number, number, number];
export interface Paint { hex: string; alpha: number }

export interface Picture {
  kind: "photo" | "drawing";
  /** Onde a imagem inteira cai, a partir do canto da forma: o que passa dela é cortado. */
  area: Rect;
  /** Foto. */
  url?: string;
  alt?: string;
  at?: [number, number];
  /** Desenho. */
  svg?: string;
}

export interface SlideShape extends Rect {
  /** Posição do elemento no slide: a ordem de leitura. */
  order: number;
  /** Lugar na sequência (components/deck/continuity.ts). */
  slot?: string;
  /** Pedaço de outra forma: a borda de um lado, ou a moldura de uma foto. */
  part?: Side | "frame";
  /** Lado preso enquanto a peça cresce (barra, filete). */
  grows?: Side;
  /** Giro em graus, sentido horário, em torno do centro. As medidas são da forma reta. */
  deg: number;
  /** Raio de cada canto, a partir do de cima à esquerda, no sentido horário. */
  radii: Radii;
  /** Numa foto, a cor que fica no lugar se ela não puder ser lida. */
  fill?: Paint | GradientFill;
  line?: Paint & { width: number; dash: boolean };
  picture?: Picture;
  /** Transparência da figura; na cor e na linha ela já está aplicada. */
  alpha: number;
}

const SIDES = ["top", "right", "bottom", "left"] as const;
type Side = (typeof SIDES)[number];

interface Item extends SlideShape {
  z: number;
  /** Retângulo em volta, já com o giro. */
  around: Rect;
  hide: () => void;
  /** Não dá para refazer no PowerPoint. */
  fixed?: boolean;
}

/** O que um elemento herda dos que estão em volta. */
interface World { m: [number, number, number, number]; plain: boolean; opacity: number; z: number }

const px = (v: string) => parseFloat(v) || 0;
const none = (v: string | undefined) => !v || v === "none" || v === "normal";
const near = (a: number, b: number) => Math.abs(a - b) < 1.5;

/** `linear-gradient(...)` do CSS calculado. */
export function gradientOf(css: string): GradientFill | null {
  const body = /^linear-gradient\((.*)\)$/s.exec(css)?.[1];
  if (!body) return null;
  const parts = body.split(/,(?![^(]*\))/).map((s) => s.trim());
  const deg = /^(-?[\d.]+)deg$/.exec(parts[0])?.[1] ?? { "to top": 0, "to right": 90, "to bottom": 180, "to left": 270 }[parts[0]];
  const stops = parts.slice(deg === undefined ? 0 : 1).map((part) => {
    const [, color, pos] = /^(.*?)(?:\s+(-?[\d.]+)%)?$/.exec(part)!;
    const { hex, alpha } = cssColorToHex(color);
    return { hex, alpha, pos: pos === undefined ? NaN : Math.max(0, Math.min(1, Number(pos) / 100)), known: /^(rgb|#)/i.test(color) };
  });
  if (stops.length < 2 || stops.some((s) => !s.known)) return null;
  const last = stops.length - 1;
  return { deg: Number(deg ?? 180), stops: stops.map(({ hex, alpha, pos }, i) => ({ hex, alpha, pos: Number.isNaN(pos) ? i / last : pos })) };
}

/** Tudo o que o slide pinta, fora o texto, na ordem da pintura. */
function paintedItems(root: HTMLElement): Item[] {
  const win = root.ownerDocument.defaultView!;
  const origin = root.getBoundingClientRect();
  const worlds = new Map<Element, World>([[root, { m: [1, 0, 0, 1], plain: true, opacity: 1, z: 0 }]]);
  const world = (el: Element): World => {
    const known = worlds.get(el);
    if (known) return known;
    const up = world(el.parentElement ?? root);
    const cs = win.getComputedStyle(el);
    const own = /^matrix\(([^)]+)\)$/.exec(cs.transform)?.[1].split(",").map(Number) ?? [1, 0, 0, 1];
    const [a, b, c, d] = up.m;
    const m: World["m"] = [a * own[0] + c * own[1], b * own[0] + d * own[1], a * own[2] + c * own[3], b * own[2] + d * own[3]];
    const odd = (!none(cs.transform) && !cs.transform.startsWith("matrix(")) || !none(cs.filter) || !none(cs.clipPath) || !none(cs.mixBlendMode) || !none(cs.maskImage) || !none(cs.rotate) || !none(cs.scale);
    const made = { m, plain: up.plain && !odd, opacity: up.opacity * (cs.opacity === "" ? 1 : Number(cs.opacity)), z: up.z + Math.max(0, parseInt(cs.zIndex, 10) || 0) };
    worlds.set(el, made);
    return made;
  };
  /** Giro puro: sem escala, espelho nem inclinação. */
  const turnOf = ({ m: [a, b, c, d], plain }: World): number | null =>
    (plain && Math.abs(Math.hypot(a, b) - 1) < 0.01 && Math.abs(Math.hypot(c, d) - 1) < 0.01 && a * d - b * c > 0.99 ? (Math.atan2(b, a) * 180) / Math.PI : null);
  const spin = (x: number, y: number, deg: number): [number, number] => {
    const t = (deg * Math.PI) / 180;
    return [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
  };
  /** Caixa do elemento como se ele e tudo em volta estivessem retos: as peças de um conjunto torto se comparam sem o giro. */
  const straight = (el: Element, deg: number): Rect => {
    const r = el.getBoundingClientRect();
    const left = r.left - origin.left, top = r.top - origin.top;
    if (Math.abs(deg) < 0.2) return { x: left, y: top, w: r.width, h: r.height };
    const cs = win.getComputedStyle(el);
    const w = px(cs.width), h = px(cs.height);
    const [x, y] = spin(left + r.width / 2, top + r.height / 2, -deg);
    return { x: x - w / 2, y: y - h / 2, w, h };
  };
  const bordersOf = (cs: CSSStyleDeclaration) => SIDES.map((side) => {
    const width = cs.getPropertyValue(`border-${side}-style`) === "none" ? 0 : px(cs.getPropertyValue(`border-${side}-width`));
    return { side, width, style: cs.getPropertyValue(`border-${side}-style`), ...cssColorToHex(cs.getPropertyValue(`border-${side}-color`)) };
  });
  const radiiOf = (cs: CSSStyleDeclaration, box: Rect) => ["top-left", "top-right", "bottom-right", "bottom-left"].map((corner) => {
    const v = cs.getPropertyValue(`border-${corner}-radius`).split(" ")[0];
    return v.endsWith("%") ? (px(v) / 100) * Math.min(box.w, box.h) : px(v);
  }) as Radii;

  /** Aplica o corte das molduras em volta. `null`: o resultado não é um retângulo com cantos. */
  const clipped = (el: Element, deg: number, box: Rect, radii: Radii): { box: Rect; radii: Radii } | null => {
    let cut = { ...box }, corners = [...radii] as Radii;
    let floating = win.getComputedStyle(el).position === "absolute";
    for (let cur = el.parentElement; cur && cur !== root; cur = cur.parentElement) {
      const cs = win.getComputedStyle(cur);
      if (floating && cs.position === "static" && none(cs.transform)) continue;
      floating = cs.position === "absolute";
      if (!cs.overflow || cs.overflow === "visible") continue;
      const turn = turnOf(world(cur));
      const out = cur.getBoundingClientRect();
      // Moldura do tamanho do slide: o próprio slide corta o que passa.
      if (out.width >= SLIDE_W - 1 && out.height >= SLIDE_H - 1) continue;
      if (turn === null || Math.abs(turn - deg) > 0.2) return null;
      const edge = bordersOf(cs).map((b) => b.width);
      const whole = straight(cur, deg);
      const frame = { x: whole.x + edge[3], y: whole.y + edge[0], w: whole.w - edge[1] - edge[3], h: whole.h - edge[0] - edge[2] };
      const inner = radiiOf(cs, whole).map((r, i) => Math.max(0, r - Math.max(edge[i ? i - 1 : 3], edge[i]))) as Radii;
      const l = Math.max(cut.x, frame.x), t = Math.max(cut.y, frame.y);
      const next = { x: l, y: t, w: Math.min(cut.x + cut.w, frame.x + frame.w) - l, h: Math.min(cut.y + cut.h, frame.y + frame.h) - t };
      if (next.w <= 0.5 || next.h <= 0.5) return null;
      const points = (r: Rect) => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
      const was = points(cut), now = points(next), limit = points(frame);
      for (let i = 0; i < 4; i++) {
        const moved = !near(was[i][0], now[i][0]) || !near(was[i][1], now[i][1]);
        const dx = Math.abs(now[i][0] - limit[i][0]), dy = Math.abs(now[i][1] - limit[i][1]);
        if (dx < 1.5 && dy < 1.5) corners[i] = Math.max(moved ? 0 : corners[i], inner[i]);
        else if (Math.hypot(Math.max(0, inner[i] - dx), Math.max(0, inner[i] - dy)) > inner[i] + 0.5) return null;
        else if (moved) corners[i] = 0;
      }
      cut = next;
      corners = corners.map((r) => Math.min(r, next.w / 2, next.h / 2)) as Radii;
    }
    return { box: cut, radii: corners };
  };

  const items: Item[] = [];
  const waiting = new Map<Element, GradientFill | null>();
  const all = Array.from(root.querySelectorAll<HTMLElement>("*"));
  const hidden = (el: HTMLElement | SVGElement, prop: string, value: string) => el.style.setProperty(prop, value, "important");

  all.forEach((el, order) => {
    if ((el as unknown as SVGElement).ownerSVGElement || waiting.has(el)) return;
    const cs = win.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return;
    const about = world(el);
    if (about.opacity < 0.02) return;
    const tag = el.tagName.toLowerCase();
    const turn = turnOf(about);
    const deg = turn ?? 0;
    const box = straight(el, deg);
    if (box.w < 0.5 || box.h < 0.5) return;
    const [ox, oy] = cs.transformOrigin.split(" ").map(px);
    const grows: Side | undefined = el.dataset.grow === "x" ? (ox > box.w * 0.75 ? "right" : "left") : el.dataset.grow === "y" ? (oy < box.h * 0.25 ? "top" : "bottom") : undefined;

    const push = (part: Partial<Item> & { hide: () => void }, rect = box, radii: Radii = [0, 0, 0, 0]) => {
      const cut = turn === null ? null : clipped(el, deg, rect, radii);
      const shown = cut?.box ?? rect;
      const [cx, cy] = spin(shown.x + shown.w / 2, shown.y + shown.h / 2, deg);
      const t = (Math.abs(deg) * Math.PI) / 180, aw = shown.w * Math.abs(Math.cos(t)) + shown.h * Math.abs(Math.sin(t)), ah = shown.w * Math.abs(Math.sin(t)) + shown.h * Math.abs(Math.cos(t));
      const size = turn === null ? el.getBoundingClientRect() : null;
      items.push({
        order, deg, alpha: about.opacity, z: about.z, slot: el.dataset.slot, grows, radii: cut?.radii ?? radii,
        x: cx - shown.w / 2, y: cy - shown.h / 2, w: shown.w, h: shown.h,
        around: size ? { x: size.left - origin.left, y: size.top - origin.top, w: size.width, h: size.height } : { x: cx - aw / 2, y: cy - ah / 2, w: aw, h: ah },
        fixed: !cut, ...part,
        ...(part.picture ? { picture: { ...part.picture, area: { x: rect.x - shown.x, y: rect.y - shown.y, w: rect.w, h: rect.h } } } : {}),
      });
    };

    if (tag === "svg") {
      const host = el.parentElement;
      const art = !el.dataset.slot && host?.dataset.slot && host.firstElementChild === el && !items.some((i) => i.order === all.indexOf(host));
      push({ slot: el.dataset.slot ?? (art ? host.dataset.slot : undefined), picture: { kind: "drawing", svg: svgOf(el as unknown as SVGSVGElement, box), area: box }, hide: () => hidden(el, "visibility", "hidden") });
      return;
    }
    if (tag === "img") {
      const img = el as HTMLImageElement;
      if (img.dataset.broken !== undefined) return;
      const host = el.closest<HTMLElement>("[data-photo]");
      const [x, y] = (cs.objectPosition || "50% 50%").split(" ").map((v) => px(v) / 100);
      push({
        slot: host?.dataset.slot ?? el.dataset.slot,
        fill: host ? [...waiting].find(([w]) => w.parentElement === host)?.[1] ?? undefined : undefined,
        picture: { kind: "photo", url: img.currentSrc || img.src, alt: img.alt, at: [x, y], area: box },
        hide: () => { hidden(el, "visibility", "hidden"); for (const [w] of waiting) if (w.parentElement === host) hidden(w as HTMLElement, "background", "none"); },
        ...(cs.objectFit === "cover" ? {} : { fixed: true }),
      });
      return;
    }
    if (/^(canvas|video|iframe|object)$/.test(tag)) return push({ fixed: true, hide: () => {} });

    const flat = cssColorToHex(cs.backgroundColor || "rgba(0, 0, 0, 0)");
    const image = none(cs.backgroundImage) ? null : cs.backgroundImage;
    const gradient = image ? gradientOf(image) : null;
    // Cor de espera da foto: a imagem pronta cobre tudo.
    const photo = el.parentElement?.dataset.photo !== undefined ? el.parentElement.querySelector("img") : null;
    if (photo && gradient && photo.dataset.broken === undefined && el.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING) { waiting.set(el, gradient); return; }
    const borders = bordersOf(cs).map((b) => ({ ...b, width: b.alpha > 0.01 ? b.width : 0 }));
    const painted = flat.alpha > 0.01 && !(cs.backgroundColor === "transparent");
    if (!painted && !image && borders.every((b) => !b.width)) return;

    const o = about.opacity;
    const same = borders.every((b) => b.width > 0 && b.width === borders[0].width && b.hex === borders[0].hex && b.alpha === borders[0].alpha && b.style === borders[0].style);
    const radii = radiiOf(cs, box);
    const fixed = (!!image && !gradient) || (painted && !!image) || !none(cs.boxShadow) || el.getClientRects().length > 1 || (!same && radii.some((r) => r > 1) && borders.some((b) => b.width));
    if (painted || image || same) {
      push({
        slot: el.dataset.slot ?? (photo ? el.parentElement!.dataset.slot : undefined),
        fill: gradient ? { ...gradient, stops: gradient.stops.map((s) => ({ ...s, alpha: s.alpha * o })) } : painted ? { hex: flat.hex, alpha: flat.alpha * o } : undefined,
        ...(el.dataset.photo === undefined ? {} : { part: "frame" as const }),
        ...(same ? { line: { hex: borders[0].hex, alpha: borders[0].alpha * o, width: borders[0].width, dash: borders[0].style === "dashed" } } : {}),
        hide: () => { hidden(el, "background", "none"); if (same) hidden(el, "border-color", "transparent"); },
        ...(fixed ? { fixed } : {}),
      }, box, radii);
    }
    if (same) return;
    for (const { side, width, hex, alpha, style } of borders) {
      if (!width) continue;
      const lying = side === "top" || side === "bottom";
      const rect = {
        x: side === "right" ? box.x + box.w - width : box.x, y: side === "bottom" ? box.y + box.h - width : box.y,
        w: lying ? box.w : width, h: lying ? width : box.h,
      };
      push({ part: side, ...(style === "dashed" ? {} : { fill: { hex, alpha: alpha * o } }), hide: () => hidden(el, `border-${side}-color`, "transparent"), ...(fixed ? { fixed } : {}) }, rect);
      const last = items[items.length - 1];
      // Tracejado: uma linha no meio da borda.
      if (style === "dashed") Object.assign(last, { line: { hex, alpha: alpha * o, width, dash: true } }, lying ? { y: last.y + last.h / 2, h: 0 } : { x: last.x + last.w / 2, w: 0 });
    }
  });
  return items.sort((a, b) => a.z - b.z);
}

/** O desenho sozinho, do tamanho em que está no slide. O html2canvas já escreveu as cores no clone. */
function svgOf(el: SVGSVGElement, box: Rect): string {
  const copy = el.cloneNode(true) as SVGSVGElement;
  for (const [prop, value] of Object.entries({ transform: "none", rotate: "none", opacity: "1", visibility: "visible", position: "static", margin: "0", width: `${box.w}px`, height: `${box.h}px` })) copy.style.setProperty(prop, value, "important");
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", `${box.w}`);
  copy.setAttribute("height", `${box.h}`);
  return new XMLSerializer().serializeToString(copy);
}

/** Pinta a figura no tamanho em que aparece. `null`: a foto não pôde ser lida. */
export async function paintPicture({ picture, w, h, alpha }: SlideShape): Promise<{ data: string } | null> {
  if (!picture) return null;
  const { kind, area, url, svg, at = [0.5, 0.5] } = picture;
  const photo = kind === "photo";
  try {
    const img = new Image();
    if (photo) img.crossOrigin = "anonymous";
    img.src = photo ? url! : `data:image/svg+xml,${encodeURIComponent(svg!)}`;
    await img.decode();
    // A foto na nitidez do fundo; o desenho, que tem traço fino, no dobro da tela.
    const scale = photo ? 1.5 : 2;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.scale(canvas.width / w, canvas.height / h);
    ctx.globalAlpha = alpha;
    let box = area;
    if (photo) {
      const k = Math.max(area.w / img.naturalWidth, area.h / img.naturalHeight);
      const size = { w: img.naturalWidth * k, h: img.naturalHeight * k };
      box = { x: area.x + (area.w - size.w) * at[0], y: area.y + (area.h - size.h) * at[1], ...size };
    }
    ctx.drawImage(img, box.x, box.y, box.w, box.h);
    const type = photo && alpha > 0.995 ? "image/jpeg" : "image/png";
    return { data: bytesToDataUrl(await canvasToBytes(canvas, type, 0.9), type) };
  } catch {
    return null;
  }
}

const covers = (a: Rect, b: Rect) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.75 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.75;

/** Tira da imagem as formas com lugar e o que está por cima delas; devolve na ordem da pintura. */
export function liftShapes(root: HTMLElement): SlideShape[] {
  if (!root.querySelector("[data-slot]")) return [];
  const items = paintedItems(root);
  const kept = new Set<Item>(items.filter((i) => i.fixed));
  for (;;) {
    const lifted: Item[] = [];
    let trapped: Item[] = [];
    for (const item of items) {
      const under = lifted.filter((l) => covers(l.around, item.around));
      if (kept.has(item)) {
        // Fica na imagem, por baixo de tudo: o que ele cobre tem de ficar também.
        if (under.length) { trapped = under; break; }
      } else if (item.slot || under.length) lifted.push(item);
    }
    if (trapped.length) { trapped.forEach((t) => kept.add(t)); continue; }
    lifted.forEach((l) => l.hide());
    return lifted.map(({ z: _z, around: _around, hide: _hide, fixed: _fixed, ...shape }) => shape);
  }
}
