// Peças do slide no PowerPoint: o nome que liga um slide ao outro e a forma
// nativa com a medida, a cor e o contorno da tela.
import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import pptxgen from "pptxgenjs";
import type { TextBlock } from "@/lib/exportRaster";
import { editSlides } from "@/lib/pptxMotion";
import { addShape, Cast } from "@/lib/pptxObjects";
import type { SlideShape } from "@/lib/slideShapes";

const design = { v: 1, model: "original", identity: "pitch", seed: 1 };
const shape = (over: Partial<SlideShape>): SlideShape => ({ order: 0, x: 0, y: 0, w: 100, h: 100, deg: 0, radii: [0, 0, 0, 0], alpha: 1, fill: { hex: "FF0000", alpha: 1 }, ...over });
const text = (value: string, order = 5): TextBlock => ({ x: 0, y: 0, w: 10, h: 10, align: "left", lineHeight: 10, lines: [], lineRuns: [], order, runs: [{ text: value }] as TextBlock["runs"] });
const cards = (...labels: string[]) => ({ design, headline: "Passos", visual: { command: "STEPS", items: labels.map((label) => ({ label })) } });

describe("nomes", () => {
  it("cartão com o mesmo rótulo é a mesma peça no slide seguinte, em qualquer posição", () => {
    const cast = new Cast();
    const slots = [shape({ slot: "item-0", order: 1 }), shape({ slot: "item-1", order: 2 })];
    const one = cast.name(0, cards("Plantio", "Colheita"), true, slots, []);
    const two = cast.name(1, cards("Colheita", "Venda"), true, slots, []);
    expect(one.shapes.every((n) => n.startsWith("!!"))).toBe(true);
    expect(two.shapes[0]).toBe(one.shapes[1]);
    expect(two.shapes[1]).toBe(one.shapes[0]);
    expect([...one.kept]).toEqual([]);
    expect(two.kept).toEqual(new Set(one.shapes));
  });

  it("título e número do slide são os mesmos de um slide para o outro", () => {
    const cast = new Cast();
    cast.name(0, { design, headline: "Vendas em alta" }, true, [], [text("Vendas em alta")]);
    const { texts, kept } = cast.name(1, { design, headline: "Resultado de  março", stat_value: "37%" }, true, [], [text("37%", 2), text("RESULTADO\u00a0DE março", 1), text("Texto", 3)]);
    expect(texts).toEqual(["!!numero", "!!titulo", "Texto 2.1"]);
    expect(kept).toEqual(new Set(["!!titulo"]));
  });

  it("nenhum nome se repete no slide, nem as partes de uma mesma forma", () => {
    const parts = [shape({ slot: "photo", part: "frame" }), shape({ slot: "photo" }), shape({ slot: "item-0" }), shape({ slot: "item-0", part: "top" }), shape({}), shape({ picture: { kind: "drawing", area: { x: 0, y: 0, w: 1, h: 1 } } })];
    const { shapes, texts } = new Cast().name(0, cards("A"), true, parts, [text("Passos"), text("Passos"), text("x")]);
    const all = [...shapes, ...texts];
    expect(new Set(all).size).toBe(all.length);
  });

  it("no modo clássico ninguém viaja", () => {
    const cast = new Cast();
    const slots = [shape({ slot: "item-0" })];
    cast.name(0, cards("A"), false, slots, [text("Passos")]);
    const next = cast.name(1, cards("A"), false, slots, [text("Passos")]);
    expect([...next.shapes, ...next.texts].filter((n) => n.startsWith("!!"))).toEqual([]);
    expect(next.kept.size).toBe(0);
    expect(next.title).toBe(next.texts[0]);
  });

  it("deck antigo, sem marca: só o título e o número se ligam", () => {
    const cast = new Cast();
    cast.name(0, { headline: "Um" }, true, [], [text("Um")]);
    expect(cast.name(1, { headline: "Dois" }, true, [], [text("Dois")]).texts).toEqual(["!!titulo"]);
  });
});

describe("addShape", () => {
  async function write(shapes: SlideShape[], picture: Parameters<typeof addShape>[3] = null) {
    const pptx = new pptxgen();
    pptx.layout = "LAYOUT_WIDE";
    const slide = pptx.addSlide();
    const finish = shapes.map((s, i) => addShape(slide, s, `Forma ${i}`, picture));
    const file = (await pptx.write({ outputType: "arraybuffer", compression: false })) as ArrayBuffer;
    const out = await JSZip.loadAsync(await editSlides(file, 1, (xml) => finish.reduce((x, f) => f(x), xml)));
    const doc = new DOMParser().parseFromString(await out.file("ppt/slides/slide1.xml")!.async("string"), "text/xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    return doc;
  }
  const EMU = 6350;

  it("retângulo com cor, transparência e cantos", async () => {
    const doc = await write([shape({ x: 192, y: 108, w: 960, h: 200, radii: [20, 20, 20, 20], fill: { hex: "336699", alpha: 0.4 } })]);
    const xfrm = doc.getElementsByTagName("p:sp")[0].getElementsByTagName("a:xfrm")[0];
    expect(Number(xfrm.children[0].getAttribute("x"))).toBeCloseTo(192 * EMU, -3);
    expect(Number(xfrm.children[1].getAttribute("cx"))).toBeCloseTo(960 * EMU, -3);
    expect(doc.getElementsByTagName("a:prstGeom")[0].getAttribute("prst")).toBe("roundRect");
    expect(doc.getElementsByTagName("a:srgbClr")[0].getAttribute("val")).toBe("336699");
    expect(doc.getElementsByTagName("a:alpha")[0].getAttribute("val")).toBe("40000");
  });

  it("a borda fica por dentro, como na tela", async () => {
    const doc = await write([shape({ x: 100, y: 100, w: 200, h: 100, line: { hex: "000000", alpha: 1, width: 10, dash: false } })]);
    const sp = doc.getElementsByTagName("p:sp")[0];
    // O PowerPoint desenha metade da linha para cada lado do contorno.
    expect(Number(sp.getElementsByTagName("a:off")[0].getAttribute("x"))).toBeCloseTo(105 * EMU, -3);
    expect(Number(sp.getElementsByTagName("a:ext")[0].getAttribute("cx"))).toBeCloseTo(190 * EMU, -3);
    expect(sp.getElementsByTagName("a:ln")[0].getAttribute("w")).toBe(String(5 * 12700));
  });

  it("degradê, só um canto redondo e peça torta", async () => {
    const doc = await write([shape({ deg: -10, radii: [0, 30, 0, 0], fill: { deg: 90, stops: [{ hex: "000000", alpha: 0, pos: 0 }, { hex: "000000", alpha: 1, pos: 1 }] } })]);
    const sp = doc.getElementsByTagName("p:sp")[0];
    expect(sp.getElementsByTagName("a:custGeom")).toHaveLength(1);
    expect(sp.getElementsByTagName("a:gradFill")).toHaveLength(1);
    expect(sp.getElementsByTagName("p:spPr")[0].getElementsByTagName("a:solidFill")).toHaveLength(0);
    expect(sp.getElementsByTagName("a:xfrm")[0].getAttribute("rot")).toBe(String(350 * 60000));
  });

  it("foto com os cantos da moldura e o texto alternativo; sem a foto, a cor dela", async () => {
    const photo = shape({ radii: [50, 50, 50, 50], fill: { hex: "123456", alpha: 1 }, picture: { kind: "photo", url: "x", alt: "Praia & mar", at: [0.5, 0.5], area: { x: 0, y: 0, w: 100, h: 100 } } });
    const doc = await write([photo], { data: "image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" });
    const pic = doc.getElementsByTagName("p:pic")[0];
    expect(pic.getElementsByTagName("a:prstGeom")[0].getAttribute("prst")).toBe("ellipse");
    expect(pic.getElementsByTagName("p:cNvPr")[0].getAttribute("descr")).toBe("Praia & mar");
    expect((await write([photo])).getElementsByTagName("a:srgbClr")[0].getAttribute("val")).toBe("123456");
  });
});
