import { readFileSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { OFFER_ITEMS } from "@/components/landing/pricingOffers";
import { Pricing } from "@/components/landing/Pricing";
import { render as renderPage } from "@/entry-server";
import { PLAN_MONTHLY_CREDITS, SINGLE_PURCHASE_CREDITS, checkoutUrlFor } from "@/lib/cakto";

// whileInView (framer-motion) usa IntersectionObserver, que o jsdom não tem.
globalThis.IntersectionObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
} as unknown as typeof IntersectionObserver;

const html = readFileSync("index.html", "utf8");
// HTML da home como o build pré-renderiza (head + conteúdo); o FAQ do JSON-LD
// é conferido em src/test/prerender.test.tsx.
const home = renderPage("/");

describe("home — metadados e promessas", () => {
  it("sem promessas antigas nem marca de terceiros", () => {
    for (const source of [html, home.head, home.html]) {
      for (const bad of ["em segundos", "@Lovable", "Ilimitado", "gpt-engineer-file-uploads", "Suporte prioritário"]) {
        expect(source, bad).not.toContain(bad);
      }
    }
    expect(html).toContain('<meta data-rh="true" property="og:image" content="https://slideai.com.br/og-image.png" />');
    expect(home.head).toContain('<meta data-rh="true" property="og:image" content="https://slideai.com.br/og-image.png"/>');
    expect(readFileSync("public/og-image.png").length).toBeGreaterThan(10_000);
  });

  it("estimativa do PRO derivada da cota mensal e do avulso, sem bônus de ativação (AGENTS.md)", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    const card = (name: string) => screen.getByRole("heading", { name: `Plano ${name}` }).closest("article")!;
    for (const [name, plan, decks] of [["EDU", "edu_trimestral", 20], ["PRO", "trimestral", 40]] as const) {
      const expected = Math.floor((PLAN_MONTHLY_CREDITS[plan] * 10) / SINGLE_PURCHASE_CREDITS);
      expect(expected).toBe(decks);
      expect(card(name)).toHaveTextContent(`Até ${expected} apresentações por mês`);
      expect(card(name)).toHaveTextContent(`${PLAN_MONTHLY_CREDITS[plan].toLocaleString("pt-BR")} créditos por mês`);
    }
    expect(screen.queryByText(/Suporte prioritário/)).toBeNull();
    expect(screen.queryByText(/Bônus/)).toBeNull();
  });

  it("três planos, na ordem EDU, PRO e Enterprise, sem nada da tabela antiga", () => {
    const { container } = render(<MemoryRouter><Pricing /></MemoryRouter>);
    expect(screen.getAllByRole("heading", { name: /^Plano / }).map((h) => h.textContent)).toEqual(["Plano EDU", "Plano PRO", "Plano Enterprise"]);
    expect(container.textContent).not.toMatch(/\bMAX\b|1\.700|8\.500|147,00|375,00|1\.164|ilimitad/i);
    expect(screen.queryByLabelText(/Preço anterior/)).toBeNull();
  });

  it("o Enterprise não mostra preço e leva ao atendimento corporativo", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    const card = screen.getByRole("heading", { name: "Plano Enterprise" }).closest("article")!;
    expect(card).toHaveTextContent("Sob consulta");
    expect(card.textContent).not.toMatch(/R\$/);
    expect(within(card).getByRole("link", { name: "Fale conosco" })).toHaveAttribute("href", "/suporte/corporativo");
  });

  it("EDU sem oferta na Cakto avisa que ainda não abriu, sem levar a outro checkout", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    const card = screen.getByRole("heading", { name: "Plano EDU" }).closest("article")!;
    if (checkoutUrlFor("edu_trimestral")) {
      expect(within(card).getByRole("link", { name: "Assinar EDU trimestral" })).toBeInTheDocument();
    } else {
      expect(within(card).getByRole("button", { name: "Assinaturas em breve" })).toBeDisabled();
      expect(within(card).queryByRole("link")).toBeNull();
    }
  });

  it("preços e descontos de cada período vêm da tabela", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    // Trimestral (predefinido).
    expect(screen.getByText("49,90")).toBeInTheDocument();
    expect(screen.getByText("88,90")).toBeInTheDocument();
    // Cada cartão mostra o próprio desconto; o seletor vale para os dois.
    expect(screen.getAllByText("-16%")).toHaveLength(1);
    expect(screen.getAllByText("-15%")).toHaveLength(1);
    expect(screen.getAllByText("até 16%")).toHaveLength(1);
    expect(screen.getAllByText("-34%")).toHaveLength(1);
    // 3 × 19,90 − 49,90 e 3 × 34,90 − 88,90.
    expect(screen.getByText(/Economize R\$\s9,80/)).toBeInTheDocument();
    expect(screen.getByText(/Economize R\$\s15,80/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Anual/ }));
    expect(screen.getByText("157,90")).toBeInTheDocument();
    expect(screen.getByText("276,90")).toBeInTheDocument();
    // 12 × 19,90 − 157,90 e 12 × 34,90 − 276,90.
    expect(screen.getByText(/Economize R\$\s80,90/)).toBeInTheDocument();
    expect(screen.getByText(/^Economize R\$\s141,90$/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Mensal/ }));
    expect(screen.queryByText(/^Economize R\$\s[\d,]+$/)).toBeNull();
    expect(screen.getByText("19,90")).toBeInTheDocument();
    expect(screen.getByText("34,90")).toBeInTheDocument();
    // Avulso: porta de entrada sem assinatura, fora dos três cartões.
    const single = screen.getByRole("heading", { name: "Não quer começar com uma assinatura?" }).closest(".ticket") as HTMLElement;
    expect(single).toHaveTextContent("14,90");
    expect(single).toHaveTextContent("500 créditos que não expiram");
    expect(within(single).getByRole("link", { name: "Comprar 500 créditos" })).toBeInTheDocument();
  });

  it("destaca o EDU para estudantes e professores e o PRO como recomendado", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    const slot = (name: string) => screen.getByRole("heading", { name }).closest("article")!.parentElement!;
    expect(slot("Plano EDU")).toHaveTextContent("Ideal para estudantes e professores");
    expect(slot("Plano PRO")).toHaveTextContent("Recomendado");
  });

  it("o letreiro rola também com \"reduzir movimento\" ligado no sistema", () => {
    // Com a preferência ligada (comum no Windows) ele virava um texto parado em duas linhas.
    const css = readFileSync("src/components/landing/landing.css", "utf8");
    const reduced = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reduced).toContain(".landing-page *:not(.tape-track),");
    expect(reduced).not.toMatch(/\.tape(-track|-group|-back|-front)?[\s,[][^{]*\{[^}]*(display: none|flex-wrap|animation)/);
    expect(css).not.toContain("animation-play-state: paused");
  });

  it("o letreiro só promete o que a tabela cobre", () => {
    const { container } = render(<MemoryRouter><Pricing /></MemoryRouter>);
    const text = OFFER_ITEMS.join(" | ");
    const discounts = [...text.matchAll(/(\d+)%/g)].map((m) => Number(m[1]));
    expect(discounts).toEqual([34]);
    expect(text).toContain("EDU por R$ 13,16/mês no plano anual");
    expect(text).toContain("Economize R$ 141,90 no PRO anual");
    // A cópia que emenda o letreiro não é lida duas vezes.
    expect(container.querySelectorAll(".tape-front ul:not([aria-hidden])")).toHaveLength(1);
  });
});
