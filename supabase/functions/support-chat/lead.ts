// Dados de um pedido Enterprise: campos, rótulos e limpeza. Módulo puro, usado
// pela função, pela tela de suporte e pelo painel da equipe.

/** O que a equipe precisa para montar a proposta. Tudo opcional: vem da conversa. */
export interface EnterpriseLead {
  organization?: string;
  segment?: string;
  contact_name?: string;
  contact_role?: string;
  contact_channel?: string;
  users?: string;
  volume?: string;
  deadline?: string;
  needs?: string;
}

/** Rótulos do resumo enviado à equipe, na ordem de leitura. */
export const LEAD_LABELS: Record<keyof EnterpriseLead, string> = {
  organization: "Instituição",
  segment: "Ramo",
  contact_name: "Nome",
  contact_role: "Cargo",
  contact_channel: "Telefone e e-mail",
  users: "Pessoas que vão usar",
  volume: "Volume esperado",
  deadline: "Prazo",
  needs: "Necessidade",
};
export const LEAD_KEYS = Object.keys(LEAD_LABELS) as (keyof EnterpriseLead)[];
const MAX_FIELD = 300;

/** Só campos conhecidos, em texto curto: a resposta do modelo nunca vai crua para o banco. */
export const sanitizeLead = (raw: unknown): EnterpriseLead => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const src = raw as Record<string, unknown>;
  const lead: EnterpriseLead = {};
  for (const key of LEAD_KEYS) {
    const v = src[key];
    if (typeof v !== "string" && typeof v !== "number") continue;
    const text = String(v).replace(/\s+/g, " ").trim().slice(0, MAX_FIELD);
    if (text && !/^(null|undefined|n\/a|não informado)$/i.test(text)) lead[key] = text;
  }
  return lead;
};

/** O que já se sabia continua valendo; a mensagem nova completa ou corrige. */
export const mergeLead = (before: unknown, next: EnterpriseLead): EnterpriseLead => ({ ...sanitizeLead(before), ...next });
