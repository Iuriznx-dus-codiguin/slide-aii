import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import App from "@/App";

// Ao voltar de /templates ou /ajuda, a home abria no topo e atravessava a
// página rolando; se ainda havia uma rolagem em curso, ficava no topo de vez.
// O jsdom não rola nem faz layout: aqui se confere para onde o app manda rolar.
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
vi.mock("@/hooks/useAuth", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => children,
  useAuth: () => ({ user: null, session: null, loading: false }),
}));

const scrollTo = vi.fn();
const personScrollsTo = (y: number) => {
  vi.stubGlobal("scrollY", y);
  fireEvent.scroll(window);
};
const nextFrame = () => act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));
/** Destino da rolagem depois que a página voltou e se acomodou (nenhum, se o app não mandou rolar). */
const landedAt = async () => {
  for (let i = 0; i < 3; i++) await nextFrame();
  const calls = scrollTo.mock.calls.map(([options]) => options);
  scrollTo.mockClear();
  for (const { behavior } of calls) expect(behavior).toBe("instant");
  return [...new Set(calls.map(({ top }) => top))];
};
const home = () => waitFor(() => expect(document.querySelector("main #pricing")).not.toBeNull());
const templates = () => waitFor(() => {
  expect(document.querySelector("main #pricing")).toBeNull();
  expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
});
const openTemplates = async () => {
  fireEvent.click(within(document.querySelector("header nav") as HTMLElement).getByRole("link", { name: "Templates" }));
  await templates();
};
/** O clique em "Preços" na home. O jsdom avisa o roteador logo depois, e não na hora como os navegadores. */
const openPricing = () => act(async () => {
  const done = new Promise((resolve) => window.addEventListener("hashchange", resolve, { once: true }));
  window.location.hash = "#pricing";
  await done;
});
const back = () => act(async () => { window.history.back(); });
const forward = () => act(async () => { window.history.forward(); });

beforeEach(async () => {
  scrollTo.mockClear();
  vi.stubGlobal("scrollTo", scrollTo);
  Element.prototype.scrollTo ??= () => {};
  vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} takeRecords() { return []; } });
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  window.history.pushState(null, "", "/");
  render(<App />);
  await home();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("posição da página ao voltar e avançar", () => {
  it("a home volta direto para onde a pessoa estava, a cada ida e volta", async () => {
    for (const y of [900, 4200]) {
      personScrollsTo(y);
      await openTemplates();
      expect(scrollTo).not.toHaveBeenCalled();
      personScrollsTo(0);
      await back();
      await home();
      expect(await landedAt()).toEqual([y]);
    }
  });

  it("avançar também devolve a posição da outra página", async () => {
    await openTemplates();
    personScrollsTo(350);
    await back();
    await home();
    await landedAt();
    await forward();
    await templates();
    expect(await landedAt()).toEqual([350]);
  });

  it("entre seções da própria home, a rolagem continua por conta do navegador", async () => {
    personScrollsTo(900);
    await openPricing();
    personScrollsTo(4200);
    await back();
    await waitFor(() => expect(window.location.hash).toBe(""));
    expect(await landedAt()).toEqual([]);
  });

  // Uma animação em curso e as seções que se ajustam ao montar ainda mexem na posição no quadro seguinte.
  it("recoloca a posição no quadro seguinte à volta", async () => {
    personScrollsTo(900);
    await openTemplates();
    const frames: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => frames.push(callback));
    await back();
    await home();
    scrollTo.mockClear();
    act(() => frames.splice(0).forEach((callback) => callback(performance.now())));
    expect(scrollTo.mock.calls).toEqual([[{ top: 900, behavior: "instant" }]]);
  });

  it("não confunde a seção aberta pelo menu com outra página sem chave no histórico", async () => {
    personScrollsTo(100);
    await openPricing();
    personScrollsTo(4200);
    await openTemplates();
    personScrollsTo(0);
    await back();
    await home();
    expect(window.location.hash).toBe("#pricing");
    expect(await landedAt()).toEqual([4200]);
  });
});
