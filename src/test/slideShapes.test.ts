// Formas do slide que saem da imagem de fundo e viram objetos do PowerPoint.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { styleDrawingsOnce } from "@/lib/exportRaster";
import { liftShapes } from "@/lib/slideShapes";

/** jsdom não desenha: cada elemento diz onde está em data-at="x,y,l,a". */
const rectOf = (el: Element | null): number[] => {
  const at = (el as HTMLElement | null)?.dataset?.at ?? el?.getAttribute?.("data-at");
  return at ? at.split(",").map(Number) : el?.parentElement ? rectOf(el.parentElement) : [0, 0, 1920, 1080];
};
beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const [x, y, width, height] = rectOf(this);
    return { x, y, width, height, left: x, top: y, right: x + width, bottom: y + height } as DOMRect;
  });
  // Nem calcula degradê e raio de canto: vêm de data-gradient e data-radius.
  const real = window.getComputedStyle.bind(window);
  vi.spyOn(window, "getComputedStyle").mockImplementation((el) => {
    const { gradient, radius } = (el as HTMLElement).dataset;
    return new Proxy(real(el), {
      get: (cs, key) => {
        if (key === "backgroundImage") return gradient ?? "none";
        if (key === "getPropertyValue") return (name: string) => (radius && name.endsWith("-radius") ? `${radius}px` : cs.getPropertyValue(name));
        return Reflect.get(cs, key);
      },
    });
  });
});
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ""; });

function lift(html: string) {
  document.body.innerHTML = `<div id="s">${html}</div>`;
  return liftShapes(document.getElementById("s")!);
}
const at = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const card = (slot: string, box: string, inner = "", style = "", radius = 0) => `<div data-slot="${slot}" data-at="${box}" data-radius="${radius}" style="background: rgb(255, 0, 0); ${style}">${inner}</div>`;

describe("liftShapes", () => {
  it("slide sem forma com lugar continua inteiro na imagem", () => {
    expect(lift('<div id="x" data-at="0,0,100,100" style="background: rgb(1, 2, 3)"></div>')).toEqual([]);
    expect(at("#x").style.background).toBe("rgb(1, 2, 3)");
  });

  it("cartão vira forma nativa com cor, cantos e borda, e some da imagem", () => {
    const [box] = lift(card("item-0", "100,200,400,300", "", "border: 4px solid rgba(0, 0, 255, 0.5)", 24));
    expect(box).toMatchObject({ slot: "item-0", x: 100, y: 200, w: 400, h: 300, deg: 0, fill: { hex: "FF0000", alpha: 1 }, line: { hex: "0000FF", alpha: 0.5, width: 4 }, radii: [24, 24, 24, 24] });
    expect(at("[data-slot]").style.background).toBe("none");
    expect(at("[data-slot]").style.borderTopColor).toBe("transparent");
  });

  it("o que está por cima de uma forma sai junto, na ordem da pintura; o que está fora dela fica", () => {
    const shapes = lift(`
      <div id="fundo" data-at="0,0,1920,1080" style="background: rgb(9, 9, 9)"></div>
      <svg id="ligação" data-at="0,0,1000,1000"><path d="M0 0h9"/></svg>
      ${card("item-0", "100,100,300,300", '<svg id="ícone" data-at="120,120,40,40" style="color: red"><path d="M0 0h9"/></svg><i id="fio" data-at="120,300,200,4" style="display: block; background: rgb(0, 0, 0)"></i>')}
      <svg id="longe" data-at="900,900,40,40"><path d="M0 0h9"/></svg>`);
    expect(shapes.map((s) => [s.slot, s.x, s.y, s.picture?.kind])).toEqual([["item-0", 100, 100, undefined], [undefined, 120, 120, "drawing"], [undefined, 120, 300, undefined]]);
    expect(at("#fundo").style.background).toBe("rgb(9, 9, 9)");
    expect(at("#ícone").style.visibility).toBe("hidden");
    expect(at("#ligação").style.visibility).toBe("");
    expect(at("#longe").style.visibility).toBe("");
  });

  it("a ordem de leitura é a posição do elemento no slide", () => {
    const orders = lift(card("item-0", "0,0,10,10") + card("item-1", "20,0,10,10")).map((s) => s.order);
    expect(orders).toEqual([0, 1]);
  });

  it("borda só de um lado vira um filete; a de cima mais grossa acompanha o cartão", () => {
    const shapes = lift(card("item-0", "100,100,400,200", '<p data-at="120,150,300,50" style="border-left: 6px solid rgb(0, 255, 0)"></p>', "border-top: 10px solid rgb(0, 0, 255)"));
    expect(shapes.map((s) => [s.slot, s.part, s.x, s.y, s.w, s.h, (s.fill as { hex: string }).hex])).toEqual([
      ["item-0", undefined, 100, 100, 400, 200, "FF0000"],
      ["item-0", "top", 100, 100, 400, 10, "0000FF"],
      [undefined, "left", 120, 150, 6, 50, "00FF00"],
    ]);
  });

  it("filete tracejado continua tracejado", () => {
    const [, dash] = lift(card("item-0", "100,100,400,200", '<p data-at="120,150,300,50" style="border-left: 6px dashed rgb(0, 255, 0)"></p>'));
    expect(dash).toMatchObject({ x: 123, y: 150, w: 0, h: 50, line: { hex: "00FF00", width: 6, dash: true } });
    expect(dash.fill).toBeUndefined();
  });

  it("foto: recorte da moldura arredondada, ponto de interesse e a cor de espera por baixo", () => {
    const [photo] = lift(`<div data-photo="" data-slot="photo" data-at="0,0,800,600" data-radius="40" style="overflow: hidden; position: relative">
      <div id="espera" data-at="1,1,798,598" data-gradient="linear-gradient(135deg, rgb(1, 1, 1), rgb(2, 2, 2))" style="position: absolute"></div>
      <img alt="Praia" src="https://x.test/a.jpg" data-at="0,0,800,600" style="position: absolute; object-fit: cover; object-position: 25% 50%"></div>`);
    expect(photo).toMatchObject({ slot: "photo", x: 0, y: 0, w: 800, h: 600, radii: [40, 40, 40, 40], picture: { kind: "photo", url: "https://x.test/a.jpg", alt: "Praia", at: [0.25, 0.5] } });
    expect(photo.fill).toMatchObject({ deg: 135, stops: [{ hex: "010101", pos: 0 }, { hex: "020202", pos: 1 }] });
    expect(at("img").style.visibility).toBe("hidden");
    expect(at("#espera").style.background).toBe("none");
  });

  it("foto que não carregou fica como a tela mostra: a cor no lugar", () => {
    const [box, ...rest] = lift(`<div data-photo="" data-slot="photo" data-at="0,0,800,600" style="overflow: hidden; position: relative">
      <div data-at="1,1,798,598" data-gradient="linear-gradient(rgb(1, 1, 1), rgb(2, 2, 2))" style="position: absolute"></div>
      <img alt="" data-broken="" src="https://x.test/a.jpg" data-at="0,0,800,600" style="position: absolute; object-fit: cover"></div>`);
    expect(rest).toEqual([]);
    expect(box).toMatchObject({ slot: "photo", fill: { deg: 180 } });
    expect(box.picture).toBeUndefined();
  });

  it("o que a moldura corta sai cortado", () => {
    const [, bar] = lift(card("panel", "100,100,400,400", '<b data-at="50,450,500,100" style="display: block; position: absolute; background: rgb(0, 0, 0)"></b>', "overflow: hidden; position: relative"));
    expect(bar).toMatchObject({ x: 100, y: 450, w: 400, h: 50 });
  });

  it("peça torta gira em torno do próprio centro, com a medida reta", () => {
    const [box] = lift(card("item-0", "90,90,220,220", "", "width: 200px; height: 100px; transform: matrix(0.9848, 0.1736, -0.1736, 0.9848, 0, 0)"));
    expect(box.deg).toBeCloseTo(10, 0);
    expect(box).toMatchObject({ w: 200, h: 100 });
    expect(box.x + box.w / 2).toBeCloseTo(200, 6);
    expect(box.y + box.h / 2).toBeCloseTo(200, 6);
  });

  it("barra guarda de que lado cresce", () => {
    const bar = (id: string, grow: string, origin: string) => card(id, "0,0,100,200", "", `transform-origin: ${origin}`).replace("<div", `<div data-grow="${grow}"`);
    const sides = lift(bar("item-0", "y", "50px 200px") + bar("item-1", "y", "50px 0px") + bar("item-2", "x", "0px 100px") + bar("item-3", "x", "100px 100px") + card("item-4", "0,0,9,9")).map((s) => s.grows);
    expect(sides).toEqual(["bottom", "top", "left", "right", undefined]);
  });

  it("transparência dos que estão em volta conta", () => {
    const [box] = lift(`<div style="opacity: 0.5">${card("item-0", "0,0,100,100", "", "opacity: 0.5")}</div>`);
    expect(box.fill).toMatchObject({ alpha: 0.25 });
  });

  it("o que não dá para refazer fica na imagem, e a forma que ele cobre também", () => {
    const shapes = lift(card("item-0", "0,0,300,300", '<canvas data-at="10,10,50,50"></canvas>') + card("item-1", "400,0,300,300"));
    expect(shapes.map((s) => s.slot)).toEqual(["item-1"]);
    expect(document.querySelector<HTMLElement>('[data-slot="item-0"]')!.style.background).toBe("rgb(255, 0, 0)");
  });

  it("desenho no lugar da cor do bloco (faixa, fatia) leva o lugar dele", () => {
    const [band] = lift('<div data-slot="item-2" data-at="0,0,300,100"><svg data-at="0,0,300,100"><path d="M0 0h9"/></svg></div>');
    expect(band).toMatchObject({ slot: "item-2", picture: { kind: "drawing" } });
    expect(band.picture).toHaveProperty("svg", expect.stringContaining("<svg"));
  });
});

describe("styleDrawingsOnce", () => {
  it("giro, margem e opacidade saem da cópia do desenho e continuam valendo para o elemento", () => {
    document.body.innerHTML = '<div id="s"><svg id="icone" style="margin-top: 12px; margin-block-start: 12px; transform: rotate(180deg); opacity: 0.5; color: rgb(1, 2, 3)"><g style="transform: scale(2)"></g></svg><svg id="reto" style="width: 40px"></svg></div>';
    styleDrawingsOnce(document.getElementById("s")!);
    const icon = document.getElementById("icone")!;
    expect(icon.getAttribute("style")).toBe("color: rgb(1, 2, 3);");
    expect(getComputedStyle(icon)).toMatchObject({ marginTop: "12px", transform: "rotate(180deg)", opacity: "0.5" });
    expect(icon.querySelector("g")!.getAttribute("style")).toContain("scale(2)");
    expect(document.getElementById("reto")!.outerHTML).toBe('<svg id="reto" style="width: 40px"></svg>');
    document.head.querySelectorAll("style").forEach((el) => el.remove());
  });
});
