import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FAQ } from "@/components/landing/FAQ";
import { LANDING_FACTS } from "@/components/landing/facts";
import { PlanComparison } from "@/components/landing/PlanComparison";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { UseCases } from "@/components/landing/UseCases";
import { render as renderPage } from "@/entry-server";
import { PLAN_MONTHLY_CREDITS, SINGLE_PURCHASE_CREDITS } from "@/lib/cakto";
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
    for (const bad of ["GPT-6", "23s", "Mais popular", "Dashboards integrados", "Campanhas que convertem", "depoimento"]) {
      expect(home, bad).not.toContain(bad);
    }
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
  it("o comparativo usa os volumes da cobrança", () => {
    render(<PlanComparison />, { wrapper: MemoryRouter });
    const row = screen.getByRole("rowheader", { name: "Créditos" }).closest("tr")!;
    const cells = within(row).getAllByRole("cell").map((c) => c.textContent);
    const fmt = (n: number) => n.toLocaleString("pt-BR");
    expect(cells[0]).toContain(fmt(SINGLE_PURCHASE_CREDITS));
    expect(cells[1]).toContain(fmt(PLAN_MONTHLY_CREDITS.mensal));
    expect(cells[2]).toContain(fmt(PLAN_MONTHLY_CREDITS.max_mensal));
  });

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
