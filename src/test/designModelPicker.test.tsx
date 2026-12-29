// Escolha do modelo de design na geração: o que a pessoa vê e o que vai no pedido.
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";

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

import DesignPreview from "@/components/generate/DesignPreview";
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
    expect(screen.getByRole("radio", { name: "Original" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Estúdio" }));
    expect(screen.getByRole("radio", { name: "Estúdio" })).toBeChecked();
    expect(await generate("Horta do bairro")).toMatchObject({ designModel: "studio", type: "Escolar", fontStyle: "school-round" });
  });

  it("sem mexer na opção, o pedido segue com o Original", async () => {
    page();
    expect(await generate("Horta do bairro")).toMatchObject({ designModel: "original" });
  });

  it("some quando o desenvolvedor escolhe o motor v2, que não usa os modelos", () => {
    session.developer = true;
    page();
    expect(screen.queryByRole("radio", { name: "Estúdio" })).toBeNull();
  });

  it("descreve o Estúdio de cada tipo com um texto próprio", () => {
    const about = PRESENTATION_TYPES.map((type) => {
      const view = render(<DesignModelPicker value="original" onChange={() => {}} type={type} title="" themeId="auto" />);
      const text = document.getElementById(screen.getByRole("radio", { name: "Estúdio" }).getAttribute("aria-describedby")!)!.textContent;
      view.unmount();
      return text;
    });
    expect(new Set(about).size).toBe(7);
  });

  it.each(["original", "studio"] as const)("prévia do %s aceita qualquer título e usa o digitado na capa", (model) => {
    for (const type of PRESENTATION_TYPES) for (const title of ["", "A", "🌱", "Horta", "x".repeat(150), "Como uma horta comunitária muda a rotina de um bairro inteiro em três meses"]) {
      const view = render(<DesignPreview model={model} type={type} title={title} themeId="auto" />);
      expect(view.container.querySelectorAll(".deck"), `${type}: ${title}`).toHaveLength(3);
      expect(view.container.textContent!.toLowerCase().replace(/\s+/g, "")).toContain(title.toLowerCase().replace(/\s+/g, ""));
      view.unmount();
    }
  });
});
