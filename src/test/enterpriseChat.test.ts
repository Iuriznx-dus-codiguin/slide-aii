import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  PRICE_BY_TEAM_REPLY, enterpriseSystemPrompt, inventsPrice, leadIsReady, parseEnterpriseReply,
} from "../../supabase/functions/support-chat/enterprise.ts";
import { mergeLead, sanitizeLead } from "../../supabase/functions/support-chat/lead.ts";

describe("atendimento corporativo", () => {
  it("separa a resposta do cliente das marcações internas", () => {
    const r = parseEnterpriseReply('Perfeito! Para quando precisam?\n<LEAD>{"organization":"Colégio Horizonte","users":40}</LEAD>\n<HANDOFF>');
    expect(r).toEqual({ reply: "Perfeito! Para quando precisam?", lead: { organization: "Colégio Horizonte", users: "40" }, handoff: true });
  });

  it("marcação quebrada nunca aparece para o cliente nem derruba a conversa", () => {
    expect(parseEnterpriseReply("Certo! <LEAD>{organization: Colégio</LEAD>")).toEqual({ reply: "Certo!", lead: {}, handoff: false });
    expect(parseEnterpriseReply('Certo! <LEAD>{"organization":"Col').reply).toBe("Certo!");
    expect(parseEnterpriseReply("Ok <RESOLVED>").reply).toBe("Ok");
  });

  it("guarda só campos conhecidos, curtos e em texto", () => {
    expect(sanitizeLead({ organization: " Escola  A ", price: "R$ 10", needs: { x: 1 }, users: null, deadline: "não informado", volume: "x".repeat(900) }))
      .toEqual({ organization: "Escola A", volume: "x".repeat(300) });
    expect(sanitizeLead("texto")).toEqual({});
    expect(mergeLead({ organization: "Escola A", users: "10" }, { users: "25" })).toEqual({ organization: "Escola A", users: "25" });
  });

  it("entrega à equipe quando há instituição e tamanho", () => {
    expect(leadIsReady({ organization: "Escola A" })).toBe(false);
    expect(leadIsReady({ organization: "Escola A", users: "20" })).toBe(true);
    expect(leadIsReady({ organization: "Escola A", volume: "100 por mês" })).toBe(true);
  });

  it("preço que não é de plano público é barrado", () => {
    expect(inventsPrice("O PRO custa R$ 34,90/mês e o EDU, R$ 19,90.")).toBe(false);
    expect(inventsPrice("Para 40 professores fica R$ 499,00 por mês.")).toBe(true);
    expect(inventsPrice("Sai por R$ 1.200 ao mês.")).toBe(true);
    expect(inventsPrice("O preço é definido na proposta.")).toBe(false);
    expect(inventsPrice(PRICE_BY_TEAM_REPLY)).toBe(false);
    expect(inventsPrice(enterpriseSystemPrompt({}))).toBe(false);
  });

  it("o canal vem do banco nas mensagens seguintes e o pedido avisa a equipe", () => {
    const fn = readFileSync("supabase/functions/support-chat/index.ts", "utf8");
    expect(fn).toContain('enterprise = existingConversation.channel === "enterprise"');
    expect(fn).toContain('kind: "enterprise_lead"');
  });
});
