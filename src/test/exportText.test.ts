// Textos medidos na tela para o PowerPoint editável e para a busca no PDF.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractTextBlocks } from "@/lib/exportRaster";

const CHAR = 10, LINE = 40;
const box = (x: number, y: number, width: number, height: number) => ({ x, y, width, height, left: x, top: y, right: x + width, bottom: y + height }) as DOMRect;

/** jsdom não desenha: cada letra tem 10 px e cada elemento diz onde está em data-at="x,y,l,a". */
const rectOf = (el: Element | null): number[] => (el instanceof HTMLElement && el.dataset.at ? el.dataset.at.split(",").map(Number) : el ? rectOf(el.parentElement) : [0, 0, 1920, 1080]);
const straight = (el: Element | null): boolean => !el || ((el as HTMLElement).style.transform || "none") === "none" && straight(el.parentElement);

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const [x, y, w, h] = rectOf(this);
    // Girada, a caixa anda 5 px para baixo: o giro não é em torno do centro.
    return box(x, straight(this) ? y : y + 5, w, h);
  });
  Range.prototype.getBoundingClientRect = function (this: Range) {
    const el = this.startContainer.parentElement!;
    const [x, y] = rectOf(el);
    let before = this.startOffset;
    for (let n = this.startContainer.previousSibling; n; n = n.previousSibling) before += n.textContent?.length ?? 0;
    return box(x + before * CHAR, y, (this.endOffset - this.startOffset) * CHAR, LINE);
  };
});
afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ""; });

function measure(html: string) {
  document.body.innerHTML = `<div id="s">${html}</div>`;
  return extractTextBlocks(document.getElementById("s")!);
}

describe("extractTextBlocks", () => {
  it("número e unidade em nós vizinhos não ganham espaço; palavras separadas ganham", () => {
    document.body.innerHTML = `<div id="s"><p data-at="100,100,400,40"></p></div>`;
    document.querySelector("p")!.append("90", "%", " da luz");
    const [b] = extractTextBlocks(document.getElementById("s")!);
    expect(b.lines.map((l) => l.text)).toEqual(["90% da luz"]);
    expect(b.lineRuns.map((r) => r.text).join("")).toBe("90% da luz");
  });

  it("número no meio do círculo sai centralizado", () => {
    const [flex, column, plain] = measure(`
      <div data-at="0,0,90,90" style="display:flex;align-items:center;justify-content:center">4</div>
      <div data-at="0,0,90,90" style="display:flex;flex-direction:column;align-items:center">4</div>
      <div data-at="0,0,90,90" style="display:flex;align-items:center">4</div>`);
    expect([flex.align, column.align, plain.align]).toEqual(["center", "center", "left"]);
    expect(flex).toMatchObject({ x: 0, w: 90 });
  });

  it("título torto é medido reto, com o giro guardado e o slide como estava", () => {
    const [b, below] = measure(`
      <div id="t" style="transform: matrix(0.9986, -0.0523, 0.0523, 0.9986, 0, 0)"><h1 data-at="100,200,300,80">Cidades</h1></div>
      <p data-at="100,400,300,40">Reto</p>`);
    expect(b.tilt!.deg).toBeCloseTo(-3, 1);
    // O bloco acompanha o lugar da tela (5 px abaixo) e o ponto de giro é o centro visto.
    expect(b).toMatchObject({ x: 100, y: 205, tilt: { x: 250, y: 245 } });
    expect(b.lines[0]).toMatchObject({ x: 100, y: 205, w: 70 });
    expect(document.getElementById("t")!.getAttribute("style")).toBe("transform: matrix(0.9986, -0.0523, 0.0523, 0.9986, 0, 0)");
    expect(below.tilt).toBeUndefined();
  });
});
