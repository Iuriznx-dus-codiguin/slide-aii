import { readFileSync } from "node:fs";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";
import { Navbar } from "@/components/landing/Navbar";
import { render as renderRoute } from "@/entry-server";
import { capturePrerenderedRoot } from "@/lib/prerender";
import { renderPage } from "../../scripts/prerender-routes.ts";

// Vindo de /templates, "Recursos" abria /#features no topo: o navegador escolhe
// o alvo da âncora no HTML pré-renderizado e o React troca esse HTML antes de a
// rolagem acontecer. O jsdom não tem layout nem rola a página, então aqui se
// confere quem o app manda rolar depois da troca, a partir do HTML do build.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => ({ user: null, session: null, loading: false }),
}));

const route = { path: "/" };
const homeHtml = renderPage(readFileSync("index.html", "utf8"), route, renderRoute("/"));
const sectionLinks = (() => {
  const { container } = render(<MemoryRouter><Navbar /></MemoryRouter>);
  const hrefs = [...container.querySelectorAll('a[href^="/#"]')].map((a) => a.getAttribute("href")!);
  cleanup();
  return hrefs;
})();

const scrolled = vi.fn<(el: Element, options: unknown) => void>();
/** Avisa quem observa o tamanho da página, como quando uma fonte chega e o texto muda de altura. */
let resizePage: () => void;
let finishFonts: () => void;

/** Como main.tsx: a página chega pré-renderizada e o React monta por cima. */
const open = async (url: string) => {
  window.history.replaceState(null, "", url);
  document.body.innerHTML = new DOMParser().parseFromString(homeHtml, "text/html").body.innerHTML;
  const root = document.getElementById("root")!;
  const prerendered = document.getElementById(url.split("#")[1] ?? "");
  capturePrerenderedRoot(root, window.location.pathname);
  root.replaceChildren(); // o que o createRoot faz com o HTML pré-renderizado ao montar
  await act(async () => { render(<App />, { container: root }); });
  await waitFor(() => expect(root.querySelector("main #features")).not.toBeNull());
  return { prerendered };
};

const stubNavigation = (type: string) =>
  vi.spyOn(performance, "getEntriesByType").mockImplementation((kind) => (kind === "navigation" ? [{ type }] : []) as never);

beforeEach(() => {
  scrolled.mockClear();
  Element.prototype.scrollIntoView = function (options) { scrolled(this, options); };
  Element.prototype.scrollTo ??= () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } });
  const observers = new Set<() => void>();
  resizePage = () => observers.forEach((notify) => notify());
  vi.stubGlobal("ResizeObserver", class {
    constructor(private notify: () => void) {}
    observe(el: Element) { if (el === document.body) observers.add(this.notify); }
    unobserve() {}
    disconnect() { observers.delete(this.notify); }
  });
  const ready = new Promise<void>((resolve) => { finishFonts = resolve; });
  Object.defineProperty(document, "fonts", { configurable: true, value: { ready } });
  stubNavigation("navigate");
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document, "fonts");
  window.history.replaceState(null, "", "/");
});

describe("âncora da URL ao abrir a home", () => {
  it("o menu tem os três links de seção", () => {
    expect(sectionLinks).toEqual(["/#how", "/#features", "/#pricing"]);
  });

  it.each(sectionLinks)("%s: rola até a seção montada pelo React, não a do HTML pré-renderizado", async (href) => {
    const { prerendered } = await open(href);
    expect(prerendered, "a seção existe no HTML pré-renderizado").not.toBeNull();
    expect(scrolled).toHaveBeenCalledTimes(1);
    const [target, options] = scrolled.mock.calls[0];
    expect(target).toBe(document.getElementById(href.slice(2)));
    expect(target).not.toBe(prerendered);
    expect(options).toEqual({ behavior: "instant" });
  });

  it("mantém a seção no lugar enquanto as fontes chegam, e para quando a página termina", async () => {
    await open("/#pricing");
    scrolled.mockClear();
    resizePage();
    expect(scrolled.mock.calls).toEqual([[document.getElementById("pricing"), { behavior: "instant" }]]);
    await act(async () => finishFonts());
    scrolled.mockClear();
    resizePage();
    expect(scrolled).not.toHaveBeenCalled();
  });

  it.each(["wheel", "touchmove", "keydown", "pointerdown"])("%s: se a pessoa mexe na página, para de ajustar", async (type) => {
    await open("/#pricing");
    scrolled.mockClear();
    window.dispatchEvent(new Event(type));
    resizePage();
    await act(async () => finishFonts());
    expect(scrolled).not.toHaveBeenCalled();
  });

  it("sem âncora, com âncora desconhecida ou malformada, não rola", async () => {
    for (const url of ["/", "/#nao-existe", "/#%E0%A4%A"]) {
      await open(url);
      cleanup();
    }
    expect(scrolled).not.toHaveBeenCalled();
  });

  // Com "reduzir movimento" o navegador rola na hora, antes de o React montar.
  it("se o navegador já chegou à seção, só a mantém no lugar", async () => {
    vi.stubGlobal("scrollY", 900);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 0 } as DOMRect);
    await open("/#features");
    scrolled.mockClear();
    resizePage();
    expect(scrolled.mock.calls).toEqual([[document.getElementById("features"), { behavior: "instant" }]]);
  });

  it("não tira a pessoa do lugar se a página já rolou para outro ponto", async () => {
    vi.stubGlobal("scrollY", 900);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ top: 400 } as DOMRect);
    await open("/#features");
    resizePage();
    expect(scrolled).not.toHaveBeenCalled();
  });

  it.each(["reload", "back_forward"])("%s: deixa o navegador devolver a posição em que a pessoa estava", async (type) => {
    stubNavigation(type);
    await open("/#features");
    expect(scrolled).not.toHaveBeenCalled();
  });
});
