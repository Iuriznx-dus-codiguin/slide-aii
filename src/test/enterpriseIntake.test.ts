import { describe, expect, it } from "vitest";
import {
  INTAKE_QUESTIONS, contactErrors, contactLead, formatPhone, intakeAnswers, intakeSummary, pendingQuestions,
} from "../../supabase/functions/support-chat/intake.ts";

describe("formulário corporativo", () => {
  it("pergunta só o que ainda não se sabe, na ordem", () => {
    expect(pendingQuestions({}).map((q) => q.key)).toEqual(["segment", "users", "volume", "needs", "deadline"]);
    expect(pendingQuestions({ users: "40", organization: "Escola A" }).map((q) => q.key)).toEqual(["segment", "volume", "needs", "deadline"]);
  });

  it("as respostas não carregam outros campos nem valores vazios", () => {
    expect(intakeAnswers({ segment: " Escolar ", users: null, contact_channel: "x@y.com", price: "R$ 1" })).toEqual({ segment: "Escolar" });
    expect(intakeAnswers("texto")).toEqual({});
  });

  it("o resumo repete pergunta e resposta", () => {
    expect(intakeSummary({ segment: "Cursinho", organization: "Escola A" })).toBe(`- ${INTAKE_QUESTIONS[0].question} **Cursinho**`);
  });

  it("telefone brasileiro ganha o formato com DDD; o de fora fica como veio", () => {
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
    expect(formatPhone("+55 11 98765-4321")).toBe("(11) 98765-4321");
    expect(formatPhone("1133334444")).toBe("(11) 3333-4444");
    expect(formatPhone("+351 912 345 678")).toBe("+351 912 345 678");
  });

  it("contato precisa de telefone com DDD e de e-mail válido", () => {
    expect(contactErrors({ phone: "(11) 98765-4321", email: "ana@escola.com.br" })).toEqual({});
    expect(Object.keys(contactErrors({}))).toEqual(["phone", "email"]);
    expect(contactErrors({ phone: "98765-4321", email: "ana@escola.com.br" })).toHaveProperty("phone");
    expect(contactErrors({ phone: "ligue 11987654321", email: "ana@escola" })).toEqual({ phone: expect.any(String), email: expect.any(String) });
    // O painel da equipe separa o e-mail do telefone para preencher o contrato.
    expect(contactLead({ phone: "11987654321", email: " ana@escola.com.br " }).contact_channel).toBe("(11) 98765-4321, ana@escola.com.br");
  });
});
