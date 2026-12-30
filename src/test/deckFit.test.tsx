// Ajuste do texto dos slides com marca. O jsdom não calcula layout, então as
// medidas são simuladas: o que se testa é a conversa entre o texto e o desenho.
import { act, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FitRoot, Stage, useBox } from "@/components/deck/kit";

/** Avisa só quem mudou de tamanho, como o navegador. */
const observers = new Set<FakeObserver>();
class FakeObserver {
  private el?: HTMLElement;
  private size = "";
  constructor(private run: () => void) { observers.add(this); }
  observe(el: HTMLElement) { this.el = el; }
  disconnect() { observers.delete(this); }
  notify() {
    const size = `${this.el!.clientWidth}x${this.el!.clientHeight}`;
    if (size !== this.size) { this.size = size; this.run(); }
  }
}

/** Mede cada elemento conforme o estado do slide, como o navegador faria. */
function layout(measure: (el: HTMLElement, fit: number) => { w: number; h: number; text?: number }) {
  const read = (el: HTMLElement) => measure(el, Number(el.closest<HTMLElement>(".deck")?.style.getPropertyValue("--fit") || 1));
  const define = (name: string, get: (el: HTMLElement) => number) =>
    vi.spyOn(HTMLElement.prototype, name as never, "get" as never).mockImplementation(function (this: HTMLElement) { return get(this) as never; } as never);
  define("clientWidth", (el) => read(el).w);
  define("clientHeight", (el) => read(el).h);
  define("offsetHeight", (el) => read(el).h);
  define("scrollWidth", (el) => read(el).text ?? read(el).w);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const { w, h } = read(this);
    return { left: 0, top: 0, right: w, bottom: h, width: w, height: h } as DOMRect;
  });
}

const fitOf = (container: HTMLElement) => Number(container.querySelector<HTMLElement>(".deck")!.style.getPropertyValue("--fit"));

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); observers.clear(); });

describe("ajuste do texto ao lado de um desenho", () => {
  it("diminui quando um cartão passa da área, e só o necessário", () => {
    layout((el, fit) => ({ w: 1000, h: el.dataset.b !== undefined ? 500 * fit : el.dataset.box !== undefined ? 400 : 1080 }));
    // O jsdom só informa o respiro que estiver escrito no próprio elemento.
    const { container } = render(<FitRoot watch={["slide"]}><Stage style={{ padding: 0 }}><div data-b="">cartão</div></Stage></FitRoot>);
    expect(500 * fitOf(container)).toBeLessThanOrEqual(402);
    expect(fitOf(container)).toBeGreaterThan(0.74);
  });

  it("o texto e o desenho param de se ajustar um ao outro", () => {
    vi.stubGlobal("ResizeObserver", FakeObserver);
    // Com o texto cheio sobram 400 px, e nessa medida o texto não cabe. Com o
    // texto menor sobram 600, e aí ele cabe cheio. Um desfaz o outro.
    layout((el, fit) => {
      if (el.dataset.t !== undefined) return { w: 1000, h: 40, text: el.dataset.h === "400" && fit > 0.6 ? 1200 : 1000 };
      if (el.dataset.box !== undefined) return { w: 1000, h: fit > 0.99 ? 400 : 600 };
      return { w: 1920, h: 1080 };
    });
    function Drawing() {
      const [ref, { h }] = useBox();
      return <div ref={ref} data-box=""><p data-t="" data-h={h}>texto</p></div>;
    }
    const { container } = render(<FitRoot watch={["slide"]}><Drawing /></FitRoot>);
    const state = () => `${container.querySelector("p")!.dataset.h} ${fitOf(container)}`;
    const seen: string[] = [];
    for (let i = 0; i < 16; i++) {
      act(() => { for (const o of [...observers]) o.notify(); });
      seen.push(state());
    }
    const last = seen.slice(-6);
    expect(new Set(last).size, seen.join(" | ")).toBe(1);
    // O desenho usa a medida real e o texto cabe nela.
    expect(last[0]).toMatch(/^600 0\.\d+$/);
  });
});
