-- Fluxos de cobrança contra as funções reais do banco: contratação, renovação,
-- eventos repetidos, upgrade, downgrade, cancelamento, falha de pagamento,
-- reembolso, avulso e Enterprise. Cada bloco falha com a mensagem do cenário.
-- Como rodar: scripts/billing-db-test/run.sh
\set ON_ERROR_STOP 1
SET client_min_messages = notice;
CREATE SCHEMA IF NOT EXISTS t;

CREATE OR REPLACE FUNCTION t.ok(_cond boolean, _msg text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _cond IS NOT TRUE THEN RAISE EXCEPTION 'FALHOU: %', _msg; END IF;
END $$;
CREATE OR REPLACE FUNCTION t.eq(_got anyelement, _want anyelement, _msg text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF _got IS DISTINCT FROM _want THEN RAISE EXCEPTION 'FALHOU: % (veio %, esperado %)', _msg, _got, _want; END IF;
END $$;
CREATE OR REPLACE FUNCTION t.user(_name text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE _id uuid := gen_random_uuid();
BEGIN
  INSERT INTO auth.users(id, email) VALUES (_id, _name || '-' || left(_id::text, 8) || '@teste.dev');
  RETURN _id;
END $$;
CREATE OR REPLACE FUNCTION t.p(_u uuid) RETURNS public.profiles LANGUAGE sql AS $$ SELECT p FROM public.profiles p WHERE id = _u $$;
-- Passa o tempo para uma conta: recua todas as datas dela.
CREATE OR REPLACE FUNCTION t.pass(_u uuid, _i interval) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE public.profiles SET
    subscription_period_start = subscription_period_start - _i,
    subscription_renews_at = subscription_renews_at - _i,
    credits_cycle_anchor = (credits_cycle_anchor - _i)::date,
    scheduled_plan = CASE WHEN scheduled_plan IS NULL THEN NULL ELSE scheduled_plan || jsonb_build_object(
      'starts_at', (scheduled_plan->>'starts_at')::timestamptz - _i, 'renews_at', (scheduled_plan->>'renews_at')::timestamptz - _i) END
   WHERE id = _u;
  UPDATE public.plan_payments SET created_at = created_at - _i WHERE user_id = _u;
  UPDATE public.billing_profiles SET billing_alert_at = billing_alert_at - _i WHERE user_id = _u;
  UPDATE public.presentations SET hosting_expires_at = hosting_expires_at - _i, offline_since = offline_since - _i WHERE user_id = _u;
  UPDATE public.enterprise_contracts SET starts_at = starts_at - _i, ends_at = ends_at - _i WHERE user_id = _u;
END $$;
CREATE OR REPLACE FUNCTION t.pay(_u uuid, _plan text, _order text, _sub text) RETURNS text LANGUAGE sql AS $$
  SELECT public.apply_subscription_payment(_u, _plan, _order || _u, _sub, 'cus', 'evento')->>'outcome' $$;
CREATE OR REPLACE FUNCTION t.granted(_u uuid) RETURNS integer LANGUAGE sql AS $$
  SELECT COALESCE(sum(amount), 0)::integer FROM public.credit_transactions WHERE user_id = _u AND amount > 0 $$;
SELECT set_config('request.jwt.claim.role', 'service_role', false);

DO $$ -- 1. Contratação: cada plano entrega a sua cota
DECLARE u uuid; r record;
BEGIN
  FOR r IN SELECT * FROM (VALUES ('edu_mensal',1000,1),('edu_trimestral',1000,3),('edu_anual',1000,12),
                                 ('mensal',2000,1),('trimestral',2000,3),('anual',2000,12),
                                 ('max_mensal',8500,1),('max_trimestral',8500,3),('max_anual',8500,12)) v(plan, quota, months) LOOP
    u := t.user('contrata');
    PERFORM t.eq(t.pay(u, r.plan, 'o1', 's1'), 'activated', r.plan || ' ativa');
    PERFORM t.eq((t.p(u)).credits_monthly, r.quota, r.plan || ' entrega a cota');
    PERFORM t.eq((t.p(u)).credits_bonus, 0, r.plan || ' sem bônus');
    PERFORM t.eq((t.p(u)).subscription_renews_at, now() + make_interval(months => r.months), r.plan || ' período');
    PERFORM t.eq((public.can_user_generate(u, r.quota)->>'allowed')::boolean, true, r.plan || ' usa a cota toda');
    PERFORM t.eq(public.can_user_generate(u, r.quota + 1)->>'reason', 'insufficient_credits', r.plan || ' não passa da cota');
  END LOOP;
END $$;
\echo ok 1 contratação

DO $$ -- 2. Créditos duplicados
DECLARE u uuid := t.user('dup');
BEGIN
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o1', 's1'), 'activated', 'primeira');
  PERFORM t.eq((public.consume_credits(u, 300)->>'ok')::boolean, true, 'gasta 300');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o1', 's1'), 'duplicate', 'mesmo pedido, outro evento');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o2', 's1'), 'duplicate', 'mesma assinatura, outro id, mesmo dia');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o3', NULL), 'duplicate', 'evento sem id de assinatura');
  PERFORM t.eq((t.p(u)).credits_monthly, 700, 'saldo intacto depois das repetições');
  PERFORM t.eq((t.p(u)).subscription_renews_at, now() + interval '1 month', 'período não somou');
  PERFORM t.eq(t.granted(u), 1000, 'concedeu uma vez só');
END $$;
\echo ok 2 duplicados

DO $$ -- 3. Renovação mensal: cota cheia, uma vez, sem acumular
DECLARE u uuid := t.user('renova'); i integer;
BEGIN
  PERFORM t.pay(u, 'mensal', 'o0', 's1');
  FOR i IN 1..3 LOOP
    PERFORM public.consume_credits(u, 500);
    PERFORM t.pass(u, (t.p(u)).subscription_renews_at - now() - interval '3 hours');
    -- Dia do vencimento, antes do pagamento: nada recarrega sozinho.
    PERFORM public.ensure_monthly_credits(u);
    PERFORM t.eq((t.p(u)).credits_monthly, 1500, 'sem recarga gratuita no dia do vencimento');
    PERFORM t.eq((public.can_user_generate(u, 1501)->>'allowed')::boolean, false, 'can_user_generate concorda');
    PERFORM t.eq(t.pay(u, 'mensal', 'r' || i, 's1'), 'renewed', 'renova');
    PERFORM t.eq((t.p(u)).credits_monthly, 2000, 'cota cheia, sem acumular');
    PERFORM t.ok((t.p(u)).subscription_renews_at > now() + interval '27 days', 'novo período');
  END LOOP;
  PERFORM t.eq((SELECT count(*)::int FROM public.credit_transactions WHERE user_id = u AND type = 'subscription_renewal'), 3, '3 renovações');
  PERFORM t.eq((SELECT count(*)::int FROM public.credit_transactions WHERE user_id = u AND type = 'monthly_reset'), 0, 'nenhuma recarga extra');
END $$;
DO $$ -- 3b. Renovação que repete o id do pedido original
DECLARE u uuid := t.user('mesmo-id'); j jsonb;
BEGIN
  PERFORM t.pay(u, 'edu_mensal', 'o1', 's1');
  PERFORM public.consume_credits(u, 1000);
  PERFORM t.pass(u, interval '29 days');
  j := public.apply_subscription_payment(u, 'edu_mensal', 'o1' || u, 's1', NULL, 'subscription_renewed');
  PERFORM t.eq(j->>'outcome', 'renewed', 'renova mesmo com o id repetido');
  j := public.apply_subscription_payment(u, 'edu_mensal', 'o1' || u, 's1', NULL, 'subscription_renewed');
  PERFORM t.eq(j->>'outcome', 'duplicate', 'uma vez só');
  PERFORM t.eq((t.p(u)).credits_monthly, 1000, 'cota do EDU');
END $$;
\echo ok 3 renovação

DO $$ -- 4. Trimestral: uma cota por mês do período, nem mais nem menos
DECLARE u uuid := t.user('ciclos');
BEGIN
  PERFORM t.pay(u, 'edu_trimestral', 'o1', 's1');
  FOR d IN 1..95 LOOP
    PERFORM t.pass(u, interval '1 day');
    PERFORM public.ensure_monthly_credits(u);
  END LOOP;
  PERFORM t.eq((SELECT count(*)::int FROM public.credit_transactions WHERE user_id = u AND amount > 0), 3, 'cotas no trimestre');
END $$;
DO $$ -- 4b. A mesma regra no calendário real, para contratações em cada dia de dois anos
DECLARE a date; e timestamptz; c date; n integer; m integer; d timestamptz;
BEGIN
  FOREACH m IN ARRAY ARRAY[1, 3, 12] LOOP
    FOR a IN SELECT x::date FROM generate_series('2027-01-01'::timestamptz, '2028-12-31', '1 day') x LOOP
      e := a::timestamptz + make_interval(months => m) + interval '13 hours';
      c := a; n := 1; d := e - interval '1 minute';
      WHILE public.monthly_cycle_due(c, e, d) LOOP c := (c + interval '1 month')::date; n := n + 1; END LOOP;
      PERFORM t.eq(n, m, format('período de %s mês(es) iniciado em %s', m, a));
    END LOOP;
  END LOOP;
END $$;
\echo ok 4 ciclos do trimestral e do anual

DO $$ -- 5. Renovação paga antes do vencimento não perde dias nem dobra a cota
DECLARE u uuid := t.user('adiantado'); e timestamptz;
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 's1');
  PERFORM t.pass(u, interval '25 days');
  e := (t.p(u)).subscription_renews_at;
  PERFORM t.eq(t.pay(u, 'mensal', 'o2', 's1'), 'renewed', 'renova adiantado');
  PERFORM t.eq((t.p(u)).subscription_renews_at, e + interval '1 month', 'soma ao período');
  FOR i IN 1..34 LOOP PERFORM t.pass(u, interval '1 day'); PERFORM public.ensure_monthly_credits(u); END LOOP;
  PERFORM t.eq((SELECT count(*)::int FROM public.credit_transactions WHERE user_id = u AND amount > 0), 2, '2 pagamentos, 2 cotas');
END $$;
\echo ok 5 pagamento adiantado

DO $$ -- 6. Upgrade EDU → PRO: na hora, cota cheia; assinatura antiga não atrapalha
DECLARE u uuid := t.user('upgrade'); j jsonb;
BEGIN
  PERFORM t.pay(u, 'edu_mensal', 'o1', 'sEDU');
  PERFORM public.consume_credits(u, 900);
  PERFORM t.pass(u, interval '10 days');
  j := public.apply_subscription_payment(u, 'mensal', 'up' || u, 'sPRO', 'cus', 'purchase_approved');
  PERFORM t.eq(j->>'outcome', 'upgraded', 'upgrade');
  PERFORM t.eq(j->>'other_subscription', 'sEDU', 'avisa que a EDU segue ativa na Cakto');
  PERFORM t.eq((t.p(u)).plan, 'mensal', 'plano novo');
  PERFORM t.eq((t.p(u)).credits_monthly, 2000, 'cota do PRO na hora');
  PERFORM t.eq(public.subscription_role(u, 'sEDU'), 'none', 'falha de cobrança da antiga não é da atual');
  PERFORM t.eq(public.apply_subscription_cancel(u, 'sEDU', 'edu_mensal'), 'none', 'cancelar a antiga não mexe na nova');
  PERFORM t.eq((t.p(u)).subscription_status, 'active', 'PRO segue ativo');
  PERFORM t.eq(public.apply_subscription_pause(u, 'sEDU', 'edu_mensal', true), 'none', 'pausar a antiga não mexe na nova');
  -- Reembolso do pedido antigo depois do upgrade.
  PERFORM t.eq(public.apply_order_refund(u, 'o1' || u)->>'scope', 'superseded', 'reembolso do EDU substituído');
  PERFORM t.eq((t.p(u)).credits_monthly, 2000, 'PRO intacto');
  -- Antiga esquecida renovando: não rebaixa, vai para a fila.
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o9', 'sEDU'), 'scheduled', 'cobrança da antiga não rebaixa');
  PERFORM t.eq((t.p(u)).plan, 'mensal', 'continua PRO');
END $$;
\echo ok 6 upgrade

DO $$ -- 7. Downgrade PRO → EDU: começa no fim do período pago
DECLARE u uuid := t.user('downgrade'); e timestamptz; j jsonb;
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 'sPRO');
  PERFORM t.pass(u, interval '10 days');
  PERFORM public.consume_credits(u, 1000);
  e := (t.p(u)).subscription_renews_at;
  j := public.apply_subscription_payment(u, 'edu_mensal', 'down' || u, 'sEDU', 'cus', 'purchase_approved');
  PERFORM t.eq(j->>'outcome', 'scheduled', 'agenda');
  PERFORM t.eq((t.p(u)).plan, 'mensal', 'PRO até o fim');
  PERFORM t.eq((t.p(u)).credits_monthly, 1000, 'saldo intacto');
  PERFORM t.eq(((t.p(u)).scheduled_plan->>'starts_at')::timestamptz, e, 'começa no fim do período');
  PERFORM t.eq(public.apply_subscription_cancel(u, 'sPRO', 'mensal'), 'current', 'cancela o PRO');
  PERFORM t.eq((public.can_user_generate(u, 1000)->>'allowed')::boolean, true, 'cancelado, ainda usa o PRO');
  PERFORM t.pass(u, e - now() + interval '2 days');
  -- Antes de gravar, a leitura já reflete a troca.
  PERFORM t.eq(public.can_user_generate(u, 1000)->>'plan', 'edu_mensal', 'leitura já é EDU');
  PERFORM t.eq(public.owner_hosting_active(u), true, 'apresentações seguem no ar na virada');
  PERFORM t.eq((public.can_user_generate(u, 1001)->>'allowed')::boolean, false, 'sem sobra do PRO');
  PERFORM t.eq((public.consume_credits(u, 100)->>'ok')::boolean, true, 'gasta no EDU');
  PERFORM t.eq((t.p(u)).plan, 'edu_mensal', 'gravou a troca');
  PERFORM t.eq((t.p(u)).credits_monthly, 900, 'cota do EDU');
  PERFORM t.ok((t.p(u)).scheduled_plan IS NULL, 'fila vazia');
  PERFORM t.eq((t.p(u)).cakto_subscription_id, 'sEDU', 'assinatura nova');
  PERFORM t.pass(u, interval '28 days');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'r1', 'sEDU'), 'renewed', 'EDU renova');
  PERFORM t.eq((t.p(u)).credits_monthly, 1000, 'cota do EDU na renovação');
END $$;
DO $$ -- 7b. Esqueceu de cancelar o PRO: o EDU pago continua na fila, sem perder tempo
DECLARE u uuid := t.user('esqueceu');
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 'sPRO');
  PERFORM t.pass(u, interval '10 days');
  PERFORM t.pay(u, 'edu_mensal', 'd1', 'sEDU');
  PERFORM t.pass(u, interval '19 days');
  PERFORM t.eq(t.pay(u, 'mensal', 'r1', 'sPRO'), 'renewed', 'PRO renova');
  PERFORM t.eq(((t.p(u)).scheduled_plan->>'starts_at')::timestamptz, (t.p(u)).subscription_renews_at, 'fila anda junto');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'd2', 'sEDU'), 'scheduled', 'segunda cobrança do EDU soma na fila');
  PERFORM t.ok(((t.p(u)).scheduled_plan->>'renews_at')::timestamptz > (t.p(u)).subscription_renews_at + interval '55 days', 'dois meses de EDU na fila');
  -- Varredura do despachante aplica a troca de quem não entrou no app.
  PERFORM t.pass(u, (t.p(u)).subscription_renews_at - now() + interval '1 hour');
  DELETE FROM public.maintenance_runs WHERE task = 'presentation_hosting';
  PERFORM public.run_presentation_hosting_if_due();
  PERFORM t.eq((t.p(u)).plan, 'edu_mensal', 'varredura aplicou');
END $$;
DO $$ -- 7c. Desistir do plano agendado
DECLARE u uuid := t.user('desiste');
BEGIN
  PERFORM t.pay(u, 'anual', 'o1', 'sPRO');
  PERFORM t.eq(t.pay(u, 'mensal', 'm1', 'sM'), 'scheduled', 'PRO mensal durante o anual não encurta o anual');
  PERFORM t.eq(public.apply_subscription_cancel(u, 'sM', 'mensal'), 'scheduled', 'cancela só o agendado');
  PERFORM t.eq((t.p(u)).subscription_status, 'active', 'anual segue ativo');
  PERFORM t.eq(public.apply_order_refund(u, 'm1' || u)->>'scope', 'scheduled', 'reembolsa o agendado');
  PERFORM t.ok((t.p(u)).scheduled_plan IS NULL, 'fila vazia');
  PERFORM t.eq((t.p(u)).credits_monthly, 2000, 'cota do anual intacta');
END $$;
DO $$ -- 7d. PRO mensal → PRO anual: vale na hora
DECLARE u uuid := t.user('ciclo');
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 's1');
  PERFORM t.pass(u, interval '15 days');
  PERFORM t.eq(t.pay(u, 'anual', 'o2', 's2'), 'changed', 'troca de período');
  PERFORM t.eq((t.p(u)).plan, 'anual', 'anual');
  PERFORM t.ok((t.p(u)).subscription_renews_at > now() + interval '360 days', 'um ano');
END $$;
\echo ok 7 downgrade e troca de período

DO $$ -- 8. Cancelamento: acesso até o fim, depois só o bônus
DECLARE u uuid := t.user('cancela');
BEGIN
  PERFORM t.pay(u, 'edu_trimestral', 'o1', 's1');
  PERFORM public.apply_single_purchase(u, 'av' || u);
  PERFORM t.eq((t.p(u)).plan, 'edu_trimestral', 'avulso não mexe no plano');
  PERFORM t.eq(public.apply_subscription_cancel(u, 's1', 'edu_trimestral'), 'current', 'cancela');
  PERFORM t.pass(u, interval '35 days');
  PERFORM t.eq((public.can_user_generate(u, 1500)->>'allowed')::boolean, true, 'segundo mês pago ainda recebe cota');
  PERFORM t.pass(u, interval '60 days');
  PERFORM t.eq(public.can_user_generate(u, 400)->>'reason', 'bonus_only', 'encerrada: só o bônus');
  PERFORM t.eq(public.can_user_generate(u, 501)->>'reason', 'subscription_canceled', 'cota não vale mais');
  PERFORM t.eq((public.consume_credits(u, 501)->>'ok')::boolean, false, 'débito concorda');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o2', 's2'), 'activated', 'volta a assinar');
  PERFORM t.eq((t.p(u)).credits_bonus, 500, 'bônus continua');
END $$;
\echo ok 8 cancelamento

DO $$ -- 9. Falha de pagamento: sem pagamento não há cota nova; pagamento atrasado reativa
DECLARE u uuid := t.user('falha');
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 's1');
  PERFORM public.consume_credits(u, 1999);
  PERFORM t.pass(u, interval '32 days');
  PERFORM public.ensure_monthly_credits(u);
  PERFORM t.eq((t.p(u)).credits_monthly, 1, 'sem pagamento, sem cota');
  PERFORM t.eq(public.can_user_generate(u, 1)->>'reason', 'subscription_expired', 'pausada');
  PERFORM t.eq(t.pay(u, 'mensal', 'o2', 's1'), 'renewed', 'pagou atrasado');
  PERFORM t.eq((t.p(u)).credits_monthly, 2000, 'cota cheia');
  PERFORM t.eq((t.p(u)).subscription_renews_at, now() + interval '1 month', 'conta do pagamento');
  PERFORM t.eq((public.can_user_generate(u, 2000)->>'allowed')::boolean, true, 'liberado');
END $$;
\echo ok 9 falha de pagamento

DO $$ -- 10. Reembolso
DECLARE u uuid := t.user('reembolso');
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 's1');
  PERFORM public.apply_single_purchase(u, 'av' || u);
  PERFORM t.eq(public.apply_order_refund(u, 'av' || u)->>'scope', 'single', 'avulso');
  PERFORM t.eq((t.p(u)).credits_bonus, 0, 'retira os 500');
  PERFORM t.eq((t.p(u)).credits_monthly, 2000, 'assinatura intacta');
  PERFORM t.eq(public.apply_order_refund(u, 'av' || u)->>'scope', 'already', 'chargeback depois do refund não repete');
  PERFORM public.apply_single_purchase(u, 'av2' || u);
  PERFORM t.eq(public.apply_order_refund(u, 'o1' || u, 'mensal', 's1')->>'scope', 'subscription', 'assinatura');
  PERFORM t.eq((t.p(u)).plan, 'free', 'plano encerrado');
  PERFORM t.eq((t.p(u)).credits_monthly, 0, 'cota zerada');
  PERFORM t.eq((t.p(u)).credits_bonus, 500, 'bônus de outra compra fica');
  PERFORM t.eq(public.apply_order_refund(u, 'desconhecido')->>'scope', 'review', 'pedido desconhecido vai para revisão');
END $$;
DO $$ -- 10b. Reembolso do PRO com um EDU já pago na fila: o EDU começa na hora
DECLARE u uuid := t.user('reembolso-fila');
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 'sPRO');
  PERFORM t.pay(u, 'edu_mensal', 'o2', 'sEDU');
  PERFORM t.eq(public.apply_order_refund(u, 'o1' || u)->>'scope', 'subscription', 'reembolsa o PRO');
  PERFORM t.eq((t.p(u)).plan, 'edu_mensal', 'EDU começa');
  PERFORM t.eq((t.p(u)).credits_monthly, 1000, 'com a cota do EDU');
  PERFORM t.eq((t.p(u)).subscription_renews_at::date, (now() + interval '1 month')::date, 'mês inteiro');
END $$;
DO $$ -- 10c. Imagens que sobraram na cota da apresentação param junto com ela
DECLARE u uuid := t.user('reembolso-imagem'); d uuid := gen_random_uuid();
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 's1');
  INSERT INTO public.presentations(id, user_id, title, slug) VALUES (d, u, 'Deck', 'img-' || d);
  INSERT INTO public.presentation_asset_quotas(presentation_id, user_id, ai_planned, photo_planned) VALUES (d, u, 5, 5);
  PERFORM t.eq((public.consume_presentation_asset(d, u, 'ai')->>'remaining')::int, 4, 'no ar, usa a cota');
  PERFORM public.apply_order_refund(u, 'o1' || u);
  PERFORM t.eq(public.consume_presentation_asset(d, u, 'ai')->>'reason', 'presentation_offline', 'fora do ar, não usa');
  PERFORM t.eq(public.consume_presentation_asset(d, u, 'photo')->>'reason', 'presentation_offline', 'nem as fotos');
END $$;
\echo ok 10 reembolso

DO $$ -- 11. Avulso
DECLARE u uuid := t.user('avulso');
BEGIN
  PERFORM t.eq(public.apply_single_purchase(u, 'a1' || u)->>'outcome', 'credited', 'credita');
  PERFORM t.eq(public.apply_single_purchase(u, 'a1' || u)->>'outcome', 'duplicate', 'não repete');
  PERFORM t.eq(public.apply_single_purchase(u, 'a2' || u)->>'outcome', 'credited', 'outra compra soma');
  PERFORM t.eq((t.p(u)).credits_bonus, 1000, '2 x 500');
  PERFORM t.eq((t.p(u)).plan, 'single', 'plano avulso');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o1', 's1'), 'activated', 'assina depois');
  PERFORM t.eq((public.can_user_generate(u, 2000)->>'allowed')::boolean, true, 'cota + bônus');
  PERFORM public.consume_credits(u, 1200);
  PERFORM t.eq((t.p(u)).credits_bonus, 800, 'usa a cota primeiro, bônus depois');
END $$;
DO $$ -- 11b. Avulso sem saldo: a edição com IA segue enquanto houver apresentação no ar
DECLARE u uuid := t.user('avulso-fim');
BEGIN
  PERFORM public.apply_single_purchase(u, 'a1' || u);
  INSERT INTO public.presentations(user_id, title, slug) VALUES (u, 'Deck', 'avulso-' || u);
  PERFORM public.consume_credits(u, 500);
  PERFORM t.eq((public.can_user_generate(u, 0)->>'allowed')::boolean, true, 'saldo zero, deck no ar: edita');
  PERFORM t.eq((public.can_user_generate(u, 1)->>'allowed')::boolean, false, 'mas não gera');
  PERFORM t.pass(u, interval '95 days');
  PERFORM t.eq((public.can_user_generate(u, 0)->>'allowed')::boolean, false, '3 meses depois: ferramentas desligadas');
END $$;
DO $$ -- 11c. Avulso reembolsado: sem plano e sem ferramentas; com outra compra, continua
DECLARE u uuid := t.user('avulso-ref');
BEGIN
  PERFORM public.apply_single_purchase(u, 'a1' || u);
  PERFORM public.apply_single_purchase(u, 'a2' || u);
  PERFORM public.apply_order_refund(u, 'a1' || u);
  PERFORM t.eq((t.p(u)).plan, 'single', 'ainda tem a outra compra');
  PERFORM t.eq((t.p(u)).credits_bonus, 500, 'com os créditos dela');
  PERFORM public.apply_order_refund(u, 'a2' || u);
  PERFORM t.eq((t.p(u)).plan, 'free', 'sem compra nenhuma');
  PERFORM t.eq(public.can_user_generate(u, 0)->>'reason', 'no_plan', 'ferramentas desligadas');
END $$;
\echo ok 11 avulso

DO $$ -- 12. Enterprise
DECLARE a uuid := t.user('equipe'); u uuid := t.user('escola'); j jsonb; e text;
BEGIN
  SELECT email INTO e FROM auth.users WHERE id = u;
  PERFORM t.pay(u, 'edu_mensal', 'o1', 'sEDU');
  PERFORM set_config('request.jwt.claim.sub', u::text, true);
  BEGIN
    PERFORM public.admin_save_enterprise_contract(e, 'Escola', 1000000, now() + interval '1 year');
    RAISE EXCEPTION 'FALHOU: cliente ativou o próprio contrato';
  EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  INSERT INTO public.user_roles(user_id, role) VALUES (a, 'admin');
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  j := public.admin_save_enterprise_contract(upper(e), 'Escola Modelo', 20000, now() + interval '6 months', 'obs');
  PERFORM t.eq(j->>'replaced_subscription', 'sEDU', 'avisa da assinatura antiga');
  PERFORM t.eq((t.p(u)).plan, 'enterprise', 'plano');
  PERFORM t.eq((public.can_user_generate(u, 20000)->>'allowed')::boolean, true, 'cota do contrato');
  PERFORM public.consume_credits(u, 5000);
  PERFORM public.admin_save_enterprise_contract(e, 'Escola Modelo', 30000, now() + interval '6 months');
  PERFORM t.eq((t.p(u)).credits_monthly, 25000, 'aumento entra no ciclo atual');
  PERFORM t.eq((SELECT count(*)::int FROM public.enterprise_contracts WHERE user_id = u), 1, 'um contrato');
  PERFORM t.pass(u, interval '33 days');
  PERFORM public.ensure_monthly_credits(u);
  PERFORM t.eq((t.p(u)).credits_monthly, 30000, 'renova a cada mês pelo contrato');
  PERFORM t.eq(t.pay(u, 'edu_mensal', 'o2', 'sEDU'), 'scheduled', 'cobrança esquecida não rebaixa o contrato');
  PERFORM t.eq((SELECT status FROM public.admin_list_enterprise_contracts() WHERE user_id = u), 'active', 'lista');
  PERFORM public.admin_end_enterprise_contract((SELECT id FROM public.enterprise_contracts WHERE user_id = u));
  PERFORM t.eq((t.p(u)).plan, 'edu_mensal', 'encerrado: o EDU pago começa');
END $$;
\echo ok 12 enterprise

DO $$ -- 12b. Enterprise pago por link (ofertas do antigo MAX)
DECLARE a uuid := t.user('equipe2'); u uuid := t.user('escola-link'); c uuid := t.user('escola-contrato'); j jsonb; e text;
BEGIN
  -- Do EDU para o link: vale na hora e avisa da assinatura antiga.
  PERFORM t.pay(u, 'edu_mensal', 'o1', 'sEDU');
  j := public.apply_subscription_payment(u, 'max_mensal', 'o2' || u, 'sMAX', 'cus', 'subscription_created');
  PERFORM t.eq(j->>'outcome', 'upgraded', 'ativa na hora');
  PERFORM t.eq(j->>'other_subscription', 'sEDU', 'avisa da assinatura antiga');
  PERFORM t.eq(t.pay(u, 'max_mensal', 'o2', 'sMAX'), 'duplicate', 'segundo evento do mesmo pagamento');
  PERFORM t.eq((t.p(u)).credits_monthly, 8500, 'cota uma vez só');
  PERFORM t.eq(public.subscription_role(u, 'sMAX'), 'current', 'alertas de cobrança valem para ela');
  PERFORM t.eq(public.subscription_role(u, 'sEDU'), 'none', 'os da antiga, não');
  -- Renovação, cancelamento, retorno e reembolso.
  PERFORM public.consume_credits(u, 8000);
  PERFORM t.pass(u, interval '31 days');
  PERFORM t.eq((public.can_user_generate(u, 100)->>'allowed')::boolean, false, 'venceu sem pagar: bloqueia');
  PERFORM t.eq(t.pay(u, 'max_mensal', 'o3', 'sMAX'), 'renewed', 'renova');
  PERFORM t.eq((t.p(u)).credits_monthly, 8500, 'cota cheia, sem acumular');
  PERFORM t.eq(t.pay(u, 'mensal', 'o4', 'sPRO'), 'scheduled', 'descer para o PRO espera o período');
  PERFORM t.eq(public.apply_subscription_cancel(u, 'sMAX', 'max_mensal'), 'current', 'cancela');
  PERFORM t.eq((public.can_user_generate(u, 8500)->>'allowed')::boolean, true, 'cancelada vale até o fim');
  PERFORM t.eq(public.apply_order_refund(u, 'o3' || u)->>'scope', 'subscription', 'reembolso encerra');
  PERFORM t.eq((t.p(u)).plan, 'mensal', 'o PRO pago começa');
  PERFORM t.eq((t.p(u)).credits_monthly, 2000, 'só com a cota do PRO');

  -- Conta com contrato vigente: o pagamento pelo link não troca a cota negociada.
  SELECT email INTO e FROM auth.users WHERE id = c;
  INSERT INTO public.user_roles(user_id, role) VALUES (a, 'admin');
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  PERFORM public.admin_save_enterprise_contract(e, 'Escola', 20000, now() + interval '15 days');
  j := public.apply_subscription_payment(c, 'max_anual', 'c1' || c, 'sMAX2', 'cus', 'subscription_created');
  PERFORM t.eq(j->>'outcome', 'scheduled', 'entra na fila');
  PERFORM t.eq(j->>'previous_plan', 'enterprise', 'a equipe é avisada');
  PERFORM t.eq((t.p(c)).credits_monthly, 20000, 'contrato intacto');
  PERFORM t.pass(c, interval '16 days');
  PERFORM public.ensure_monthly_credits(c);
  PERFORM t.eq((t.p(c)).plan, 'max_anual', 'começa quando o contrato termina');
  PERFORM t.eq((t.p(c)).credits_monthly, 8500, 'com a cota do link');
  -- Na direção contrária, o contrato novo avisa que há assinatura a cancelar.
  j := public.admin_save_enterprise_contract(e, 'Escola', 30000, now() + interval '6 months');
  PERFORM t.eq(j->>'replaced_subscription', 'sMAX2', 'assinatura a cancelar');
END $$;
\echo ok 12b enterprise por link

DO $$ -- 13. O cliente não altera a cobrança nem chama as funções do servidor
DECLARE u uuid := t.user('cliente'); f text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', u::text, true);
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  SET LOCAL ROLE authenticated;
  FOREACH f IN ARRAY ARRAY[
    'UPDATE public.profiles SET plan = ''anual'' WHERE id = auth.uid()',
    'UPDATE public.profiles SET credits_monthly_quota = 99999 WHERE id = auth.uid()',
    'UPDATE public.profiles SET scheduled_plan = ''{}'' WHERE id = auth.uid()',
    'SELECT public.apply_subscription_payment(auth.uid(), ''anual'', ''x'')',
    'SELECT public.apply_single_purchase(auth.uid(), ''x'')',
    'SELECT public.end_current_plan(auth.uid())',
    'SELECT public.admin_list_enterprise_contracts()',
    'INSERT INTO public.plan_payments(user_id, order_key, plan, outcome) VALUES (auth.uid(), ''x'', ''anual'', ''activated'')',
    'INSERT INTO public.enterprise_contracts(user_id, organization, monthly_credits, ends_at) VALUES (auth.uid(), ''x'', 1000, now())'
  ] LOOP
    BEGIN
      EXECUTE f;
      RAISE EXCEPTION 'FALHOU: o cliente conseguiu executar %', f;
    EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  END LOOP;
  RESET ROLE;
END $$;
\echo ok 13 permissões

DO $$ -- 14. Alerta de cobrança antigo não tira do ar o plano novo
DECLARE u uuid := t.user('alerta');
BEGIN
  PERFORM t.pay(u, 'mensal', 'o1', 's1');
  PERFORM t.pay(u, 'edu_mensal', 'o2', 's2');
  PERFORM t.pass(u, interval '1 month');
  INSERT INTO public.billing_profiles(user_id, billing_alert, billing_alert_at) VALUES (u, 'renewal_refused', now());
  PERFORM t.eq(public.subscription_role(u, 's1'), 'none', 'a recusa é da assinatura que terminou');
  PERFORM t.eq((t.p(u)).plan, 'edu_mensal', 'trocou');
  PERFORM t.eq(public.owner_hosting_active(u), true, 'no ar');
  -- E-mails: o planejador roda com os planos novos.
  PERFORM t.ok(public.plan_lifecycle_emails() ? 'scheduled', 'planejador');
END $$;
\echo ok 14 alertas
\echo TODOS OS FLUXOS PASSARAM
