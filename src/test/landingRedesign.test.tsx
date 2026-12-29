import { readFileSync } from "node:fs";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Audience } from "@/components/landing/Audience";
import { FAQ } from "@/components/landing/FAQ";
import { FeatureList } from "@/components/landing/FeatureList";
import { LANDING_FACTS } from "@/components/landing/facts";
import { Pricing } from "@/components/landing/Pricing";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { UseCases } from "@/components/landing/UseCases";
import { HERO_EXAMPLES } from "@/components/landing/useHeroDemo";
import { render as renderPage } from "@/entry-server";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";
import { TEMPLATES } from "@/lib/templates";
import { MAX_SLIDES } from "../../supabase/functions/_shared/plans";

const { trackEvent } = vi.hoisted(() => ({ trackEvent: vi.fn() }));
vi.mock("@/lib/analytics", async (original) => ({ ...(await original<object>()), trackEvent }));
// Só interessa que a próxima tela seja pedida, não o conteúdo dela.
vi.mock("@/pages/Auth", () => ({ default: () => null }));
vi.mock("@/pages/Generate", () => ({ default: () => null }));

globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
} as unknown as typeof IntersectionObserver;

// O jsdom não rola elementos; a lista de abas usa isto para centralizar a ativa.
Element.prototype.scrollTo ??= () => {};

const home = renderPage("/").html;
const fact = (label: RegExp) => LANDING_FACTS.find((f) => label.test(f.label))?.value;

const Where = () => {
  const { pathname, search } = useLocation();
  return <output data-testid="where">{pathname + search}</output>;
};
const openForm = () => render(<MemoryRouter><ThemeForm location="topo" label="Tema" /><Where /></MemoryRouter>);

beforeEach(() => trackEvent.mockClear());

describe("landing — números e promessas", () => {
  it("os números da faixa são os limites reais do produto", () => {
    expect(fact(/slides/)).toBe(MAX_SLIDES);
    expect(fact(/tipos/)).toBe(PRESENTATION_TYPES.length);
    expect(fact(/modelos/)).toBe(TEMPLATES.length);
    const languages = readFileSync("src/pages/Generate.tsx", "utf8").match(/<SelectItem value="(pt-BR|en|es)">/g);
    expect(fact(/idiomas/)).toBe(languages?.length);
  });

  it("não traz de volta promessas sem lastro", () => {
    for (const bad of ["23s", "Mais popular", "Dashboards integrados", "Campanhas que convertem", "depoimento"]) {
      expect(home, bad).not.toContain(bad);
    }
  });

  it("o título do topo é uma frase completa para buscadores e leitores de tela", () => {
    const h1 = home.match(/<h1[^>]*>([\s\S]*?)<\/h1>/)?.[1].replace(/<[^>]+>/g, "");
    expect(h1).toBe("Digite o tema e a IA cria a apresentação da sua aula, do seu negócio ou do seu TCC");
    expect(HERO_EXAMPLES.map((e) => e.tab)).toEqual(["Aula", "Negócio", "TCC"]);
  });

  it("o comparativo saiu e a página fala com quem estuda e com quem ensina", () => {
    expect(home).not.toContain("Compare os planos");
    expect(home).toContain("Para quem estuda");
    expect(home).toContain("Para quem ensina");
  });

  it("a chamada para criar se repete ao longo da página", () => {
    const links = home.match(/href="\/gerar(\?[^"]*)?"/g) ?? [];
    const forms = home.match(/name="tema"/g) ?? [];
    expect(forms).toHaveLength(2); // topo e fechamento
    expect(links.length).toBeGreaterThanOrEqual(5); // passos, recursos e os três planos
  });

  it("toda imagem tem texto alternativo ou é decorativa, e reserva o próprio espaço", () => {
    const images = home.match(/<img\b[^>]*>/g) ?? [];
    expect(images.length).toBeGreaterThan(10);
    for (const img of images) {
      expect(img).toMatch(/\balt="/);
      expect(img).toMatch(/\bwidth="\d+"/);
      expect(img).toMatch(/\bheight="\d+"/);
      // Se src vier antes, o navegador baixa a página inteira de uma vez (Screen.tsx).
      if (img.includes('loading="lazy"')) expect(img.indexOf("loading=")).toBeLessThan(img.search(/\bsrc(set)?=/i));
    }
  });
});

describe("landing — caminho até o gerador", () => {
  it("leva o tema digitado, codificado, sem mandar o texto para o analytics", async () => {
    openForm();
    fireEvent.change(screen.getByLabelText("Tema"), { target: { value: "  Vendas & metas: 100%? " } });
    const button = screen.getByRole("button", { name: "Criar apresentação" });
    fireEvent.click(button);
    expect(button).toHaveAttribute("aria-busy", "true");
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/gerar?tema=Vendas%20%26%20metas%3A%20100%25%3F"));
    expect(trackEvent.mock.calls).toEqual([["landing_cta_click", { location: "topo" }]]);
  });

  it("sem tema, abre o gerador vazio", async () => {
    openForm();
    fireEvent.click(screen.getByRole("button", { name: "Criar apresentação" }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent(/^\/gerar$/));
  });
});

describe("landing — planos, usos e perguntas", () => {
  it("há uma aba para cada tipo que o gerador oferece", () => {
    render(<UseCases />, { wrapper: MemoryRouter });
    expect(screen.getAllByRole("tab").map((t) => t.textContent?.trim())).toEqual([...PRESENTATION_TYPES]);
  });

  it("a pergunta abre e fecha pelo próprio botão", () => {
    render(<FAQ />, { wrapper: MemoryRouter });
    const question = screen.getByRole("button", { name: "O que é o SlideAI?" });
    expect(question).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(question);
    expect(question).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(question);
    expect(question).toHaveAttribute("aria-expanded", "false");
  });
});

describe("landing — versão resumida do celular", () => {
  const hidden = (el: Element | null) => !!el?.closest('[class*="max-lg:hidden"]');

  it("mostra um público por vez, sem tirar o outro do HTML", () => {
    render(<Audience />, { wrapper: MemoryRouter });
    const study = screen.getByRole("heading", { name: "Para quem estuda" });
    const teach = screen.getByRole("heading", { name: "Para quem ensina" });
    expect([hidden(study), hidden(teach)]).toEqual([false, true]);
    fireEvent.click(screen.getByRole("button", { name: "Eu ensino" }));
    expect([hidden(study), hidden(teach)]).toEqual([true, false]);
  });

  it("separa as perguntas por assunto", () => {
    render(<FAQ />, { wrapper: MemoryRouter });
    const paid = screen.getByRole("button", { name: "Existe plano gratuito?" });
    expect(hidden(paid)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Pagamento" }));
    expect(hidden(paid)).toBe(false);
    expect(hidden(screen.getByRole("button", { name: "O que é o SlideAI?" }))).toBe(true);
  });

  it("lista os seis recursos e abre um de cada vez", () => {
    render(<FeatureList />);
    const items = screen.getAllByRole("button");
    expect(items).toHaveLength(6);
    fireEvent.click(items[1]);
    expect(items.map((b) => b.getAttribute("aria-expanded"))).toEqual(["false", "true", "false", "false", "false", "false"]);
  });
});

describe("landing — trocas automáticas", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("IntersectionObserver", class {
      constructor(private callback: IntersectionObserverCallback) {}
      observe(target: Element) {
        this.callback([{ isIntersecting: true, intersectionRatio: 1, target } as IntersectionObserverEntry], this as unknown as IntersectionObserver);
      }
      disconnect() {}
    });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  /** O tempo real controla a troca, mesmo sem eventos de animação CSS. */
  const tick = () => act(() => { vi.advanceTimersByTime(7000); });
  const cycle = () => screen.getAllByRole("button", { pressed: true }).map((b) => b.textContent?.replace(/(-|até )\d+%/, ""));
  const tab = () => screen.getByRole("tab", { selected: true }).textContent;

  it("os planos passam por trimestral, anual e mensal, e o botão de assinar acompanha", () => {
    render(<Pricing />, { wrapper: MemoryRouter });
    const seen = [cycle()[0]];
    for (let i = 0; i < 3; i++) { tick(); seen.push(cycle()[0]); }
    expect(seen).toEqual(["Trimestral", "Anual", "Mensal", "Trimestral"]);
    tick();
    expect(screen.getByRole("link", { name: "Assinar PRO anual" })).toBeInTheDocument();
  });

  it("escolher um período desliga a troca; dá para retomar", () => {
    render(<Pricing />, { wrapper: MemoryRouter });
    fireEvent.click(screen.getByRole("button", { name: /^Mensal/ }));
    expect(screen.queryByTestId("auto-progress")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retomar troca automática do período" }));
    tick();
    expect(cycle()).toEqual(["Trimestral"]);
    fireEvent.click(screen.getByRole("button", { name: "Pausar troca automática do período" }));
    expect(screen.queryByTestId("auto-progress")).toBeNull();
  });

  it("os tipos de apresentação passam em ordem e voltam ao começo", () => {
    render(<UseCases />, { wrapper: MemoryRouter });
    const seen = [tab()];
    for (let i = 0; i < PRESENTATION_TYPES.length; i++) { tick(); seen.push(tab()); }
    expect(seen).toEqual([...PRESENTATION_TYPES, PRESENTATION_TYPES[0]]);
  });

  it("com movimento reduzido nada troca sozinho nem oferece pausa", () => {
    const original = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: /reduced-motion/.test(q), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
    try {
      render(<Pricing />, { wrapper: MemoryRouter });
      expect(screen.queryByTestId("auto-progress")).toBeNull();
      expect(screen.queryByRole("button", { name: /troca automática/ })).toBeNull();
    } finally {
      window.matchMedia = original;
    }
  });

  it("cada público tem uma apresentação inteira de exemplo no topo", () => {
    for (const e of HERO_EXAMPLES) {
      expect(e.slides, e.tab).toHaveLength(6);
      expect(new Set(e.slides.map((s) => s.alt)).size, e.tab).toBe(6);
      for (const s of e.slides) expect(s.src, s.alt).toMatch(/topo-.+\.webp$/);
    }
    // A primeira já vem no HTML; as outras só entram depois que a página carregou.
    expect(home).toContain("topo-aula-1-400");
    expect(home).not.toContain("topo-tcc-1-400");
    expect(home).toContain("Zuzu, a arara-azul do SlideAI");
  });
});
