// Assistente de suporte inteligente do SlideAI.
// Papéis: (1) guia de uso alimentado por help_articles; (2) diagnóstico via error_catalog.
// Canal "enterprise" (Fale conosco): atendimento corporativo próprio, em enterprise.ts.
// Fluxo de confirmação: <RESOLVED> marca awaiting_confirmation (não fecha).
// Escala para humano quando ai_can_resolve=false, severity=critical, pagamento/segurança, ou reopen_count>=2.

import { createClient, type SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { sendPlatformEmail } from "../_shared/email.ts";
import { hourBucket, raiseOpsAlert } from "../_shared/opsAlerts.ts";
import {
  ENTERPRISE_CONTACT_PATH, PLAN_MONTHLY_CREDITS, PLAN_PRICES, MIN_DECK_CREDITS, MIN_DECK_LABEL, SINGLE_PURCHASE_CREDITS,
  SPEECH_DECK_CREDITS, TYPICAL_DECK_CREDITS, cycleDiscountLabel, maxDecks,
} from "../_shared/plans.ts";
import { PRICE_BY_TEAM_REPLY, enterpriseSystemPrompt, inventsPrice, leadIsReady, parseEnterpriseReply } from "./enterprise.ts";
import {
  CONTACT_DONE_REPLY, INTAKE_DONE_REPLY, INTAKE_DONE_WITH_CONTACT_REPLY, contactErrors, contactLead, intakeAnswers, intakeSummary,
  pendingQuestions,
} from "./intake.ts";
import { type EnterpriseLead, LEAD_LABELS, mergeLead } from "./lead.ts";

const fmtInt = (n: number) => n.toLocaleString("pt-BR");
/** Planos para o contexto do assistente: mesmos números do app e da cobrança. */
const PLANS_CONTEXT = [
  `EDU, para estudantes e professores: ${PLAN_PRICES.edu_mensal}, ${PLAN_PRICES.edu_trimestral} ou ${PLAN_PRICES.edu_anual} (${fmtInt(PLAN_MONTHLY_CREDITS.edu_mensal)} créditos por mês, até ${maxDecks(PLAN_MONTHLY_CREDITS.edu_mensal)} apresentações)`,
  `PRO, para uso frequente: ${PLAN_PRICES.mensal}, ${PLAN_PRICES.trimestral} ou ${PLAN_PRICES.anual} (${fmtInt(PLAN_MONTHLY_CREDITS.mensal)} créditos por mês, até ${maxDecks(PLAN_MONTHLY_CREDITS.mensal)} apresentações)`,
  `Enterprise, para escolas, instituições e equipes: sob consulta, com volume e condições em contrato, pelo atendimento corporativo em slideai.com.br${ENTERPRISE_CONTACT_PATH}`,
  `créditos avulsos: ${PLAN_PRICES.single} (${fmtInt(SINGLE_PURCHASE_CREDITS)} créditos permanentes, até ${maxDecks(SINGLE_PURCHASE_CREDITS)} apresentações, sem assinatura)`,
].join("; ");
/** Regras de troca: as mesmas de apply_subscription_payment, no banco. */
const PLAN_CHANGE_CONTEXT =
  "Todos os planos têm os mesmos recursos; muda o volume. A cota renova todo mês e não acumula. Upgrade vale na confirmação do pagamento, com a cota completa do novo plano. Plano menor começa quando o período já pago terminar. Cada plano é uma assinatura separada: depois da troca, a renovação da anterior precisa ser cancelada. Cancelar mantém o acesso até o fim do período pago. Renovação não paga não libera nova cota";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-slideai-session",
  "Access-Control-Expose-Headers": "x-request-id",
};

const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
const SUPPORT_ALERT_WEBHOOK_URL = Deno.env.get("SUPPORT_ALERT_WEBHOOK_URL"); // opcional

const RATE_LIMIT_PER_HOUR = 30;
const AUTO_CLOSE_HOURS = 72;
const MAX_REOPENS_BEFORE_ESCALATION = 2;

type ChatMsg = { role: "user" | "assistant" | "system"; content: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const requestId = crypto.randomUUID();
  const respHeaders = { ...corsHeaders, "Content-Type": "application/json", "x-request-id": requestId };

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const sessionHeader = req.headers.get("x-slideai-session") ?? null;

    const userClient = createClient(SUPABASE_URL, ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return new Response(JSON.stringify({ error: "not_authenticated" }), { status: 401, headers: respHeaders });

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);

    // Rate limit
    const { data: allowed } = await admin.rpc("check_rate_limit", {
      _key: user.id, _fn: "support-chat", _max_per_hour: RATE_LIMIT_PER_HOUR,
    });
    if (allowed === false) {
      return new Response(JSON.stringify({ error: "rate_limited", code: "SUP-001", request_id: requestId }), { status: 429, headers: respHeaders });
    }

    // Sweep oportunístico: fecha conversas awaiting_confirmation antigas
    admin.from("support_conversations")
      .update({ state: "resolved", closed_at: new Date().toISOString(), auto_closed: true, resolved_by_ai: true })
      .eq("state", "awaiting_confirmation")
      .lt("awaiting_confirmation_at", new Date(Date.now() - AUTO_CLOSE_HOURS * 3600_000).toISOString())
      .then(() => {}, () => {}); // fire-and-forget

    const body = await req.json().catch(() => ({}));
    const message: string = String(body.message ?? "").trim();
    const action: string | null = body.action ?? null; // "confirm_yes" | "confirm_no" | "enterprise_intake" | "enterprise_contact" | null
    let conversationId: string | null = body.conversation_id ?? null;
    const errorCodeHint: string | null = body.error_code ?? null;
    const relatedOccurrenceId: string | null = body.occurrence_id ?? null;

    if (!action && (!message || message.length > 2000)) {
      return new Response(JSON.stringify({ error: "invalid_message", request_id: requestId }), { status: 400, headers: respHeaders });
    }




    // ─────────────── AÇÃO: confirmação do usuário (sim/não)
    if (action === "confirm_yes" || action === "confirm_no") {
      if (!conversationId) {
        return new Response(JSON.stringify({ error: "conversation_required", request_id: requestId }), { status: 400, headers: respHeaders });
      }
      const { data: conv } = await admin.from("support_conversations")
        .select("id, user_id, state, reopen_count, related_error_code")
        .eq("id", conversationId).single();
      if (!conv || conv.user_id !== user.id) {
        return new Response(JSON.stringify({ error: "not_found", request_id: requestId }), { status: 404, headers: respHeaders });
      }

      if (action === "confirm_yes") {
        await admin.from("support_messages").insert({
          conversation_id: conversationId, role: "system",
          content: "Usuário confirmou que o problema foi resolvido.",
        });
        await admin.from("support_conversations").update({
          state: "resolved", resolved_by_ai: true, resolved_by_human: false,
          closed_at: new Date().toISOString(), awaiting_confirmation_at: null,
        }).eq("id", conversationId);
        return new Response(JSON.stringify({
          conversation_id: conversationId, state: "resolved",
          reply: "Que ótimo! Fico feliz em ter ajudado. Se precisar de algo mais, é só chamar. ✨",
          request_id: requestId,
        }), { headers: respHeaders });
      }

      // confirm_no → reabre para diagnosing, incrementa contador, pode escalar
      const newReopen = (conv.reopen_count ?? 0) + 1;
      const shouldEscalate = newReopen >= MAX_REOPENS_BEFORE_ESCALATION;
      await admin.from("support_messages").insert({
        conversation_id: conversationId, role: "system",
        content: `Usuário reportou que o problema NÃO foi resolvido (reopen #${newReopen}).`,
      });
      const patch: Record<string, unknown> = {
        reopen_count: newReopen,
        awaiting_confirmation_at: null,
        state: shouldEscalate ? "escalated" : "diagnosing",
      };
      if (shouldEscalate) {
        patch.escalated_at = new Date().toISOString();
        patch.escalation_reason = "repeated_unresolved";
        patch.resolved_by_ai = false;
        await sendAlert("repeated_unresolved", conversationId, conv.related_error_code, user.id);
      }
      await admin.from("support_conversations").update(patch).eq("id", conversationId);

      const reply = shouldEscalate
        ? "Entendi. Como já tentamos algumas vezes, vou encaminhar para nossa equipe humana revisar. Você receberá retorno em breve."
        : "Ok, vamos tentar outra abordagem. Me conta com mais detalhes o que aconteceu quando você seguiu os passos anteriores?";

      await admin.from("support_messages").insert({
        conversation_id: conversationId, role: "assistant", content: reply,
      });
      return new Response(JSON.stringify({
        conversation_id: conversationId, state: patch.state, reply, request_id: requestId,
      }), { headers: respHeaders });
    }

    // ─────────────── AÇÃO: formulário corporativo (respostas ou contato)
    if (action === "enterprise_intake" || action === "enterprise_contact") {
      return await enterpriseForm({ admin, user, action, body, conversationId, requestId, respHeaders });
    }
    if (action) {
      return new Response(JSON.stringify({ error: "invalid_action", request_id: requestId }), { status: 400, headers: respHeaders });
    }

    // ─────────────── FLUXO NORMAL: mensagem de texto
    // Estado anterior: atendimento já escalado continua com a equipe (antes a
    // próxima mensagem do cliente o devolvia para "diagnosing").
    let previousState: string | null = null;
    // O canal é definido na abertura e não muda: vem do banco nas mensagens seguintes.
    let enterprise = body.channel === "enterprise";
    let lead: EnterpriseLead = {};
    if (!conversationId) {
      const { data: ticket } = await admin.rpc("generate_ticket_id");
      const { data: conv, error: convErr } = await admin
        .from("support_conversations")
        .insert({
          user_id: user.id,
          ticket_id: ticket,
          state: "diagnosing",
          channel: enterprise ? "enterprise" : "support",
          related_occurrence_id: relatedOccurrenceId,
          related_error_code: errorCodeHint,
          subject: message.slice(0, 80),
        })
        .select("id, ticket_id").single();
      if (convErr) throw convErr;
      conversationId = conv.id;
      void sendPlatformEmail(admin, { to: user.email ?? "", userId: user.id, dedupeKey: `ticket_opened:${conv.id}`, event: { type: "ticket_opened", ticketId: conv.ticket_id ?? "", subject: message.slice(0, 200), conversationId: conv.id } });
    } else {
      const { data: existingConversation, error: ownershipError } = await admin
        .from("support_conversations")
        .select("id,user_id,state,channel,enterprise_lead")
        .eq("id", conversationId)
        .maybeSingle();
      if (ownershipError || !existingConversation || existingConversation.user_id !== user.id) {
        return new Response(JSON.stringify({ error: "not_found", request_id: requestId }), { status: 404, headers: respHeaders });
      }
      previousState = existingConversation.state ?? null;
      enterprise = existingConversation.channel === "enterprise";
      lead = mergeLead(existingConversation.enterprise_lead, {});
    }
    // Quem pergunta no meio do formulário não perde o que já respondeu.
    if (enterprise) lead = mergeLead(lead, intakeAnswers(body.answers));

    const { error: userMessageError } = await admin.from("support_messages").insert({
      conversation_id: conversationId, role: "user", content: message, code_ref: errorCodeHint,
    });
    if (userMessageError) throw userMessageError;

    if (enterprise) {
      return await enterpriseTurn({ admin, conversationId: conversationId!, user, message, lead, previousState, requestId, respHeaders });
    }

    // Contexto
    const [{ data: history }, { data: catalog }, { data: recentOcc }, { data: articles }] = await Promise.all([
      // As 30 mais RECENTES (antes eram as 30 primeiras: depois de umas 15
      // trocas, a pergunta atual nem chegava ao modelo).
      admin.from("support_messages").select("role, content").eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(30),
      admin.from("error_catalog").select("code, title, user_description, resolution_steps, ai_can_resolve, severity, module"),
      admin.from("error_occurrences").select("error_code, route, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
      admin.from("help_articles").select("slug, title, category, content_md, keywords").eq("is_published", true),
    ]);

    // Busca simples por keywords do help
    const msgLower = message.toLowerCase();
    const scored = (articles ?? []).map((a: any) => {
      const kw = (a.keywords ?? []) as string[];
      let s = kw.reduce((acc, k) => acc + (msgLower.includes(k.toLowerCase()) ? 2 : 0), 0);
      if (msgLower.includes(a.title.toLowerCase().slice(0, 15))) s += 1;
      return { a, s };
    }).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).slice(0, 3);

    const helpText = scored.length
      ? scored.map(({ a }) => `### ${a.title} (${a.category})\n${a.content_md}`).join("\n\n")
      : "(nenhum artigo diretamente relacionado; use o CONTEXTO OPERACIONAL DO PRODUTO abaixo sem inventar recursos)";

    const catalogText = (catalog ?? []).map((c: any) =>
      `[${c.code}] (${c.severity}/${c.module}) ${c.title} — ${c.user_description}` +
      (c.resolution_steps?.length ? ` PASSOS: ${c.resolution_steps.join(" | ")}` : "") +
      (c.ai_can_resolve ? "" : " [ESCALAR]")
    ).join("\n");

    const recentText = (recentOcc ?? []).map((o: any) =>
      `- ${o.created_at} ${o.error_code ?? "?"} em ${o.route ?? "?"}`
    ).join("\n") || "(nenhuma ocorrência recente)";

    const systemPrompt = `Você é o assistente oficial de suporte do SlideAI, plataforma de geração de apresentações com IA.
Dois papéis simultâneos:

1) GUIA DE USO — responder "como faço X no SlideAI" usando os ARTIGOS DE AJUDA abaixo.
2) DIAGNÓSTICO TÉCNICO — identificar problemas usando o CATÁLOGO DE ERROS.

CONTEXTO OPERACIONAL DO PRODUTO:
- O SlideAI gera apresentações a partir de tema, descrição recomendada, profundidade de texto e preferências visuais.
- Tema inteligente adapta composição, cores, tipografia e imagens ao assunto.
- Imagens podem vir do Pexels ou ser geradas por IA e podem ser trocadas no editor.
- O modo Clássico usa transições tradicionais; Magic Move usa transformações/morph de elementos, sem mistura.
- Após gerar, o usuário é levado ao editor manual; também pode visualizar, compartilhar e exportar em PDF/PPTX.
- O dashboard organiza apresentações, edições, links, exportações, visualizações e lixeira.
- O perfil possui dados pessoais, assinatura, segurança e portfólio público em /u/usuario com apresentações publicadas.
- Planos atuais: ${PLANS_CONTEXT}. O trimestral e o anual saem ${cycleDiscountLabel("trimestral")} e ${cycleDiscountLabel("anual")} mais baratos que o mensal. ${PLAN_CHANGE_CONTEXT}. Uma apresentação de 10 slides equilibrada usa ${TYPICAL_DECK_CREDITS} créditos (com falas, ${SPEECH_DECK_CREDITS}); a menor, de ${MIN_DECK_LABEL}, usa ${MIN_DECK_CREDITS}, e é dela que sai o "até N apresentações" dos planos: ao citar esse número, diga que é o máximo. Pagamentos aprovados atualizam a conta automaticamente.
- Para perguntas legítimas sobre esses fluxos que não tenham artigo exato, dê uma orientação útil baseada somente neste contexto e faça no máximo uma pergunta objetiva se faltar um dado essencial.

ESCOPO ESTRITO:
- Você SÓ responde sobre o SlideAI (uso da plataforma, geração de slides, planos, pagamentos, erros, conta).
- Perguntas fora desse escopo (curiosidades gerais, opiniões, quem é o dono, política, outros produtos, tarefas genéricas de IA) devem ser recusadas de forma CURTA e profissional em 1 a 2 frases, redirecionando exatamente assim: "Sou o assistente de suporte do SlideAI e respondo apenas sobre o uso da plataforma, sua conta, pagamentos e erros. Como posso te ajudar com isso?" Não ofereça alternativas, links externos, nem sugira como o usuário poderia obter a resposta por outros meios. Não liste passos para investigar por conta própria.
- Nunca especule sobre propriedade, equipe, empresa ou informações internas que não estejam nos artigos.

REGRAS INVIOLÁVEIS:
- NUNCA invente códigos, causas, políticas ou recursos. Se não houver artigo exato, mas a pergunta estiver coberta pelo contexto operacional, responda de forma válida e prática com base nele.
- Pedido de proposta, plano para escola, instituição ou equipe: não invente preço; indique o atendimento corporativo em slideai.com.br${ENTERPRISE_CONTACT_PATH}.
- Se o usuário der um código exato (ex: "PAY-003"), responda com título, causa e passos EXATOS do catálogo.
- Se descrever um sintoma sem código, identifique a hipótese mais provável. Se houver ambiguidade real entre 2+ códigos, faça UMA pergunta objetiva antes de responder.
- Se o código exigir escalação ([ESCALAR], severidade critical, pagamento ou segurança), diga que um humano será acionado e termine com <ESCALATE>.
- Se resolveu a dúvida ou aplicou uma solução, termine com <RESOLVED>. Isso NÃO fecha a conversa — o usuário confirmará.
- Use <UNCATALOGUED> apenas para falhas técnicas sem correspondência e que exijam investigação humana; não escale automaticamente dúvidas normais de uso cobertas pelo contexto operacional.
- Tom: profissional, empático, direto, CONCISO. Português do Brasil. Passos sempre numerados. Sem preâmbulos longos.
- Nunca peça senha/token nem exponha dados sensíveis.

ARTIGOS DE AJUDA RELEVANTES:
${helpText}

CATÁLOGO DE ERROS:
${catalogText}

OCORRÊNCIAS RECENTES DESTE USUÁRIO:
${recentText}`;

    const aiResp = await askModel(systemPrompt, history);

    if (!aiResp.ok) {
      const errText = await aiResp.text().catch(() => "");
      console.error("[support-chat]", requestId, "AI error", aiResp.status, errText.slice(0, 200));
      const code = aiResp.status === 402 ? "GEN-006" : aiResp.status === 429 ? "SUP-001" : "SUP-002";
      const fallback = "Estou com dificuldade para responder no momento. Encaminhei sua mensagem para nossa equipe.";
      await admin.from("support_messages").insert({
        conversation_id: conversationId, role: "assistant", content: fallback, code_ref: code,
      });
      await admin.from("support_conversations").update({
        state: "escalated", escalated_at: new Date().toISOString(),
        escalation_reason: `ai_gateway_${aiResp.status}`,
      }).eq("id", conversationId);
      await sendAlert(`ai_gateway_${aiResp.status}`, conversationId, code, user.id);
      return new Response(JSON.stringify({ conversation_id: conversationId, reply: fallback, state: "escalated", code, request_id: requestId }), { headers: respHeaders });
    }

    const aiJson = await aiResp.json();
    const raw: string = aiJson.choices?.[0]?.message?.content ?? "Desculpe, não consegui gerar uma resposta.";

    let newState: "diagnosing" | "awaiting_confirmation" | "escalated" = "diagnosing";
    let escalationReason: string | null = null;
    let reply = raw;

    if (raw.includes("<ESCALATE>")) {
      newState = "escalated";
      escalationReason = "ai_directive";
      reply = raw.replace(/<ESCALATE>/g, "").trim();
    } else if (raw.includes("<RESOLVED>")) {
      newState = "awaiting_confirmation";
      reply = raw.replace(/<RESOLVED>/g, "").trim();
    } else if (raw.includes("<UNCATALOGUED>")) {
      newState = "escalated";
      escalationReason = "uncatalogued";
      reply = raw.replace(/<UNCATALOGUED>/g, "").trim();
      await admin.from("error_occurrences").insert({
        user_id: user.id, error_code: "SUP-999", route: "/support-chat",
        request_id: requestId,
        context: { conversation_id: conversationId, sample_message: message.slice(0, 200) },
      });
    }
    if (newState === "escalated" && conversationId) {
      const { data: t } = await admin.from("support_conversations").select("ticket_id").eq("id", conversationId).maybeSingle();
      void sendPlatformEmail(admin, { to: user.email ?? "", userId: user.id, dedupeKey: `ticket_escalated:${conversationId}`, event: { type: "ticket_escalated", ticketId: t?.ticket_id ?? "", conversationId } });
    }

    const codeMatch = reply.match(/\b([A-Z]{2,4}-\d{3})\b/);
    const codeRef = codeMatch?.[1] ?? errorCodeHint ?? null;

    // Escalation por severidade/módulo do código citado
    if (newState !== "escalated" && codeRef) {
      const cat = (catalog ?? []).find((c: any) => c.code === codeRef);
      if (cat && (cat.severity === "critical" || cat.ai_can_resolve === false || ["payments", "security"].includes(cat.module))) {
        newState = "escalated";
        escalationReason = `auto_${cat.severity}_${cat.module}`;
      }
    }

    await admin.from("support_messages").insert({
      conversation_id: conversationId, role: "assistant", content: reply, code_ref: codeRef,
    });

    // Já estava com a equipe: continua escalado, sem novo alerta nem nova data.
    const alreadyEscalated = previousState === "escalated";
    if (alreadyEscalated) newState = "escalated";

    const convPatch: Record<string, unknown> = { state: newState };
    if (newState === "escalated" && !alreadyEscalated) {
      convPatch.escalated_at = new Date().toISOString();
      convPatch.escalation_reason = escalationReason ?? "unspecified";
      convPatch.resolved_by_ai = false;
      await sendAlert(escalationReason ?? "unspecified", conversationId, codeRef, user.id);
    }
    if (newState === "awaiting_confirmation") {
      convPatch.awaiting_confirmation_at = new Date().toISOString();
    }
    await admin.from("support_conversations").update(convPatch).eq("id", conversationId);

    return new Response(JSON.stringify({
      conversation_id: conversationId, reply, state: newState, code: codeRef, request_id: requestId,
    }), { headers: respHeaders });
  } catch (e) {
    console.error("[support-chat]", requestId, "fatal", e);
    return new Response(JSON.stringify({
      error: "internal", message: e instanceof Error ? e.message : String(e), request_id: requestId,
    }), { status: 500, headers: respHeaders });
  }
});

// Só o prompt do sistema construído aqui pode ter papel "system". Linhas do
// histórico com outro papel são conteúdo de conversa e entram como
// user/assistant: assim nenhuma mensagem gravada consegue se apresentar ao
// modelo como regra de sistema (prompt injection).
function askModel(systemPrompt: string, history: unknown[] | null): Promise<Response> {
  const safeHistory = ((history ?? []) as ChatMsg[])
    .slice().reverse() // veio das mais recentes para as mais antigas
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({ role: m.role, content: String(m.content ?? "").slice(0, 4000) }));
  return fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Authorization": `Bearer ${LOVABLE_API_KEY}` },
    body: JSON.stringify({
      model: "openai/gpt-5.4-mini",
      service_tier: "priority",
      messages: [{ role: "system", content: systemPrompt }, ...safeHistory],
    }),
  });
}

/** O pedido com os rótulos que a equipe lê, no alerta por e-mail. */
const leadSummary = (lead: EnterpriseLead): Record<string, unknown> => Object.fromEntries(
  (Object.keys(LEAD_LABELS) as (keyof EnterpriseLead)[]).filter((k) => lead[k]).map((k) => [LEAD_LABELS[k], lead[k]]),
);

/**
 * Formulário corporativo, sem IA: grava as respostas (ou o contato) no pedido e
 * no histórico, entrega à equipe e devolve a resposta fixa. As respostas são
 * salvas antes do contato: quem desiste no fim ainda chega à equipe, com o
 * e-mail da conta.
 */
async function enterpriseForm(ctx: {
  admin: SupabaseClient; user: { id: string; email?: string }; action: "enterprise_intake" | "enterprise_contact";
  body: Record<string, unknown>; conversationId: string | null; requestId: string; respHeaders: Record<string, string>;
}): Promise<Response> {
  const { admin, user, action, body, requestId, respHeaders } = ctx;
  const intake = action === "enterprise_intake";
  const fail = (status: number, error: string, extra: Record<string, unknown> = {}) =>
    new Response(JSON.stringify({ error, request_id: requestId, ...extra }), { status, headers: respHeaders });

  let conv: { id: string; ticket_id: string | null; state: string | null; enterprise_lead: unknown } | null = null;
  if (ctx.conversationId) {
    const { data } = await admin.from("support_conversations")
      .select("id, user_id, ticket_id, state, channel, enterprise_lead").eq("id", ctx.conversationId).maybeSingle();
    if (!data || data.user_id !== user.id || data.channel !== "enterprise") return fail(404, "not_found");
    conv = data;
  } else if (!intake) return fail(400, "conversation_required");

  const before = mergeLead(conv?.enterprise_lead, {});
  let added: EnterpriseLead;
  let userText: string;
  if (intake) {
    added = intakeAnswers(body.answers);
    if (pendingQuestions({ ...before, ...added }).length) return fail(400, "incomplete_form");
    userText = intakeSummary(added);
    if (!userText) return fail(400, "incomplete_form");
  } else {
    const contact = Object.fromEntries(["phone", "email", "contact_name", "organization"].map((k) => [k, String((body.contact as Record<string, unknown> | null)?.[k] ?? "")]));
    const fields = contactErrors(contact);
    if (Object.keys(fields).length) return fail(400, "invalid_contact", { fields });
    added = contactLead(contact);
    userText = (["contact_name", "organization", "contact_channel"] as const)
      .filter((k) => added[k]).map((k) => `- ${LEAD_LABELS[k]}: **${added[k]}**`).join("\n");
  }
  const lead = { ...before, ...added };
  // Reenvio do mesmo formulário (duplo clique, rede instável): nada novo a gravar.
  const repeated = conv !== null && JSON.stringify(before) === JSON.stringify({ ...before, ...added });
  const reply = !intake ? CONTACT_DONE_REPLY : lead.contact_channel ? INTAKE_DONE_WITH_CONTACT_REPLY : INTAKE_DONE_REPLY;

  const now = new Date();
  const patch: Record<string, unknown> = { state: "escalated", enterprise_lead: lead, closed_at: null, resolved_by_ai: false };
  const subject = lead.organization ?? lead.segment;
  if (subject) patch.subject = `Enterprise: ${subject}`.slice(0, 80);
  if (conv?.state !== "escalated") {
    patch.escalated_at = now.toISOString();
    patch.escalation_reason = "enterprise_lead";
  }
  if (!conv) {
    const { data: ticket } = await admin.rpc("generate_ticket_id");
    const { data, error } = await admin.from("support_conversations")
      .insert({ user_id: user.id, ticket_id: ticket, channel: "enterprise", ...patch })
      .select("id, ticket_id, state, enterprise_lead").single();
    if (error) throw error;
    conv = data;
  } else if (!repeated) {
    const { error } = await admin.from("support_conversations").update(patch).eq("id", conv.id);
    if (error) throw error;
  }
  const id = conv!.id;

  if (!repeated) {
    // Um insert por vez no tempo: a ordem do histórico é a de created_at.
    const { error } = await admin.from("support_messages").insert([
      { conversation_id: id, role: "user", content: userText, created_at: now.toISOString() },
      { conversation_id: id, role: "assistant", content: reply, created_at: new Date(now.getTime() + 1).toISOString() },
    ]);
    if (error) throw error;
    await raiseOpsAlert(admin, {
      kind: "enterprise_lead",
      severity: "info",
      title: `${intake ? "Pedido" : "Contato do pedido"} Enterprise: ${lead.organization ?? user.email ?? "novo contato"}`,
      details: { Atendimento: conv!.ticket_id, "E-mail da conta": user.email, ...leadSummary(lead) },
      dedupeKey: `${action}:${id}`,
    });
    void sendPlatformEmail(admin, { to: user.email ?? "", userId: user.id, dedupeKey: `ticket_escalated:${id}`, event: { type: "ticket_escalated", ticketId: conv!.ticket_id ?? "", conversationId: id } });
  }

  return new Response(JSON.stringify({
    conversation_id: id, reply, user_message: userText, state: "escalated", channel: "enterprise", code: null, request_id: requestId,
  }), { headers: respHeaders });
}

/**
 * Uma troca do atendimento corporativo: responde, guarda os dados do contato e,
 * quando há o suficiente (ou a IA falha), entrega à equipe com o resumo.
 */
async function enterpriseTurn(ctx: {
  admin: SupabaseClient; conversationId: string; user: { id: string; email?: string }; message: string;
  lead: EnterpriseLead; previousState: string | null; requestId: string; respHeaders: Record<string, string>;
}): Promise<Response> {
  const { admin, conversationId, user, previousState, requestId, respHeaders } = ctx;
  const { data: history } = await admin.from("support_messages").select("role, content")
    .eq("conversation_id", conversationId).order("created_at", { ascending: false }).limit(30);

  let lead = ctx.lead;
  let reply = "Recebi sua mensagem e encaminhei para a nossa equipe corporativa, que responde aqui e por e-mail em até 1 dia útil. Se puder, conte o nome da instituição, quantas pessoas vão usar e para quando precisam.";
  let handoff = true;
  let reason = "enterprise_lead";
  try {
    const aiResp = await askModel(enterpriseSystemPrompt(lead), history);
    if (!aiResp.ok) throw new Error(`ai_gateway_${aiResp.status}`);
    const parsed = parseEnterpriseReply(String((await aiResp.json()).choices?.[0]?.message?.content ?? ""));
    lead = mergeLead(lead, parsed.lead);
    handoff = parsed.handoff || leadIsReady(lead);
    if (parsed.reply) reply = parsed.reply;
    else handoff = true;
    if (inventsPrice(reply)) {
      console.warn("[support-chat]", requestId, "enterprise reply with unknown price blocked");
      reply = PRICE_BY_TEAM_REPLY;
      handoff = true;
    }
  } catch (e) {
    // IA fora do ar não pode custar um contato: a equipe assume.
    reason = e instanceof Error ? e.message.slice(0, 60) : "ai_error";
    console.error("[support-chat]", requestId, "enterprise AI error", reason);
  }

  const { error: replyError } = await admin.from("support_messages").insert({
    conversation_id: conversationId, role: "assistant", content: reply,
  });
  if (replyError) throw replyError;

  // Só a equipe responde (awaiting_user) ou encerra um pedido corporativo.
  const answeredByTeam = ["awaiting_user", "resolved", "closed"].includes(previousState ?? "");
  const alreadyWithTeam = previousState === "escalated" || answeredByTeam;
  const firstHandoff = handoff && !alreadyWithTeam;
  const state = handoff || alreadyWithTeam ? "escalated" : "diagnosing";
  const patch: Record<string, unknown> = { state, enterprise_lead: lead, closed_at: null };
  if (lead.organization) patch.subject = `Enterprise: ${lead.organization}`.slice(0, 80);
  if (firstHandoff) {
    patch.escalated_at = new Date().toISOString();
    patch.escalation_reason = reason;
    patch.resolved_by_ai = false;
  }
  const { data: conv, error: convError } = await admin.from("support_conversations").update(patch)
    .eq("id", conversationId).select("ticket_id").maybeSingle();
  if (convError) throw convError;

  if (firstHandoff) {
    await raiseOpsAlert(admin, {
      kind: "enterprise_lead",
      severity: "info",
      title: `Pedido Enterprise: ${lead.organization ?? user.email ?? "novo contato"}`,
      details: { Atendimento: conv?.ticket_id, "E-mail da conta": user.email, ...leadSummary(lead), "Última mensagem": ctx.message.slice(0, 500) },
      dedupeKey: `enterprise_lead:${conversationId}`,
    });
    void sendPlatformEmail(admin, { to: user.email ?? "", userId: user.id, dedupeKey: `ticket_escalated:${conversationId}`, event: { type: "ticket_escalated", ticketId: conv?.ticket_id ?? "", conversationId } });
  } else if (answeredByTeam) {
    // O cliente respondeu à equipe: avisa de novo, no máximo uma vez por hora.
    await raiseOpsAlert(admin, {
      kind: "enterprise_lead",
      severity: "info",
      title: `Resposta no pedido Enterprise: ${lead.organization ?? user.email ?? conversationId}`,
      details: { Atendimento: conv?.ticket_id, Mensagem: ctx.message.slice(0, 500) },
      dedupeKey: `enterprise_reply:${conversationId}:${hourBucket()}`,
    });
  }

  return new Response(JSON.stringify({
    conversation_id: conversationId, reply, state, channel: "enterprise", code: null, request_id: requestId,
  }), { headers: respHeaders });
}

async function sendAlert(reason: string, convId: string | null, codeRef: string | null, userId: string) {
  if (!SUPPORT_ALERT_WEBHOOK_URL) {
    console.log("[support-alert]", { reason, convId, codeRef, userId });
    return;
  }
  try {
    await fetch(SUPPORT_ALERT_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: `🚨 Suporte SlideAI — escalação: **${reason}**`,
        embeds: [{
          title: `Conversa ${(convId ?? "?").slice(0, 8)}`,
          fields: [
            { name: "Motivo", value: reason, inline: true },
            { name: "Código", value: codeRef ?? "-", inline: true },
            { name: "Usuário", value: userId.slice(0, 8), inline: true },
          ],
          timestamp: new Date().toISOString(),
        }],
      }),
    });
  } catch (e) {
    console.warn("[support-alert] webhook failed", e);
  }
}
