import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => {
  const query = { select: () => query, eq: () => query, order: async () => ({ data: [], error: null }) };
  return { supabase: { from: () => query, functions: { invoke } } };
});

import Support from "@/pages/Support";

const mount = () => render(
  <MemoryRouter initialEntries={["/suporte/corporativo"]}>
    <Routes><Route path="/suporte/:conversationId" element={<Support />} /></Routes>
  </MemoryRouter>,
);
const composer = () => screen.getByLabelText("Mensagem para o suporte") as HTMLTextAreaElement;

beforeEach(() => {
  invoke.mockReset();
  Element.prototype.scrollTo ??= () => {};
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});

describe("atendimento corporativo (destino do Fale conosco)", () => {
  it("o atalho preenche a caixa e já seleciona o nome da instituição", async () => {
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Sou de uma escola" }));
    const box = composer();
    expect(box.value).toContain("Represento a escola [nome]");
    expect(box.value.slice(box.selectionStart, box.selectionEnd)).toBe("[nome]");
    expect(invoke).not.toHaveBeenCalled();
  });

  it("a mensagem vai para o canal corporativo", async () => {
    invoke.mockResolvedValue({ data: { reply: "Quantas pessoas vão usar?", conversation_id: "c1" }, error: null });
    mount();
    fireEvent.change(composer(), { target: { value: "Somos o Colégio Horizonte" } });
    fireEvent.submit(composer().form!);
    await waitFor(() => expect(invoke).toHaveBeenCalledWith("support-chat", expect.objectContaining({
      body: { message: "Somos o Colégio Horizonte", conversation_id: null, channel: "enterprise" },
    })));
  });

  it("se o envio falha, o texto volta para a caixa", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("rede") });
    mount();
    fireEvent.change(composer(), { target: { value: "Somos o Colégio Horizonte" } });
    fireEvent.submit(composer().form!);
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    await waitFor(() => expect(composer().value).toBe("Somos o Colégio Horizonte"));
  });
});
