// Movimento do PowerPoint: troca de slide equivalente à da tela, o que se
// transforma de um slide para o outro e a entrada em ordem de leitura.
import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import { ALL_TRANSITIONS } from "@/lib/slideTransitions";
import { editSlides, fontFamilies, geometryXml, gradientXml, readingSteps, restyle, transitionXml, withMotion } from "@/lib/pptxMotion";

const sp = (id: number, name: string, body = "") => `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"></p:cNvPr><p:cNvSpPr txBox="1"/><p:nvPr></p:nvPr></p:nvSpPr><p:spPr><a:prstGeom prst="rect"><a:avLst></a:avLst></a:prstGeom>${body}</p:spPr></p:sp>`;
const pic = (id: number, name: string) => `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${name}" descr="Foto">    </p:cNvPr></p:nvPicPr><p:blipFill><a:blip r:embed="rId2"/></p:blipFill><p:spPr> <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
const slide = (shapes: string) => `<p:sld xmlns:a="a" xmlns:p="p" xmlns:r="r"><p:cSld><p:spTree>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
const parse = (xml: string) => {
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  expect(doc.querySelector("parsererror")).toBeNull();
  return doc;
};

describe("troca de slide", () => {
  it("modo dinâmico vira Transformar, com fade para quem não tem o efeito", () => {
    const xml = transitionXml("dynamic");
    expect(xml).toContain('Requires="p159"');
    expect(xml).toContain('<p159:morph option="byObject"/>');
    expect(xml).toMatch(/<mc:Fallback><p:transition spd="\w+"><p:fade\/><\/p:transition><\/mc:Fallback>/);
    parse(`<r xmlns:p="p">${xml}</r>`);
  });

  it("cada transição clássica tem a sua, e nenhuma vira Transformar", () => {
    const effects = ALL_TRANSITIONS.map((t) => {
      const xml = transitionXml(t);
      parse(`<r xmlns:p="p">${xml}</r>`);
      expect(xml).not.toContain("morph");
      return xml.match(/p14:dur="\d+"><([^/>]+)\/>/)![1];
    });
    expect(new Set(effects).size).toBe(ALL_TRANSITIONS.length);
  });

  it("o primeiro slide e o arquivo em imagens abrem com fade", () => {
    for (const xml of [transitionXml("dynamic", { first: true }), transitionXml("dynamic", { images: true })]) {
      expect(xml).not.toContain("morph");
      expect(xml).toContain("<p:fade/>");
    }
    // As clássicas continuam as mesmas nos dois casos.
    expect(transitionXml("iris", { first: true, images: true })).toBe(transitionXml("iris"));
  });
});

describe("entrada em ordem de leitura", () => {
  const object = (name: string, order: number, extra = {}) => ({ name, order, x: 0, y: 0, w: 400, h: 100, ...extra });

  it("o título já chega com o slide; o resto entra na ordem", () => {
    expect(readingSteps([object("Texto 2", 9), object("!!titulo", 1, { title: true }), object("Texto 1", 4)], new Set())).toEqual([["Texto 1"], ["Texto 2"]]);
  });

  it("o que está dentro de um cartão entra com ele", () => {
    const card = object("Forma 1", 3, { x: 100, y: 100, w: 500, h: 300, slot: true });
    const icon = object("Desenho 1", 4, { x: 130, y: 130, w: 60, h: 60 });
    const label = object("Texto 1", 6, { x: 130, y: 220, w: 300, h: 40, text: true });
    const outside = object("Texto 2", 8, { x: 100, y: 700, text: true });
    expect(readingSteps([card, icon, label, outside], new Set())).toEqual([["Forma 1", "Desenho 1", "Texto 1"], ["Texto 2"]]);
  });

  it("quem vem do slide anterior viaja, sem entrar de novo; o texto dele troca na sua vez", () => {
    const card = object("!!forma-1", 3, { slot: true });
    const label = object("Texto 1", 6, { x: 10, y: 10, w: 100, h: 40, text: true });
    expect(readingSteps([card, label], new Set(["!!forma-1"]))).toEqual([["Texto 1"]]);
  });

  it("fundo de cor e foto de tela cheia chegam com a troca de slide", () => {
    expect(readingSteps([object("Forma 1", 1, { w: 1920, h: 1080, slot: true }), object("Texto 1", 3, { x: 200, y: 200, text: true })], new Set())).toEqual([["Texto 1"]]);
  });
});

describe("withMotion", () => {
  const xml = slide(sp(2, "!!titulo") + sp(3, "Texto 1") + pic(4, "Foto 1"));

  it("põe a troca e a entrada depois do mapa de cores, com os números dos objetos", () => {
    const out = withMotion(xml, { transition: "wipe", steps: [["Foto 1"], ["Texto 1"]] });
    const doc = parse(out);
    expect([...doc.documentElement.children].map((c) => c.localName)).toEqual(["cSld", "clrMapOvr", "AlternateContent", "timing"]);
    const effects = [...doc.getElementsByTagName("p:cTn")].filter((n) => n.getAttribute("presetClass") === "entr");
    expect(effects.map((n) => n.getAttribute("nodeType"))).toEqual(["afterEffect", "withEffect"]);
    expect([...doc.getElementsByTagName("p:spTgt")].map((n) => n.getAttribute("spid"))).toEqual(["4", "4", "3", "3"]);
    // Só o texto tem corpo a construir: a foto não entra na lista.
    expect([...doc.getElementsByTagName("p:bldP")].map((n) => n.getAttribute("spid"))).toEqual(["3"]);
  });

  it("cada passo começa depois do anterior, e um slide cheio não demora mais que os outros", () => {
    const delays = (n: number) => {
      const names = Array.from({ length: n }, (_, i) => `Texto ${i}`);
      const doc = parse(withMotion(slide(names.map((name, i) => sp(i + 2, name)).join("")), { transition: "morph", steps: names.map((name) => [name]) }));
      return [...doc.getElementsByTagName("p:cTn")].filter((t) => t.getAttribute("presetClass")).map((t) => Number(t.getElementsByTagName("p:cond")[0].getAttribute("delay")));
    };
    expect(delays(3)).toEqual([0, 100, 200]);
    const many = delays(40);
    expect(Math.max(...many)).toBeLessThanOrEqual(1200);
    expect([...many].sort((a, b) => a - b)).toEqual(many);
  });

  it("barra se revela a partir da base; o resto surge", () => {
    const doc = parse(withMotion(xml, { transition: "wipe", steps: [["Foto 1"], ["Texto 1"]], grows: { "Foto 1": "bottom" } }));
    expect([...doc.getElementsByTagName("p:animEffect")].map((n) => n.getAttribute("filter"))).toEqual(["wipe(down)", "fade"]);
    const effects = [...doc.getElementsByTagName("p:cTn")].filter((n) => n.getAttribute("presetClass"));
    expect(effects.map((n) => `${n.getAttribute("presetID")}/${n.getAttribute("presetSubtype")}`)).toEqual(["22/4", "10/0"]);
  });

  it("os números da linha do tempo não se repetem", () => {
    const doc = parse(withMotion(xml, { transition: "dynamic", steps: [["Foto 1", "Texto 1"], ["!!titulo"]] }));
    const ids = [...doc.getElementsByTagName("p:cTn")].map((n) => n.getAttribute("id"));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("sem objeto para animar, só a troca de slide", () => {
    expect(withMotion(xml, { transition: "wipe", steps: [] })).not.toContain("p:timing");
    expect(withMotion(xml, { transition: "wipe" })).not.toContain("p:timing");
  });
});

describe("forma e fonte", () => {
  it("cantos: reto, arredondado, círculo e um por canto", () => {
    expect(geometryXml(400, 200, [0, 0, 0, 0])).toContain('prst="rect"');
    expect(geometryXml(400, 200, [20, 20, 20, 20])).toContain('prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 10000"/>');
    expect(geometryXml(120, 120, [60, 60, 60, 60])).toContain('prst="ellipse"');
    // Raio maior que a metade do lado menor é uma pílula, não um círculo.
    expect(geometryXml(400, 100, [999, 999, 999, 999])).toContain('prst="roundRect"><a:avLst><a:gd name="adj" fmla="val 50000"/>');
    const top = geometryXml(100, 200, [10, 10, 0, 0]);
    expect(top).toContain("<a:custGeom>");
    expect(top.match(/<a:arcTo /g)).toHaveLength(2);
    parse(`<r xmlns:a="a">${top}</r>`);
  });

  it("degradê com o mesmo ângulo da tela", () => {
    const xml = gradientXml({ deg: 135, stops: [{ hex: "FF0000", alpha: 1, pos: 0 }, { hex: "0000FF", alpha: 0.5, pos: 1 }] });
    expect(xml).toContain('<a:lin ang="2700000" scaled="0"/>');
    expect(xml).toContain('<a:gs pos="100000"><a:srgbClr val="0000FF"><a:alpha val="50000"/></a:srgbClr></a:gs>');
    parse(`<r xmlns:a="a">${xml}</r>`);
  });

  it("restyle troca a geometria e o preenchimento só do objeto pedido", () => {
    const xml = slide(sp(2, "Forma 1", '<a:solidFill><a:srgbClr val="AABBCC"/></a:solidFill>') + sp(3, "Forma 10", '<a:solidFill><a:srgbClr val="112233"/></a:solidFill>') + pic(4, "Foto 1"));
    const out = restyle(xml, "Forma 1", { geometry: "<a:custGeom/>", fill: "<a:gradFill/>" });
    expect(out).toContain("<a:custGeom/><a:gradFill/>");
    expect(out).toContain('val="112233"');
    expect(out.match(/prst="rect"/g)).toHaveLength(2);
    expect(restyle(xml, "Foto 1", { geometry: '<a:prstGeom prst="ellipse"><a:avLst/></a:prstGeom>' })).toContain('prst="ellipse"');
  });

  it("família da fonte certa: sem ela instalada, a substituta tem o mesmo jeito", () => {
    const xml = '<a:latin typeface="Fraunces" pitchFamily="34" charset="0"/><a:latin typeface="Space Mono" pitchFamily="34"/><a:latin typeface="Sora" pitchFamily="34"/>';
    expect(fontFamilies(xml)).toBe('<a:latin typeface="Fraunces" pitchFamily="18" charset="0"/><a:latin typeface="Space Mono" pitchFamily="49"/><a:latin typeface="Sora" pitchFamily="34"/>');
  });
});

describe("editSlides", () => {
  it("reescreve cada slide e deixa o resto do arquivo como estava", async () => {
    const zip = new JSZip();
    zip.file("[Content_Types].xml", "<Types/>");
    zip.file("ppt/slides/slide1.xml", "<um/>");
    zip.file("ppt/slides/slide2.xml", "<dois/>");
    zip.file("ppt/media/a.jpg", new Uint8Array([1, 2, 3]));
    const out = await editSlides(await zip.generateAsync({ type: "arraybuffer" }), 2, (xml, i) => `${xml}${i}`);
    const again = await JSZip.loadAsync(out);
    expect(await again.file("ppt/slides/slide2.xml")!.async("string")).toBe("<dois/>1");
    expect(await again.file("[Content_Types].xml")!.async("string")).toBe("<Types/>");
    expect([...(await again.file("ppt/media/a.jpg")!.async("uint8array"))]).toEqual([1, 2, 3]);
    // Pastas vazias: há serviço na nuvem que recusa o arquivo com elas.
    expect(Object.keys(again.files)).toEqual(["[Content_Types].xml", "ppt/slides/slide1.xml", "ppt/slides/slide2.xml", "ppt/media/a.jpg"]);
  });
});
