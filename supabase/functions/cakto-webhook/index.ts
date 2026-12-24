// Webhook da Cakto: transforma eventos de pagamento em plano e créditos.
//
// Aqui só se identifica o evento (segredo, conta, plano, pedido). Quem decide o
// que ele vale é o banco, em uma transação com o perfil travado (migração 0021):
//   • pagamento de assinatura → apply_subscription_payment (contratação,
//     renovação, upgrade na hora, downgrade no fim do período pago);
//   • compra avulsa           → apply_single_purchase;
//   • cancelamento            → apply_subscription_cancel (acesso até o fim);
//   • pausa e retomada        → apply_subscription_pause;
//   • reembolso e chargeback  → apply_order_refund (só o que o pedido deu).
//
// Créditos duplicados: `payment_events` recusa o mesmo evento repetido e
// `plan_payments` credita cada pedido uma vez, mesmo quando a Cakto manda mais
// de um evento pelo mesmo pagamento.
//
// Segurança: o segredo pode chegar em header (`x-cakto-token`, `authorization`…)
// ou no corpo (`secret`). Sem `CAKTO_WEBHOOK_SECRET` o endpoint recusa tudo.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import {
  billingAlertFor, billingSnapshotFrom, classifyEvent, collectProvidedSecrets, dig,
  escapeLike, extractBasePrice, extractCaktoId, extractEmail, extractEventType, extractStatus,
  extractSubscriptionId, hasValidSecret, mustReturn, normalizeSecret, orderKeyFor, paidTemplateFor,
  parseExpectedSecrets, pendingChargeFrom, priceMatchesPlan, resolvePlan, shouldReprocess,
  type PaymentOutcome, type Plan, type SubscriptionRole,
} from "./lib.ts";
import { createLogger, fingerprint } from "../_shared/observability.ts";
import { flushOpsAlerts, hourBucket, raiseOpsAlert } from "../_shared/opsAlerts.ts";
import { scheduleLifecycle, sendLifecycle } from "../_shared/lifecycle.ts";
import { isCheckoutSubscription, isContractPlan, isEnterprisePlan, PLAN_LABELS, PLAN_PRICES, type PaidPlan } from "../_shared/plans.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cakto-token, x-cakto-secret, x-webhook-secret, x-webhook-token, x-signature, x-request-id",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const WEBHOOK_SECRET = Deno.env.get("CAKTO_WEBHOOK_SECRET");
  const admin = createClient(SUPABASE_URL, SERVICE);
  const log = createLogger("cakto-webhook", req, admin);
  await log.setIpFrom(req);

  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify({ ...(body as object), request_id: log.requestId }), {
      status,
      headers: { ...corsHeaders, ...log.headers, "Content-Type": "application/json" },
    });

  if (!WEBHOOK_SECRET) {
    await log.security("webhook_error", { severity: "critical", status: 500, detail: { reason: "secret_not_configured" } });
    await raiseOpsAlert(admin, {
      kind: "webhook_not_configured", severity: "critical", dedupeKey: `webhook_not_configured:${hourBucket()}`,
      title: "Webhook da Cakto sem CAKTO_WEBHOOK_SECRET: pagamentos não estão sendo processados",
    });
    return json({ error: "Webhook not configured." }, 500);
  }

  let payload: any = {};
  const rawBody = await req.text().catch(() => "");
  if (rawBody) {
    try {
      payload = JSON.parse(rawBody);
    } catch {
      const form = new URLSearchParams(rawBody);
      payload = Object.fromEntries(form.entries());
      for (const field of ["payload", "data", "event_data"]) {
        const encoded = payload[field];
        if (typeof encoded === "string" && /^[{[]/.test(encoded.trim())) {
          try { payload[field] = JSON.parse(encoded); } catch { /* mantém o valor original */ }
        }
      }
    }
  }

  const provided = collectProvidedSecrets(req.headers, req.url, payload);
  if (!hasValidSecret(provided, WEBHOOK_SECRET)) {
    // Diagnóstico sem vazar segredo: comparamos FINGERPRINTS (hash curto).
    // Se o fingerprint enviado pela Cakto for diferente do esperado, o valor
    // cadastrado no painel da Cakto não é o mesmo de CAKTO_WEBHOOK_SECRET.
    const providedFps = await Promise.all(
      provided.map((v) => fingerprint(normalizeSecret(v))),
    );
    const expectedFps = await Promise.all(
      parseExpectedSecrets(WEBHOOK_SECRET).map((v) => fingerprint(v)),
    );
    await log.security("webhook_invalid_secret", {
      status: 401,
      detail: {
        provided_fingerprints: providedFps.filter(Boolean),
        expected_fingerprints: expectedFps,
        sources: {
          header_token: !!req.headers.get("x-cakto-token"),
          authorization: !!req.headers.get("authorization"),
          body_secret: typeof payload?.secret === "string",
        },
        event_type: extractEventType(payload) || null,
      },
    });
    // Um por hora: o segredo do painel da Cakto e o da Lovable Cloud divergem.
    await raiseOpsAlert(admin, {
      kind: "webhook_invalid_secret", severity: "critical", dedupeKey: `webhook_invalid_secret:${hourBucket()}`,
      title: "Webhook da Cakto recusado: segredo diferente do configurado",
      details: {
        evento: extractEventType(payload) || null,
        impressao_recebida: providedFps.filter(Boolean).join(", ") || "nenhuma",
        impressao_esperada: expectedFps.join(", "),
      },
    });
    return json({ error: "unauthorized" }, 401);
  }


  const event_type = extractEventType(payload);
  const status = extractStatus(payload);
  const cakto_id = extractCaktoId(payload);
  const orderKey = await orderKeyFor(cakto_id, rawBody);
  const email = extractEmail(payload);
  let plan: Plan | undefined = resolvePlan(payload);
  const action = classifyEvent(event_type, status);

  const customerId = dig(payload, ["data.customer.id", "customer.id"]) as string | undefined;
  const subscriptionId = extractSubscriptionId(payload);

  // Resolve o user_id pelo e-mail.
  //
  // Ordem: auth.users via `find_user_id_by_email` (SECURITY DEFINER, só
  // service_role) → profiles.email (case-insensitive). A conta de login é a
  // fonte da verdade: antes o perfil vinha primeiro, e o e-mail do perfil era
  // editável pelo próprio cliente (fechado na migração 0011). O perfil fica
  // como reserva para contas cujo e-mail de login mudou depois da compra.
  let userId: string | null = null;
  if (email) {
    const { data: foundId, error: findErr } = await admin
      .rpc("find_user_id_by_email", { _email: email });
    if (findErr) log.error("find_user_by_email_failed", { message: findErr.message });
    if (typeof foundId === "string" && foundId) {
      userId = foundId;
      // Perfis antigos sem e-mail: preenche para os avisos da plataforma.
      await admin.from("profiles").update({ email }).eq("id", userId).is("email", null);
    } else {
      const { data: profile } = await admin
        .from("profiles").select("id").ilike("email", escapeLike(email)).maybeSingle();
      if (profile?.id) userId = profile.id;
    }
  }

  const { data: insertedEvent, error: insertErr } = await admin
    .from("payment_events")
    .insert({
      provider: "cakto",
      event_type: event_type || "unknown",
      cakto_id: orderKey,
      user_email: email ?? null,
      user_id: userId,
      payload,
      processed: false,
    })
    .select("id")
    .single();

  let eventRowId: string;
  if (insertErr) {
    if (insertErr.code !== "23505") {
      log.error("payment_event_insert_failed", { code: insertErr.code });
      return json({ error: "Falha ao registrar evento de pagamento." }, 500);
    }
    const { data: known } = await admin.from("payment_events")
      .select("id, processed, error_message")
      .eq("event_type", event_type || "unknown").eq("cakto_id", orderKey).maybeSingle();
    if (!shouldReprocess(known)) {
      log.info("duplicate_delivery", { cakto_id: orderKey });
      return json({ ok: true, note: "duplicate delivery ignored" });
    }
    log.info("reprocessing_failed_event", { cakto_id: orderKey, previous: known!.error_message });
    eventRowId = known!.id as string;
    await admin.from("payment_events").update({ user_id: userId, error_message: null, processed: false }).eq("id", eventRowId);
  } else {
    eventRowId = insertedEvent!.id as string;
  }

  if (!userId) {
    log.warn("user_not_found", { event_type });
    // Pagamento, estorno ou cancelamento sem conta correspondente precisa de
    // acerto manual (o cliente pode ter pago com outro e-mail).
    if (action !== "ignored") {
      await raiseOpsAlert(admin, {
        kind: "payment_user_not_found", severity: action === "paid" ? "critical" : "warning",
        dedupeKey: `payment_user_not_found:${eventRowId}`,
        title: "Evento de pagamento sem conta com o mesmo e-mail",
        details: { evento: event_type, acao: action, email_do_pedido: email ?? null, pedido: cakto_id ?? null, payment_event: eventRowId },
      });
    }
    await admin.from("payment_events")
      .update({ processed: true, error_message: "user not found by email" })
      .eq("id", eventRowId);
    return json({ ok: true, note: "user not found" });
  }

  // Eventos de assinatura (renovação, atraso recuperado, reembolso) às vezes
  // chegam com produto/oferta que não mapeia para um plano: usa o plano do
  // perfil quando a assinatura do evento é a atual ou a que está agendada.
  if (!plan && subscriptionId) {
    const { data: owner } = await admin.from("profiles")
      .select("plan, cakto_subscription_id, scheduled_plan").eq("id", userId).maybeSingle();
    const scheduled = owner?.scheduled_plan as { plan?: string; subscription_id?: string } | null;
    const known = owner?.cakto_subscription_id === subscriptionId ? owner?.plan
      : scheduled?.subscription_id === subscriptionId ? scheduled?.plan : null;
    if (isCheckoutSubscription(known)) plan = known as Plan;
  }
  if (action === "paid" && !plan) {
    log.warn("plan_not_resolved", { event_type });
    await raiseOpsAlert(admin, {
      kind: "payment_plan_not_resolved", severity: "critical", dedupeKey: `payment_plan_not_resolved:${eventRowId}`,
      title: "Pagamento recebido sem plano reconhecido (produto ou oferta fora do mapa)",
      details: { evento: event_type, usuario: userId, pedido: cakto_id ?? null, payment_event: eventRowId },
    });
    await admin.from("payment_events")
      .update({ processed: true, error_message: "plan not resolved" })
      .eq("id", eventRowId);
    return json({ ok: true, note: "plan not resolved" });
  }

  // Resultado no banco, usado também nos avisos por e-mail.
  let outcome: PaymentOutcome | null = null;
  let role: SubscriptionRole = "none";
  let scheduledStart: string | null = null;

  try {
    if (action === "paid" && plan) {
      const result = mustReturn(plan === "single"
        ? await admin.rpc("apply_single_purchase", {
          _uid: userId, _order_key: orderKey, _customer_id: customerId ?? null, _event: event_type,
        })
        : await admin.rpc("apply_subscription_payment", {
          _uid: userId, _plan: plan, _order_key: orderKey,
          _subscription_id: subscriptionId ?? null, _customer_id: customerId ?? null, _event: event_type,
        }), "apply_payment") as {
          outcome: PaymentOutcome; credits: number; previous_plan?: string; starts_at?: string; other_subscription?: string | null;
        };
      outcome = result.outcome;
      scheduledStart = result.starts_at ?? null;
      log.info("payment_applied", { plan, ...result });

      // Troca de plano: cada plano é uma assinatura separada na Cakto, e a
      // anterior continua cobrando até ser cancelada lá.
      if (result.other_subscription) {
        await raiseOpsAlert(admin, {
          kind: "subscription_overlap", severity: "warning", dedupeKey: `subscription_overlap:${orderKey}`,
          title: "Troca de plano: cancele a assinatura anterior na Cakto",
          details: {
            usuario: userId, plano_novo: PLAN_LABELS[plan], plano_anterior: PLAN_LABELS[result.previous_plan ?? ""] ?? null,
            assinatura_a_cancelar: result.other_subscription, inicio_do_novo: result.starts_at ?? "imediato",
          },
        });
      }
      // Instituição com contrato vigente pagou pelo link: a cota negociada
      // continua valendo, e a equipe decide o que fazer com o pagamento.
      if (outcome === "scheduled" && isContractPlan(result.previous_plan)) {
        await raiseOpsAlert(admin, {
          kind: "contract_payment_queued", severity: "warning", dedupeKey: `contract_payment_queued:${orderKey}`,
          title: "Pagamento de conta com contrato Enterprise vigente: ficou na fila, sem mudar a cota",
          details: { usuario: userId, plano_pago: PLAN_LABELS[plan], inicio: result.starts_at ?? null, pedido: orderKey },
        });
      }
      // Preço da oferta diferente do anunciado: a oferta mudou só de um lado.
      // O Enterprise não entra: o valor é negociado com cada instituição.
      const price = extractBasePrice(payload);
      if (price !== null && outcome !== "duplicate" && !isEnterprisePlan(plan) && !priceMatchesPlan(plan, price)) {
        await raiseOpsAlert(admin, {
          kind: "payment_price_mismatch", severity: "warning",
          dedupeKey: `payment_price_mismatch:${plan}:${new Date().toISOString().slice(0, 10)}`,
          title: "Valor cobrado na Cakto diferente do preço anunciado (cupom ou oferta desatualizada)",
          details: { plano: PLAN_LABELS[plan], preco_anunciado: PLAN_PRICES[plan as PaidPlan], valor_recebido: price, pedido: orderKey },
        });
      }
    } else if (action === "refund") {
      const refund = mustReturn(await admin.rpc("apply_order_refund", {
        _uid: userId, _order_key: orderKey, _plan: plan ?? null, _subscription_id: subscriptionId ?? null,
      }), "apply_order_refund") as { scope: string; reason?: string; revoked?: number };
      log.info("refund_applied", { ...refund });
      if (refund.scope === "review") {
        // Sem certeza do que estornar: nada é retirado automaticamente.
        await log.security("webhook_refund_review", {
          severity: "warning",
          status: 200,
          detail: { reason: refund.reason, event_type, plan: plan ?? null, cakto_id: orderKey },
        });
        await raiseOpsAlert(admin, {
          kind: "refund_needs_review", severity: "warning", dedupeKey: `refund_needs_review:${orderKey}`,
          title: "Reembolso sem estorno automático: confira a conta",
          details: { motivo: refund.reason ?? null, usuario: userId, pedido: orderKey, plano: plan ?? null },
        });
        await admin.from("payment_events")
          .update({ processed: true, error_message: `refund_needs_review:${refund.reason}` })
          .eq("id", eventRowId);
        await flushOpsAlerts(admin);
        return json({ ok: true, action, note: "refund needs manual review" });
      }
    } else if (action === "canceled") {
      // O acesso e a cota seguem até o fim do período pago (Termos, seção 7).
      role = mustReturn(await admin.rpc("apply_subscription_cancel", {
        _uid: userId, _subscription_id: subscriptionId ?? null, _plan: plan ?? null,
      }), "apply_subscription_cancel") as SubscriptionRole;
      log.info("cancel_applied", { role });
    } else if (action === "paused" || action === "resumed") {
      role = mustReturn(await admin.rpc("apply_subscription_pause", {
        _uid: userId, _subscription_id: subscriptionId ?? null, _plan: plan ?? null, _paused: action === "paused",
      }), "apply_subscription_pause") as SubscriptionRole;
      log.info("pause_applied", { event_type, role });
    } else {
      log.info("event_ignored", { event_type, status });
    }
    const aboutSubscription = !!subscriptionId || event_type.startsWith("subscription") || (action === "paid" && plan !== "single");
    if (aboutSubscription && (action === "paid" || action === "ignored")) {
      role = mustReturn(await admin.rpc("subscription_role", {
        _uid: userId, _subscription_id: subscriptionId, _plan: plan ?? null,
      }), "subscription_role") as SubscriptionRole;
    }

    const { error: markErr } = await admin.from("payment_events").update({ processed: true }).eq("id", eventRowId);
    if (markErr) log.error("payment_event_mark_failed", { message: markErr.message });
  } catch (e) {
    // O evento fica com processed=false e o erro gravado: um reenvio pela
    // Cakto processa de novo (runbook "pagamento não liberado").
    log.error("process_error", { message: e instanceof Error ? e.message : String(e) });
    await raiseOpsAlert(admin, {
      kind: "payment_process_error", severity: "critical", dedupeKey: `payment_process_error:${eventRowId}`,
      title: "Erro ao processar evento de pagamento",
      details: { evento: event_type, usuario: userId, payment_event: eventRowId, erro: e instanceof Error ? e.message : String(e) },
    });
    await admin.from("payment_events").update({
      error_message: e instanceof Error ? e.message : String(e),
    }).eq("id", eventRowId);
    // Sem os avisos de ciclo de vida: não dizemos "compra aprovada" a quem
    // ainda não recebeu os créditos.
    return json({ error: "processing_failed" }, 500);
  }

  // ── Avisos por e-mail: dados de cobrança + envio/agendamento ──
  // Nunca derruba o webhook: o pagamento já foi processado acima.
  try {
    await notifyLifecycle({
      admin, userId, eventType: event_type, action, plan: plan ?? null, payload, eventRowId,
      orderId: cakto_id ?? null, subscriptionId: subscriptionId ?? null, outcome, role, scheduledStart,
    });
  } catch (e) {
    log.error("lifecycle_email_failed", { message: e instanceof Error ? e.message : String(e) });
  }

  // ── Hospedagem: depois do alerta de cobrança (falha na renovação tira do ar
  // na hora; pagamento confirmado restaura). A varredura horária do
  // despachante corrige qualquer falha aqui.
  {
    const { data: hosting, error: hostingErr } = await admin.rpc("sync_user_presentation_hosting", { _uid: userId });
    if (hostingErr) log.error("presentation_hosting_sync_failed", { message: hostingErr.message });
    else log.info("presentation_hosting_synced", { hosting });
  }

  log.info("processed", { event_type, action, plan });
  await flushOpsAlerts(admin);
  return json({ ok: true, event: event_type, action, plan, userId });
});

// ───────────── Avisos por e-mail ─────────────
// docs/produto/plano-de-avisos-por-email.md, seções 6.3 a 6.5.
const spDate = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

async function notifyLifecycle(o: {
  admin: any; userId: string; eventType: string; action: string; plan: string | null; payload: any;
  eventRowId: string; orderId: string | null; subscriptionId: string | null;
  outcome: PaymentOutcome | null; role: SubscriptionRole; scheduledStart: string | null;
}) {
  const { admin, userId, payload } = o;
  const ev = (o.eventType ?? "").toLowerCase();
  const checkoutUrl = dig(payload, ["data.checkoutUrl", "checkoutUrl"]);
  const ref = o.orderId ?? o.eventRowId;

  // 1) Forma de pagamento e próxima cobrança da assinatura.
  const { data: prevBilling } = await admin.from("billing_profiles").select("billing_alert").eq("user_id", userId).maybeSingle();
  const prevAlert: string | null = prevBilling?.billing_alert ?? null;
  // Só a assinatura atual define cobrança e alertas: a recusa de uma
  // assinatura já substituída não pode tirar o plano novo do ar.
  const isCurrent = o.role === "current";
  const snap = isCurrent ? billingSnapshotFrom(payload) : null;
  const alert = isCurrent ? billingAlertFor(ev, o.action as any) : undefined;
  const patch: Record<string, unknown> = {};
  if (snap) Object.assign(patch, snap);
  if (alert !== undefined) {
    patch.billing_alert = alert;
    patch.billing_alert_at = alert ? new Date().toISOString() : null;
  }
  if (Object.keys(patch).length) {
    await admin.from("billing_profiles").upsert({ user_id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  }

  // 2) Pix/boleto em aberto; pagamento confirmado fecha os pendentes.
  const pending = pendingChargeFrom(ev, payload);
  if (pending) {
    await admin.from("pending_charges").upsert(
      { user_id: userId, order_id: o.orderId, subscription_id: o.subscriptionId, ...pending },
      { onConflict: "order_id,kind" },
    );
  }
  if (o.action === "paid") {
    await admin.from("pending_charges").update({ resolved_at: new Date().toISOString() })
      .eq("user_id", userId).is("resolved_at", null);
  }

  const send = (template: any, dedupeKey: string, data: Record<string, unknown> = {}) =>
    sendLifecycle(admin, { userId, template, dedupeKey, data });
  const schedule = (template: any, sendAt: Date, dedupeKey: string, data: Record<string, unknown> = {}) =>
    scheduleLifecycle(admin, { userId, template, sendAt, dedupeKey, data });
  const inMinutes = (m: number) => new Date(Date.now() + m * 60_000);

  // 3) E-mails do evento.
  if (o.action === "paid" && o.outcome) {
    const template = paidTemplateFor(o.outcome, !!prevAlert);
    if (template) await send(template, `${template}:${ref}`, { plan: o.plan, startsAt: o.scheduledStart });
  } else if (o.action === "canceled") {
    if (isCurrent) await send("subscription_canceled", `canceled:${userId}:${o.subscriptionId ?? spDate()}`);
  } else if (o.action === "paused") {
    if (isCurrent) await send("subscription_paused", `paused:${userId}:${spDate()}`);
  } else if (o.action === "resumed") {
    if (isCurrent) await send("subscription_reactivated", `resumed:${userId}:${spDate()}`);
  } else if (o.action === "refund") {
    await send(ev === "chargeback" ? "chargeback" : "refund_done", `${ev === "chargeback" ? "chargeback" : "refund"}:${ref}`);
  } else if (ev === "refund_requested") {
    await send("refund_requested", `refund_requested:${ref}`);
  } else if (ev === "purchase_refused") {
    await send("purchase_refused", `purchase_refused:${ref}`, { checkoutUrl });
  } else if (ev === "subscription_renewal_refused") {
    if (isCurrent) await send("renewal_refused", `renewal_refused:${userId}:${spDate()}`, { checkoutUrl });
  } else if (ev === "subscription_late") {
    if (isCurrent) await send("subscription_late", `late:${userId}:${spDate()}`, { checkoutUrl });
  } else if (pending?.kind === "pix") {
    await schedule("pix_pending", inMinutes(10), `pix_pending:${ref}`, { order_id: o.orderId });
  } else if (pending?.kind === "boleto") {
    // Véspera do vencimento às 9 h; se vence antes disso, em 1 hora.
    const exp = pending.expires_at ? new Date(pending.expires_at) : null;
    const eve = exp ? new Date(new Date(`${spDate(new Date(exp.getTime() - 86_400_000))}T09:00:00-03:00`)) : null;
    const at = eve && eve.getTime() > Date.now() + 3_600_000 ? eve : inMinutes(60);
    await schedule("boleto_pending", at, `boleto_pending:${ref}`, { order_id: o.orderId });
  } else if (ev === "checkout_abandonment" && !isEnterprisePlan(o.plan)) {
    // No Enterprise quem retoma a conversa é a equipe, não um e-mail de venda.
    const data = { checkoutUrl };
    await schedule("checkout_abandoned", inMinutes(60), `checkout_abandoned_1h:${ref}`, data);
    await schedule("checkout_abandoned", inMinutes(24 * 60), `checkout_abandoned_24h:${ref}`, data);
  }
}
