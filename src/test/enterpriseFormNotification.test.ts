import { describe, expect, it } from "vitest";
import { enterpriseFormAlert } from "../../supabase/functions/support-chat/formNotification.ts";
import { renderEmail } from "../../supabase/functions/_shared/emailTemplates.ts";

const answers = {
  segment: "Escolar", users: "5 a 10 colaboradores", volume: "41 a 100",
  needs: "Aulas", deadline: "Em até 30 dias",
};
const completed = {
  ...answers, organization: "Colégio Teste Enterprise", contact_name: "Contato de teste",
  contact_channel: "(11) 99999-0000, enterprise-test@example.com",
};

describe("e-mail do formulário Enterprise", () => {
  it("aguarda todas as respostas e o contato antes de notificar", () => {
    expect(enterpriseFormAlert(answers, "c1", "SUP-1")).toBeNull();
    expect(enterpriseFormAlert({ contact_channel: completed.contact_channel }, "c1", "SUP-1")).toBeNull();
    expect(enterpriseFormAlert(completed, "c1", "SUP-1")).not.toBeNull();
  });

  it("inclui cada resposta, contato, instituição e identificação do pedido", () => {
    const alert = enterpriseFormAlert(completed, "c1", "SUP-1", "account@example.com")!;
    expect(alert.details).toEqual({
      Atendimento: "SUP-1", "E-mail da conta": "account@example.com",
      Instituição: completed.organization, Ramo: answers.segment, Nome: completed.contact_name,
      "Telefone e e-mail": completed.contact_channel, "Pessoas que vão usar": answers.users,
      "Volume esperado": answers.volume, Prazo: answers.deadline, Necessidade: answers.needs,
    });
    const email = renderEmail({ type: "ops_alert", ...alert, severity: "info" });
    for (const value of Object.values(completed)) expect(email.text).toContain(value);
    expect(email.text).toContain("SUP-1");
    expect(email.text).toContain("https://slideai.com.br/admin/suporte");
  });

  it("mantém a mesma chave no reenvio e separa pedidos diferentes", () => {
    const first = enterpriseFormAlert(completed, "c1", "SUP-1")!;
    expect(enterpriseFormAlert({ ...completed }, "c1", "SUP-1")!.dedupeKey).toBe(first.dedupeKey);
    expect(enterpriseFormAlert(completed, "c2", "SUP-2")!.dedupeKey).not.toBe(first.dedupeKey);
  });

  it("escapa conteúdo das respostas no HTML", () => {
    const alert = enterpriseFormAlert({ ...completed, organization: "<script>alert(1)</script>" }, "c1", "SUP-1")!;
    const email = renderEmail({ type: "ops_alert", ...alert, severity: "info" });
    expect(email.html).not.toContain("<script>");
    expect(email.html).toContain("&lt;script&gt;");
  });
});