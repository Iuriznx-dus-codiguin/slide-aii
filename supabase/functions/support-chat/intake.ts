// Formulário do atendimento corporativo: as perguntas que aparecem no chat, os
// dados de contato e as respostas fixas. Módulo puro, usado pela tela e pela
// função. Testado em src/test/enterpriseIntake.test.ts.
import { type EnterpriseLead, sanitizeLead } from "./lead.ts";

export interface IntakeQuestion {
  /** Campo do pedido que a resposta preenche. */
  key: "segment" | "users" | "volume" | "needs" | "deadline";
  question: string;
  options: readonly string[];
  /** Com texto: aceita uma resposta escrita, e este é o rótulo do campo. */
  other?: string;
}

export const INTAKE_QUESTIONS: readonly IntakeQuestion[] = [
  {
    key: "segment",
    question: "Qual é o ramo da sua instituição?",
    options: ["Escolar", "Acadêmica", "Cursinho", "Empresa"],
    other: "Qual é o ramo?",
  },
  {
    key: "users",
    question: "Qual é o tamanho da sua instituição?",
    options: ["Somente eu", "1 a 4 colaboradores", "5 a 10 colaboradores", "11 a 25 colaboradores", "Mais de 25 colaboradores"],
  },
  {
    key: "volume",
    question: "Cerca de quantas apresentações vocês pretendem criar por mês?",
    options: ["Até 40", "41 a 100", "101 a 300", "Mais de 300", "Ainda não sei"],
  },
  {
    key: "needs",
    question: "Para que vocês mais vão usar?",
    options: ["Aulas", "Trabalhos de alunos", "Treinamentos", "Reuniões e relatórios"],
    other: "Para que vocês vão usar?",
  },
  {
    key: "deadline",
    question: "Quando pretendem começar?",
    options: ["O quanto antes", "Em até 30 dias", "Em até 3 meses", "Só estou pesquisando"],
  },
];

/** O que ainda falta perguntar: o que já foi dito na conversa não se repete. */
export const pendingQuestions = (lead: EnterpriseLead): IntakeQuestion[] =>
  INTAKE_QUESTIONS.filter((q) => !lead[q.key]);

/** Só as respostas do formulário: contato e instituição têm envio próprio. */
export const intakeAnswers = (raw: unknown): EnterpriseLead => {
  const lead = sanitizeLead(raw);
  return Object.fromEntries(INTAKE_QUESTIONS.filter((q) => lead[q.key]).map((q) => [q.key, lead[q.key]]));
};

/** As respostas como mensagem do cliente: ficam no histórico, para ele, a equipe e a IA. */
export const intakeSummary = (lead: EnterpriseLead): string =>
  INTAKE_QUESTIONS.filter((q) => lead[q.key]).map((q) => `- ${q.question} **${lead[q.key]}**`).join("\n");

export const INTAKE_DONE_REPLY =
  "Obrigado pelas respostas! Um dos nossos colaboradores vai analisar as informações e entrará em contato em breve.\n\nPara isso, deixe abaixo o seu telefone e o seu e-mail.";

/** Contato que já veio na conversa: não pede de novo. */
export const INTAKE_DONE_WITH_CONTACT_REPLY =
  "Obrigado pelas respostas! Um dos nossos colaboradores vai analisar as informações e entrará em contato em breve, pelo contato que você já informou.\n\nSe tiver alguma dúvida enquanto isso, é só escrever aqui.";

export const CONTACT_DONE_REPLY = `Contato recebido. Os próximos passos:

1. Nossa equipe analisa as suas respostas.
2. Um colaborador fala com você por telefone ou e-mail, em até 1 dia útil.
3. Vocês combinam o volume de créditos, a vigência e a forma de pagamento.
4. Com o contrato fechado, os créditos entram na sua conta do SlideAI.

Enquanto isso, continuo por aqui: se tiver alguma dúvida sobre a plataforma ou o Enterprise, é só escrever.`;

export interface ContactInput { phone?: string; email?: string; contact_name?: string; organization?: string }
export type ContactErrors = Partial<Record<"phone" | "email", string>>;

/** "11987654321" ou "+55 11 98765-4321" → "(11) 98765-4321". Fora do Brasil fica como veio. */
export const formatPhone = (raw: string): string => {
  const text = raw.trim();
  const digits = text.replace(/\D/g, "");
  const local = /^55\d{10,11}$/.test(digits) ? digits.slice(2) : digits;
  if ((text.startsWith("+") && local === digits) || !/^\d{10,11}$/.test(local)) return text;
  return `(${local.slice(0, 2)}) ${local.slice(2, -4)}-${local.slice(-4)}`;
};

/** A mesma conferência na tela e no servidor. Telefone e e-mail são pedidos juntos. */
export const contactErrors = ({ phone = "", email = "" }: ContactInput): ContactErrors => {
  const errors: ContactErrors = {};
  const digits = phone.replace(/\D/g, "");
  if (!/^[\d\s()+.-]+$/.test(phone.trim()) || digits.length < 10 || digits.length > 15) errors.phone = "Informe o telefone com DDD.";
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(email.trim()) || email.trim().length > 200) errors.email = "Confira o e-mail.";
  return errors;
};

/** Os campos do pedido que o contato preenche. */
export const contactLead = (input: ContactInput): EnterpriseLead => sanitizeLead({
  contact_name: input.contact_name,
  organization: input.organization,
  contact_channel: `${formatPhone(input.phone ?? "")}, ${(input.email ?? "").trim()}`,
});
