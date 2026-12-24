import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CHECKOUT_URLS, checkoutUrlFor } from "@/lib/cakto";

const entitlement = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock("@/hooks/useEntitlement", () => ({ useEntitlement: () => entitlement.current }));

import { PaymentGate } from "@/components/PaymentGate";

const free = {
  plan: "free", allowed: false, loading: false, credits_available: 0, subscription_current: false,
  subscription_renews_at: null, scheduled_plan: null, refresh: vi.fn(async () => {}),
};
const open = vi.fn(() => ({ focus() {} }) as unknown as Window);

const mount = () => {
  const props = { open: true, onClose: vi.fn(), onUnlocked: vi.fn() };
  const ui = () => <MemoryRouter><PaymentGate {...props} /></MemoryRouter>;
  const view = render(ui());
  return { ...props, update: (next: Record<string, unknown>) => { entitlement.current = { ...entitlement.current, ...next }; act(() => view.rerender(ui())); } };
};
const plan = (name: string) => within(screen.getByRole("region", { name: `Plano ${name}` }));

beforeEach(() => {
  entitlement.current = { ...free };
  open.mockClear();
  vi.stubGlobal("open", open);
});

describe("modal de planos", () => {
  it("mostra EDU, PRO e Enterprise, com os créditos avulsos à parte", () => {
    mount();
    expect(plan("EDU").getByText("1.000 créditos por mês")).toBeInTheDocument();
    expect(plan("PRO").getByText("2.000 créditos por mês")).toBeInTheDocument();
    expect(plan("Enterprise").getByText("Sob consulta")).toBeInTheDocument();
    expect(plan("Enterprise").getByRole("link", { name: "Fale conosco" })).toHaveAttribute("href", "/suporte/corporativo");
    expect(document.body.textContent).not.toMatch(/\bMAX\b|ilimitad|1\.700|8\.500/i);
  });

  it("cada botão abre o checkout do seu plano; sem link, fica desativado", () => {
    mount();
    fireEvent.click(plan("PRO").getByRole("button"));
    expect(String((open.mock.calls[0] as unknown[])[0])).toContain(CHECKOUT_URLS.trimestral);
    const edu = plan("EDU").getByRole("button");
    if (checkoutUrlFor("edu_trimestral")) expect(edu).toBeEnabled();
    else {
      expect(edu).toBeDisabled();
      expect(edu).toHaveTextContent("Assinaturas em breve");
    }
  });

  it("libera a geração quando o pagamento é confirmado, uma vez só", () => {
    const g = mount();
    fireEvent.click(plan("PRO").getByRole("button"));
    g.update({ loading: true });
    expect(g.onUnlocked).not.toHaveBeenCalled();
    g.update({ loading: false, allowed: true, credits_available: 2000, plan: "trimestral", subscription_renews_at: "2027-03-24T00:00:00Z" });
    g.update({ credits_available: 2000 });
    expect(g.onUnlocked).toHaveBeenCalledTimes(1);
  });

  it("troca para plano menor: fecha sem liberar créditos nem iniciar a geração", () => {
    entitlement.current = { ...free, plan: "mensal", subscription_current: true, subscription_renews_at: "2027-01-10T12:00:00Z", credits_available: 0 };
    const g = mount();
    expect(screen.getByText(/Você está no PRO/)).toHaveTextContent("10/01/2027");
    fireEvent.click(screen.getByRole("button", { name: /Comprar 500 créditos/ }));
    g.update({ scheduled_plan: { plan: "edu_mensal", starts_at: "2027-01-10T12:00:00Z", renews_at: "2027-02-10T12:00:00Z" } });
    expect(g.onClose).toHaveBeenCalled();
    expect(g.onUnlocked).not.toHaveBeenCalled();
  });
});
