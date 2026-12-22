import { readFileSync } from "node:fs";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Pricing } from "@/components/landing/Pricing";
import { render as renderPage } from "@/entry-server";
import { PLAN_MONTHLY_CREDITS, SINGLE_PURCHASE_CREDITS } from "@/lib/cakto";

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
    const expected = Math.floor((PLAN_MONTHLY_CREDITS.trimestral * 3) / SINGLE_PURCHASE_CREDITS);
    expect(expected).toBe(10);
    expect(screen.getByText(`≈ ${expected} apresentações por mês`)).toBeInTheDocument();
    expect(screen.queryByText(/Suporte prioritário/)).toBeNull();
    // Assinaturas sem bônus de ativação; o "100 Bônus" que resta é o do avulso, intacto.
    expect(screen.getByText(/1\.700 créditos por mês/)).toBeInTheDocument();
    expect(screen.getAllByText(/Bônus/).map((el) => el.textContent?.trim())).toEqual(["400 créditos + 100 Bônus"]);
  });

  it("o cartão do MAX diz só quanto rende em relação ao PRO, com o uso justo a um clique", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    const max = screen.getByRole("heading", { name: "Plano MAX" }).closest("article")!;
    expect(max).toHaveTextContent("Até 5x mais uso que o plano PRO");
    expect(max.textContent).not.toMatch(/crédito|8\.500|ilimitad/i);
    expect(within(max).getByRole("link", { name: /uso justo/ })).toHaveAttribute("href", "/termos#uso-justo");
  });

  it("cards mostram o preço anterior riscado e os descontos derivados da tabela", () => {
    render(<MemoryRouter><Pricing /></MemoryRouter>);
    // Trimestral (predefinido): PRO de 127,90 por 88,90; MAX de 377,90 por 375,00.
    expect(screen.getByLabelText("Preço anterior: R$ 127,90")).toBeInTheDocument();
    expect(screen.getByText("88,90")).toBeInTheDocument();
    expect(screen.getByLabelText("Preço anterior: R$ 377,90")).toBeInTheDocument();
    expect(screen.getByText("375,00")).toBeInTheDocument();
    expect(screen.getByText("-30%")).toBeInTheDocument();
    // O desconto do período aparece no seletor e em destaque nos dois cartões.
    expect(screen.getAllByText("-15%")).toHaveLength(3);
    expect(screen.getAllByText("-34%")).toHaveLength(1);
    // 3 × 34,90 − 88,90 e 3 × 147,00 − 375,00.
    expect(screen.getByText(/Economize R\$\s15,80/)).toBeInTheDocument();
    expect(screen.getByText(/Economize R\$\s66,00/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Anual/ }));
    expect(screen.getAllByText("-34%")).toHaveLength(3);
    // 12 × 34,90 − 276,90 e 12 × 147,00 − 1.164,00.
    expect(screen.getByText(/Economize R\$\s141,90/)).toBeInTheDocument();
    expect(screen.getByText(/Economize R\$\s600,00/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Mensal/ }));
    expect(screen.queryByText(/Economize/)).toBeNull();
    expect(screen.getByLabelText("Preço anterior: R$ 49,90")).toBeInTheDocument();
    expect(screen.getByText("34,90")).toBeInTheDocument();
    expect(screen.getByText("147,00")).toBeInTheDocument();
    // Avulso intacto.
    expect(screen.getByText("14,90")).toBeInTheDocument();
    expect(screen.getByText("≈ 3 apresentações")).toBeInTheDocument();
  });
});
