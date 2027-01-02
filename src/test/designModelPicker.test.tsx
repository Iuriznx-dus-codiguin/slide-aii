// Escolha do modelo de design na geração: o que a pessoa vê e o que vai no pedido.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn(async (_name: string, _opts: { body: Record<string, unknown> }) => ({ data: { slug: "deck", engine_version: 1 }, error: null })));
const session = vi.hoisted(() => ({ developer: false }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { functions: { invoke }, from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }) }) },
}));
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u" }, loading: false }) }));
vi.mock("@/hooks/useDeveloperRole", () => ({ useDeveloperRole: () => ({ isDeveloper: session.developer, isAdmin: false, loading: false }) }));
vi.mock("@/hooks/useDevSettings", () => ({ useDevSettings: () => ({ engine: 2, maxBudgetUsd: 1, showCostOverlay: false }) }));
vi.mock("@/hooks/useEntitlement", async (original) => ({
  ...(await original<object>()),
  useEntitlement: () => {
    const state = { allowed: true, reason: "subscription", plan: "trimestral", credits_available: 2000, credits_monthly: 2000, credits_bonus: 0, loading: false, access_until: null, scheduled_plan: null };
    return { ...state, refresh: async () => state };
  },
}));
vi.mock("@/components/PaymentGate", () => ({ PaymentGate: () => null }));

import { DesignModelPicker } from "@/components/generate/DesignModelPicker";
import Generate from "@/pages/Generate";

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
const page = () => render(<MemoryRouter><Generate /></MemoryRouter>);
const generate = async (title: string) => {
  fireEvent.change(screen.getByLabelText(/Título \/ Tema/), { target: { value: title } });
  fireEvent.click(screen.getByRole("button", { name: /Gerar apresentação/ }));
  await waitFor(() => expect(invoke).toHaveBeenCalled());
  return invoke.mock.calls[0][1].body;
};

beforeEach(() => { invoke.mockClear(); session.developer = false; });

describe("modelo de design no formulário", () => {
  it("começa no Original e manda o modelo escolhido no pedido", async () => {
    page();
    expect(screen.getByRole("radio", { name: "Original (padrão)" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Estúdio (novo)" }));
    expect(screen.getByRole("radio", { name: "Estúdio (novo)" })).toBeChecked();
    expect(await generate("Horta do bairro")).toMatchObject({ designModel: "studio", type: "Escolar", fontStyle: "school-round" });
  });

  it("sem mexer na opção, o pedido segue com o Original", async () => {
    page();
    expect(await generate("Horta do bairro")).toMatchObject({ designModel: "original" });
  });

  it("some quando o desenvolvedor escolhe o motor v2, que não usa os modelos", () => {
    session.developer = true;
    page();
    expect(screen.queryByRole("radio", { name: "Estúdio (novo)" })).toBeNull();
  });

  it("mostra só o nome e a etiqueta, sem conteúdo nos desenhos", () => {
    const { container } = render(<DesignModelPicker value="original" onChange={() => {}} />);
    expect([...container.querySelectorAll("label")].map((l) => l.textContent)).toEqual(["Original (padrão)", "Estúdio (novo)"]);
    expect(container.querySelectorAll("svg text")).toHaveLength(0);
  });
});
