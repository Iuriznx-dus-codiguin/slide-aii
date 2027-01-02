// Peças de um slide no PowerPoint: o nome que liga cada uma ao slide seguinte e
// a forma ou figura nativa que a refaz.
import type pptxgen from "pptxgenjs";
import { Thread } from "@/components/deck/continuity";
import type { DeckContent } from "@/components/deck/kit";
import type { TextBlock } from "@/lib/exportRaster";
import { geometryXml, gradientXml, MORPH_PREFIX, restyle } from "@/lib/pptxMotion";
import { INCH_PER_PX, PT_PER_PX } from "@/lib/pptxTextBox";
import type { SlideShape } from "@/lib/slideShapes";
import { readDesign } from "../../supabase/functions/_shared/designModel.ts";

const plain = (s = "") => s.replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR");
const textOf = (block: TextBlock) => plain(block.runs.map((r) => (r.breakBefore ? ` ${r.text}` : r.text)).join(""));

export interface Named {
  shapes: string[];
  texts: string[];
  /** Peças que já estavam no slide anterior. */
  kept: Set<string>;
  /** Nome do título, que já chega com o slide. */
  title?: string;
}

/**
 * Dá nome às peças, slide a slide. No modo dinâmico, a mesma peça tem o mesmo
 * nome nos slides vizinhos, pela mesma regra que liga as formas na tela
 * (continuity.ts), e o PowerPoint a leva de um para o outro. As outras têm um
 * nome só delas: com nomes repetidos ele ligaria textos que não têm relação.
 */
export class Cast {
  private thread: Thread | null = null;
  private before = new Set<string>();
  private numbers = new Map<string, number>();

  /** `moves`: a troca deste slide é o Transformar. */
  name(index: number, content: Record<string, unknown> | null | undefined, moves: boolean, shapes: SlideShape[], texts: TextBlock[]): Named {
    const thread = moves && readDesign(content) ? new Thread(String(index), content as unknown as DeckContent, this.thread) : null;
    this.thread = thread;
    const used = new Set<string>();
    const count: Record<string, number> = {};
    const own = (kind: string) => `${kind} ${index + 1}.${(count[kind] = (count[kind] ?? 0) + 1)}`;
    const claim = (name: string, kind: string) => {
      const unique = used.has(name) ? own(kind) : name;
      used.add(unique);
      return unique;
    };
    const chain = (id: string) => {
      if (!this.numbers.has(id)) this.numbers.set(id, this.numbers.size + 1);
      return `${MORPH_PREFIX}forma-${this.numbers.get(id)}`;
    };
    const named = shapes.map((s) => {
      const kind = s.picture ? (s.picture.kind === "photo" ? "Foto" : "Desenho") : "Forma";
      const id = s.slot && thread?.claim(s.slot, s.slot).id;
      return claim(id ? `${chain(id)}${s.part ? `-${s.part}` : ""}` : own(kind), kind);
    });
    const known: Record<string, [string, string]> = { [plain(content?.headline as string)]: ["titulo", "Título"], [plain(content?.stat_value as string)]: ["numero", "Número"] };
    let title: string | undefined;
    const written = texts.map((block) => {
      const [key, label] = known[textOf(block)] ?? [];
      const name = claim(key ? (moves ? MORPH_PREFIX + key : `${label} ${index + 1}`) : own("Texto"), "Texto");
      if (key === "titulo") title ??= name;
      return name;
    });
    const all = [...named, ...written].filter((n) => n.startsWith(MORPH_PREFIX));
    const kept = new Set(all.filter((n) => this.before.has(n)));
    this.before = new Set(all);
    return { shapes: named, texts: written, kept, title };
  }
}

const transparency = (alpha: number) => (alpha < 0.995 ? Math.round((1 - Math.max(0, alpha)) * 100) : undefined);

/** Põe a forma no slide; devolve o acabamento que falta no XML (contorno e degradê). */
export function addShape(slide: pptxgen.Slide, shape: SlideShape, name: string, picture: { data: string } | null): (xml: string) => string {
  const { line, fill, picture: source } = shape;
  // Na tela a borda fica por dentro da forma; no PowerPoint, metade para cada lado.
  const inset = line && shape.w && shape.h ? line.width / 2 : 0;
  const w = shape.w - inset * 2, h = shape.h - inset * 2;
  const at = {
    x: (shape.x + inset) * INCH_PER_PX, y: (shape.y + inset) * INCH_PER_PX, w: w * INCH_PER_PX, h: h * INCH_PER_PX,
    rotate: Math.abs(shape.deg) > 0.2 ? (shape.deg + 360) % 360 : undefined, objectName: name,
  };
  const geometry = w && h ? geometryXml(w, h, shape.radii.map((r) => Math.max(0, r - inset)) as SlideShape["radii"]) : undefined;
  if (picture) {
    slide.addImage({ ...at, data: picture.data, altText: source?.alt || (source?.kind === "photo" ? "Foto" : "Desenho") });
    return (xml) => restyle(xml, name, { geometry });
  }
  const flat = fill && "hex" in fill ? fill : undefined;
  slide.addShape((w && h ? "rect" : "line") as pptxgen.ShapeType, {
    ...at,
    fill: flat ? { color: flat.hex, transparency: transparency(flat.alpha) } : undefined,
    line: line ? { color: line.hex, width: line.width * PT_PER_PX, transparency: transparency(line.alpha), dashType: line.dash ? "dash" : undefined } : undefined,
  });
  return (xml) => restyle(xml, name, { geometry, fill: fill && "stops" in fill ? gradientXml(fill) : undefined });
}
