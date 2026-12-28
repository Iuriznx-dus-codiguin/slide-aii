import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({ threads: [] as unknown[], messages: [] as unknown[] }));
vi.mock("@/integrations/supabase/client", () => {
  const from = (table: string) => {
    const query = { select: () => query, eq: () => query, order: async () => ({ data: table === "support_conversations" ? db.threads : db.messages, error: null }) };
    return query;
  };
  return { supabase: { from, functions: { invoke } } };
});
vi.mock("@/hooks/useAuth", () => ({ useAuth: () => ({ user: { id: "u1", email: "ana@escola.com.br" } }) }));

import Support from "@/pages/Support";

const mount = (path = "/suporte/corporativo") => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/suporte/:conversationId" element={<Support />} /></Routes>
  </MemoryRouter>,
);
const composer = () => screen.getByLabelText("Mensagem para o suporte") as HTMLTextAreaElement;
const pick = async (name: string) => fireEvent.click(await screen.findByRole("button", { name }));
const ANSWERS = { segment: "Escolar", users: "11 a 25 colaboradores", volume: "41 a 100", needs: "Aulas", deadline: "O quanto antes" };
const thread = (enterprise_lead: unknown, state = "escalated") => ({
  id: "c1", ticket_id: "SUP-1", subject: "Enterprise", state, updated_at: "2026-12-25T10:00:00Z", channel: "enterprise", enterprise_lead,
});
const sentBody = (n = 0) => invoke.mock.calls[n][1].body;

beforeEach(() => {
  invoke.mockReset();
  db.threads = [];
  db.messages = [];
  Element.prototype.scrollTo ??= () => {};
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});

describe("atendimento corporativo (destino do Fale conosco)", () => {
  it("as cinco respostas são enviadas sozinhas e abrem o campo de contato", async () => {
    invoke.mockImplementation(async () => {
      db.threads = [thread(ANSWERS)];
      db.messages = [{ id: "m1", role: "assistant", content: "Obrigado pelas respostas!", created_at: "" }];
      return { data: { reply: "ok", user_message: "resumo", conversation_id: "c1" }, error: null };
    });
    mount();
    for (const value of Object.values(ANSWERS)) {
      expect(invoke).not.toHaveBeenCalled();
      await pick(value);
    }
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({ action: "enterprise_intake", answers: ANSWERS, conversation_id: null, channel: "enterprise" });
    expect(await screen.findByRole("form", { name: "Seu contato" })).toBeInTheDocument();
    expect(screen.queryByText("Obrigado pelas respostas!")).toBeNull();
    expect(screen.queryByText(/Pergunta \d de 5/)).toBeNull();
    expect(screen.queryByLabelText("Mensagem para o suporte")).toBeNull(); // o contato termina o onboarding
  });

  it("Outro aceita texto, e dá para corrigir a resposta anterior", async () => {
    mount();
    await pick("Outro");
    fireEvent.change(screen.getByLabelText("Qual é o ramo?"), { target: { value: "ONG" } });
    await pick("Responder");
    expect(screen.queryByText("ONG")).toBeNull();
    expect(screen.getByText("Pergunta 2 de 5")).toBeInTheDocument();
    await pick("Corrigir a resposta anterior");
    expect(screen.getByText("Pergunta 1 de 5")).toBeInTheDocument();
    await pick("Cursinho");
    expect(screen.queryByText("ONG")).toBeNull();
    expect(screen.getByText("Pergunta 2 de 5")).toBeInTheDocument();
  });

  it("só abre o chat após as respostas e o contato", async () => {
    mount();
    expect(await screen.findByRole("region", { name: "Prepare sua proposta" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Mensagem para o suporte")).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });

  it("se o envio das respostas falha, nada se perde e dá para reenviar", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("rede") });
    mount();
    for (const value of Object.values(ANSWERS)) await pick(value);
    await pick("Enviar respostas");
    await waitFor(() => expect(invoke).toHaveBeenCalledTimes(2));
    expect(sentBody(1).answers).toEqual(ANSWERS);
  });

  it("o contato é conferido antes de enviar e some depois de recebido", async () => {
    db.threads = [thread(ANSWERS)];
    mount("/suporte/c1");
    const form = await screen.findByRole("form", { name: "Seu contato" });
    expect(screen.getByLabelText("E-mail")).toHaveValue("ana@escola.com.br");
    fireEvent.submit(form);
    expect(screen.getByText("Informe o telefone com DDD.")).toBeInTheDocument();
    expect(invoke).not.toHaveBeenCalled();
    invoke.mockImplementation(async () => {
      db.threads = [thread({ ...ANSWERS, contact_channel: "(11) 98765-4321, ana@escola.com.br" })];
      return { data: { reply: "Contato recebido.", user_message: "contato", conversation_id: "c1" }, error: null };
    });
    fireEvent.change(screen.getByLabelText("Telefone com DDD"), { target: { value: "11987654321" } });
    fireEvent.submit(form);
    expect(await screen.findByText("Contato recebido.")).toBeInTheDocument();
    expect(sentBody()).toMatchObject({ action: "enterprise_contact", conversation_id: "c1", contact: { phone: "11987654321", email: "ana@escola.com.br" } });
    expect(screen.queryByRole("form", { name: "Seu contato" })).toBeNull();
    expect(composer()).toBeEnabled();
    expect(screen.getByRole("region", { name: "Resumo do pedido" })).toHaveTextContent("Escolar");
    expect(screen.getByRole("region", { name: "Resumo do pedido" })).toHaveTextContent("Se você ainda estiver online");
  });

  it("depois que a equipe responde, o formulário não volta", async () => {
    db.threads = [thread({}, "awaiting_user")];
    db.messages = [{ id: "m1", role: "assistant", content: "Olá, aqui é da equipe.", created_at: "" }];
    mount("/suporte/c1");
    expect(await screen.findByText("Olá, aqui é da equipe.")).toBeInTheDocument();
    expect(screen.queryByText(/Pergunta \d de 5/)).toBeNull();
    expect(screen.queryByRole("form", { name: "Seu contato" })).toBeNull();
  });

  it("se o envio da mensagem falha, o texto volta para a caixa", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("rede") });
    mount("/suporte/nova");
    fireEvent.change(composer(), { target: { value: "Somos o Colégio Horizonte" } });
    fireEvent.submit(composer().form!);
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    await waitFor(() => expect(composer().value).toBe("Somos o Colégio Horizonte"));
  });
});
