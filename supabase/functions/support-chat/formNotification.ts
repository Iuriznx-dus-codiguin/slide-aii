import { pendingQuestions } from "./intake.ts";
import { type EnterpriseLead, LEAD_LABELS } from "./lead.ts";

interface FormAlert {
  kind: "enterprise_lead";
  severity: "info";
  title: string;
  details: Record<string, unknown>;
  dedupeKey: string;
}

/** One notification per completed request, after the contact step is saved. */
export const enterpriseFormAlert = (
  lead: EnterpriseLead,
  conversationId: string,
  ticketId: string | null,
  accountEmail?: string,
): FormAlert | null => {
  if (pendingQuestions(lead).length || !lead.contact_channel) return null;
  const answers = Object.entries(LEAD_LABELS)
    .filter(([key]) => lead[key as keyof EnterpriseLead])
    .map(([key, label]) => [label, lead[key as keyof EnterpriseLead]]);
  return {
    kind: "enterprise_lead",
    severity: "info",
    title: `Nova solicitação Enterprise: ${lead.organization ?? lead.contact_name ?? "novo contato"}`,
    details: { Atendimento: ticketId, "E-mail da conta": accountEmail, ...Object.fromEntries(answers) },
    dedupeKey: `enterprise_form_completed:${conversationId}`,
  };
};