-- Planos EDU, PRO e Enterprise + cobrança idempotente (12/2026).
--
-- Tabela nova (fonte: supabase/functions/_shared/plans.ts):
--   • EDU  (edu_mensal, edu_trimestral, edu_anual): 1.000 créditos por ciclo mensal;
--   • PRO  (mensal, trimestral, anual):             2.000 créditos por ciclo mensal;
--   • Enterprise por contrato (enterprise): cota e prazo definidos na conta;
--   • Enterprise pago por link (max_mensal, max_trimestral, max_anual): 8.500
--     créditos por ciclo mensal. São as ofertas do antigo MAX na Cakto, que
--     saem do site e ficam para a equipe enviar às instituições.
--
-- Entrega de créditos: o webhook deixa de escrever em profiles passo a passo e
-- chama funções transacionais, que decidem tudo no banco com o perfil travado:
--   • plan_payments: um registro por pedido (order_key único). Dois eventos do
--     mesmo pagamento (purchase_approved + subscription_created) creditam uma
--     vez só;
--   • upgrade vale na hora; downgrade começa quando termina o período já pago
--     (profiles.scheduled_plan), sem perder tempo pago;
--   • cancelamento, pausa e reembolso só mexem na assinatura a que se referem:
--     cancelar a assinatura antiga depois de trocar de plano não derruba a nova;
--   • a cota mensal só renova sozinha dentro do período pago. No dia do
--     vencimento quem recarrega é o pagamento (antes recarregavam os dois).
--
-- Idempotente: pode ser aplicada de novo sem efeito colateral.

-- ─────────────────────────── 1. Colunas e tabelas ───────────────────────────
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS credits_monthly_quota integer,
  ADD COLUMN IF NOT EXISTS scheduled_plan jsonb;

COMMENT ON COLUMN public.profiles.credits_monthly_quota IS
  'Cota mensal do contrato Enterprise. NULL nos demais planos (a cota vem de plan_monthly_credits).';
COMMENT ON COLUMN public.profiles.scheduled_plan IS
  'Plano já pago que começa quando o período atual terminar: {plan, starts_at, renews_at, subscription_id, customer_id, status}.';

CREATE INDEX IF NOT EXISTS profiles_scheduled_plan_idx ON public.profiles (id) WHERE scheduled_plan IS NOT NULL;

-- Livro de pagamentos: o que cada pedido concedeu. A chave única por pedido é
-- a trava contra créditos duplicados.
CREATE TABLE IF NOT EXISTS public.plan_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  order_key text NOT NULL UNIQUE,
  plan text NOT NULL,
  subscription_id text,
  event_type text,
  outcome text NOT NULL CHECK (outcome IN
    ('activated', 'renewed', 'upgraded', 'changed', 'scheduled', 'credited', 'duplicate')),
  credits integer NOT NULL DEFAULT 0,
  period_start timestamptz,
  period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  refunded_at timestamptz
);
CREATE INDEX IF NOT EXISTS plan_payments_user_idx ON public.plan_payments (user_id, created_at DESC);
ALTER TABLE public.plan_payments ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.plan_payments FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.plan_payments TO service_role;
GRANT SELECT ON public.plan_payments TO authenticated;
DROP POLICY IF EXISTS plan_payments_staff_read ON public.plan_payments;
CREATE POLICY plan_payments_staff_read ON public.plan_payments FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'developer'));

-- Contratos corporativos. Só as funções admin_* escrevem.
CREATE TABLE IF NOT EXISTS public.enterprise_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  organization text NOT NULL,
  monthly_credits integer NOT NULL CHECK (monthly_credits BETWEEN 100 AND 1000000),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz
);
CREATE UNIQUE INDEX IF NOT EXISTS enterprise_contracts_active_user_idx
  ON public.enterprise_contracts (user_id) WHERE status = 'active';
ALTER TABLE public.enterprise_contracts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.enterprise_contracts FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.enterprise_contracts TO service_role;

-- Atendimento corporativo ("Fale conosco") separado do suporte comum.
ALTER TABLE public.support_conversations
  ADD COLUMN IF NOT EXISTS channel text NOT NULL DEFAULT 'support',
  ADD COLUMN IF NOT EXISTS enterprise_lead jsonb;
DO $do$
BEGIN
  ALTER TABLE public.support_conversations
    ADD CONSTRAINT support_conversations_channel_check CHECK (channel IN ('support', 'enterprise'));
EXCEPTION WHEN duplicate_object THEN NULL;
END
$do$;
CREATE INDEX IF NOT EXISTS support_conversations_enterprise_idx
  ON public.support_conversations (created_at DESC) WHERE channel = 'enterprise';

-- ─────────────────────────── 2. Regras dos planos ───────────────────────────
-- Cota mensal de tabela. O teste src/test/plansParity.test.ts confere estes
-- valores com os do código. O contrato Enterprise não tem valor de tabela.
CREATE OR REPLACE FUNCTION public.plan_monthly_credits(_plan text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN _plan IN ('edu_mensal','edu_trimestral','edu_anual') THEN 1000
    WHEN _plan IN ('mensal','trimestral','anual') THEN 2000
    WHEN _plan IN ('max_mensal','max_trimestral','max_anual') THEN 8500
    ELSE 0
  END
$$;

-- Créditos permanentes da compra avulsa.
CREATE OR REPLACE FUNCTION public.single_purchase_credits()
RETURNS integer LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $$ SELECT 500 $$;

-- Tamanho do plano: 0 = sem assinatura. Espelho de planRank (_shared/plans.ts).
CREATE OR REPLACE FUNCTION public.plan_rank(_plan text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN _plan IN ('edu_mensal','edu_trimestral','edu_anual') THEN 1
    WHEN _plan IN ('mensal','trimestral','anual') THEN 2
    WHEN _plan IN ('enterprise','max_mensal','max_trimestral','max_anual') THEN 3
    ELSE 0
  END
$$;

-- Meses de cada pagamento. NULL = não é assinatura cobrada pela Cakto (o
-- contrato Enterprise, por exemplo).
CREATE OR REPLACE FUNCTION public.plan_cycle_months(_plan text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN _plan IN ('edu_mensal','mensal','max_mensal') THEN 1
    WHEN _plan IN ('edu_trimestral','trimestral','max_trimestral') THEN 3
    WHEN _plan IN ('edu_anual','anual','max_anual') THEN 12
  END
$$;

-- Cota mensal da conta: a do contrato no Enterprise, a de tabela nos demais.
CREATE OR REPLACE FUNCTION public.profile_monthly_quota(_p public.profiles)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE WHEN _p.plan = 'enterprise' THEN GREATEST(COALESCE(_p.credits_monthly_quota, 0), 0)
              ELSE public.plan_monthly_credits(_p.plan) END
$$;

-- Assinatura que ainda dá direito à cota do plano. Espelho em TypeScript:
-- isSubscriptionCurrent (src/lib/entitlement.ts).
CREATE OR REPLACE FUNCTION public.subscription_is_current(_plan text, _status text, _renews_at timestamptz)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT public.plan_rank(_plan) > 0
     AND (
       (COALESCE(_status, 'active') IN ('active','trialing') AND (_renews_at IS NULL OR _renews_at > now()))
       OR (_status = 'canceled' AND _renews_at IS NOT NULL AND _renews_at > now())
     );
$$;

-- A cota renova sozinha 1 mês depois da âncora, só DENTRO do período pago
-- (folga de 5 dias para o corte do fim do mês). Espelho em TypeScript:
-- isMonthlyCycleDue (_shared/plans.ts).
CREATE OR REPLACE FUNCTION public.monthly_cycle_due(_anchor date, _renews_at timestamptz, _now timestamptz DEFAULT now())
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'public'
AS $$
  SELECT _anchor IS NULL OR (
    _anchor + interval '1 month' <= (_now AT TIME ZONE 'UTC')
    AND (_renews_at IS NULL OR _anchor + interval '1 month' + interval '5 days' <= (_renews_at AT TIME ZONE 'UTC'))
  );
$$;

-- ─────────────────────────── 3. Troca de plano agendada ───────────────────────────
-- Perfil como fica depois da troca agendada que já venceu (sem gravar). Quem
-- só lê usa esta função; quem escreve chama apply_due_plan_change.
CREATE OR REPLACE FUNCTION public.with_due_plan_change(_p public.profiles)
RETURNS public.profiles
LANGUAGE plpgsql
STABLE
SET search_path TO 'public'
AS $$
DECLARE
  _s jsonb := _p.scheduled_plan;
BEGIN
  IF _s IS NULL OR (_s->>'starts_at')::timestamptz > now() THEN
    RETURN _p;
  END IF;
  _p.plan := _s->>'plan';
  _p.subscription_status := COALESCE(_s->>'status', 'active');
  _p.subscription_period_start := (_s->>'starts_at')::timestamptz;
  _p.subscription_renews_at := (_s->>'renews_at')::timestamptz;
  _p.cakto_subscription_id := _s->>'subscription_id';
  _p.cakto_customer_id := COALESCE(_s->>'customer_id', _p.cakto_customer_id);
  _p.credits_monthly_quota := NULL;
  _p.credits_monthly := public.plan_monthly_credits(_p.plan);
  _p.credits_cycle_anchor := (_p.subscription_period_start AT TIME ZONE 'UTC')::date;
  _p.scheduled_plan := NULL;
  RETURN _p;
END;
$$;

CREATE OR REPLACE FUNCTION public.apply_due_plan_change(_uid uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _old public.profiles%ROWTYPE;
  _new public.profiles%ROWTYPE;
BEGIN
  SELECT * INTO _old FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF NOT FOUND OR _old.scheduled_plan IS NULL THEN RETURN false; END IF;
  _new := public.with_due_plan_change(_old);
  IF _new.scheduled_plan IS NOT NULL THEN RETURN false; END IF;

  UPDATE public.profiles
     SET plan = _new.plan,
         subscription_status = _new.subscription_status,
         subscription_period_start = _new.subscription_period_start,
         subscription_renews_at = _new.subscription_renews_at,
         cakto_subscription_id = _new.cakto_subscription_id,
         cakto_customer_id = _new.cakto_customer_id,
         credits_monthly_quota = NULL,
         credits_monthly = _new.credits_monthly,
         credits_cycle_anchor = _new.credits_cycle_anchor,
         scheduled_plan = NULL
   WHERE id = _uid;
  -- Alerta e próxima cobrança eram da assinatura que terminou.
  UPDATE public.billing_profiles SET billing_alert = NULL, billing_alert_at = NULL, next_payment_date = NULL, updated_at = now()
   WHERE user_id = _uid;
  INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
  VALUES (_uid, 'subscription_change', _new.credits_monthly, COALESCE(_new.credits_bonus, 0), _new.credits_monthly,
          jsonb_build_object('from', _old.plan, 'to', _new.plan));
  RETURN true;
END;
$$;

-- Renovação da cota no meio do período pago (trimestral, anual, Enterprise).
CREATE OR REPLACE FUNCTION public.ensure_monthly_credits(_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
  _alloc integer;
  _anchor date;
BEGIN
  PERFORM public.apply_due_plan_change(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  _alloc := public.profile_monthly_quota(_p);
  IF _alloc <= 0 THEN RETURN; END IF;
  IF NOT public.subscription_is_current(_p.plan, _p.subscription_status, _p.subscription_renews_at) THEN
    RETURN;
  END IF;
  IF NOT public.monthly_cycle_due(_p.credits_cycle_anchor, _p.subscription_renews_at) THEN
    RETURN;
  END IF;
  _anchor := COALESCE(_p.credits_cycle_anchor, (now() AT TIME ZONE 'UTC')::date);
  WHILE public.monthly_cycle_due(_anchor, _p.subscription_renews_at) LOOP
    _anchor := (_anchor + interval '1 month')::date;
  END LOOP;
  UPDATE public.profiles
     SET credits_monthly = _alloc, credits_cycle_anchor = _anchor
   WHERE id = _uid;
  INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
  VALUES (_uid, 'monthly_reset', _alloc, COALESCE(_p.credits_bonus, 0), _alloc,
          jsonb_build_object('cycle_start', _anchor));
END;
$$;

-- Espelho em TypeScript: decideEntitlement (src/lib/entitlement.ts).
CREATE OR REPLACE FUNCTION public.can_user_generate(_uid uuid, _credits_cost integer DEFAULT 0)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _profile public.profiles%ROWTYPE;
  _is_sub boolean;
  _current boolean;
  _cost integer := GREATEST(COALESCE(_credits_cost, 0), 0);
  _bonus integer;
  _monthly integer;
  _available integer;
BEGIN
  -- Clientes só consultam a própria conta; o service_role informa o _uid.
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    IF auth.uid() IS NULL THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'no_plan', 'plan', 'free');
    END IF;
    _uid := auth.uid();
  END IF;

  IF public.has_role(_uid, 'developer'::app_role) OR public.has_role(_uid, 'admin'::app_role) THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'dev', 'plan', 'dev');
  END IF;
  SELECT * INTO _profile FROM public.profiles WHERE id = _uid;
  -- Troca de plano agendada que já venceu conta como feita (só não é gravada aqui).
  _profile := public.with_due_plan_change(_profile);

  _is_sub := public.plan_rank(_profile.plan) > 0;
  _current := public.subscription_is_current(_profile.plan, _profile.subscription_status, _profile.subscription_renews_at);
  _bonus := GREATEST(COALESCE(_profile.credits_bonus, 0), 0);

  -- Assinatura vigente, inclusive cancelada dentro do período já pago.
  IF _is_sub AND _current THEN
    IF public.monthly_cycle_due(_profile.credits_cycle_anchor, _profile.subscription_renews_at) THEN
      _monthly := public.profile_monthly_quota(_profile);
    ELSE
      _monthly := GREATEST(COALESCE(_profile.credits_monthly, 0), 0);
    END IF;
    _available := _bonus + _monthly;

    IF _available >= _cost THEN
      RETURN jsonb_build_object('allowed', true, 'reason', 'subscription', 'plan', _profile.plan,
        'credits', _available, 'credits_bonus', _bonus, 'credits_monthly', _monthly,
        'access_until', CASE WHEN _profile.subscription_status = 'canceled' THEN _profile.subscription_renews_at END);
    END IF;
    RETURN jsonb_build_object('allowed', false, 'reason', 'insufficient_credits', 'plan', _profile.plan,
      'credits', _available, 'required', _cost);
  END IF;

  IF _profile.plan = 'single' THEN
    _monthly := GREATEST(COALESCE(_profile.credits_monthly, 0), 0);
    _available := _bonus + _monthly;
    -- Sem saldo, as ferramentas sem custo (edição com IA) acompanham as
    -- apresentações que a compra ainda mantém no ar.
    IF _available >= _cost AND (_available > 0 OR EXISTS (
      SELECT 1 FROM public.presentations pr
       WHERE pr.user_id = _uid AND pr.deleted_at IS NULL AND pr.hosting_expires_at > now()
    )) THEN
      RETURN jsonb_build_object('allowed', true, 'reason', 'single', 'plan', 'single',
        'credits', _available, 'credits_bonus', _bonus, 'credits_monthly', _monthly);
    END IF;
    RETURN jsonb_build_object('allowed', false, 'reason', 'insufficient_credits', 'plan', 'single',
      'credits', _available, 'required', _cost);
  END IF;

  -- Sem assinatura vigente: o bônus é permanente e continua valendo.
  IF _bonus > 0 AND _bonus >= _cost THEN
    RETURN jsonb_build_object('allowed', true, 'reason', 'bonus_only', 'plan', COALESCE(_profile.plan, 'free'),
      'credits', _bonus, 'credits_bonus', _bonus, 'credits_monthly', 0);
  END IF;

  IF _is_sub THEN
    IF _profile.subscription_status = 'canceled' THEN
      RETURN jsonb_build_object('allowed', false, 'reason', 'subscription_canceled', 'plan', _profile.plan,
        'credits', _bonus, 'required', _cost);
    END IF;
    RETURN jsonb_build_object('allowed', false, 'reason', 'subscription_expired', 'plan', _profile.plan,
      'expired_at', _profile.subscription_renews_at, 'credits', _bonus, 'required', _cost);
  END IF;

  IF _bonus > 0 THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'insufficient_credits', 'plan', COALESCE(_profile.plan, 'free'),
      'credits', _bonus, 'required', _cost);
  END IF;

  RETURN jsonb_build_object('allowed', false, 'reason', 'no_plan', 'plan', COALESCE(_profile.plan, 'free'),
    'credits', _bonus);
END; $function$;

-- ─────────────────────────── 4. Pagamentos (webhook) ───────────────────────────
-- A que assinatura um evento se refere: 'current', 'scheduled' ou 'none'. Sem
-- id de um dos lados, vale o plano.
CREATE OR REPLACE FUNCTION public.subscription_role_of(_p public.profiles, _subscription_id text, _plan text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path TO 'public'
AS $$
  SELECT CASE
    WHEN public.plan_cycle_months(_p.plan) IS NOT NULL AND (
      (_subscription_id IS NOT NULL AND _p.cakto_subscription_id = _subscription_id)
      OR ((_subscription_id IS NULL OR _p.cakto_subscription_id IS NULL) AND (_plan IS NULL OR _plan = _p.plan))
    ) THEN 'current'
    WHEN _p.scheduled_plan IS NOT NULL AND (
      (_subscription_id IS NOT NULL AND _p.scheduled_plan->>'subscription_id' = _subscription_id)
      OR ((_subscription_id IS NULL OR _p.scheduled_plan->>'subscription_id' IS NULL)
          AND (_plan IS NULL OR _plan = _p.scheduled_plan->>'plan'))
    ) THEN 'scheduled'
    ELSE 'none'
  END
$$;

-- Para o webhook: um alerta de cobrança só vale para a assinatura atual.
CREATE OR REPLACE FUNCTION public.subscription_role(_uid uuid, _subscription_id text, _plan text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
BEGIN
  PERFORM public.apply_due_plan_change(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;
  RETURN public.subscription_role_of(_p, _subscription_id, _plan);
END;
$$;

-- Pagamento de assinatura (contratação, renovação, upgrade ou downgrade).
--
-- outcome:
--   activated  primeira assinatura, ou volta depois de encerrada
--   renewed    novo período da mesma assinatura, com cota cheia
--   upgraded   plano maior: vale na hora, com a cota cheia do plano novo
--   changed    mesmo plano em outro período ou outra assinatura: vale na hora
--   scheduled  plano menor (ou período que terminaria antes do já pago):
--              começa quando o período atual terminar; nenhum crédito agora
--   duplicate  outro evento do mesmo pagamento: nada muda
CREATE OR REPLACE FUNCTION public.apply_subscription_payment(
  _uid uuid,
  _plan text,
  _order_key text,
  _subscription_id text DEFAULT NULL,
  _customer_id text DEFAULT NULL,
  _event text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
  _months integer := public.plan_cycle_months(_plan);
  _quota integer := public.plan_monthly_credits(_plan);
  _role text;
  _current boolean;
  _duplicate boolean;
  _outcome text;
  _starts timestamptz;
  _ends timestamptz;
  _s jsonb;
  _paid_at timestamptz;
BEGIN
  IF _months IS NULL OR _quota <= 0 THEN
    RAISE EXCEPTION 'Plano sem assinatura: %', _plan USING ERRCODE = '22023';
  END IF;
  IF COALESCE(trim(_order_key), '') = '' THEN
    RAISE EXCEPTION 'Pagamento sem identificação do pedido.' USING ERRCODE = '22023';
  END IF;

  -- Trava a conta: duas entregas simultâneas do mesmo pagamento entram em fila.
  PERFORM 1 FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Perfil não encontrado.' USING ERRCODE = 'P0002'; END IF;

  SELECT created_at INTO _paid_at FROM public.plan_payments WHERE order_key = _order_key;
  IF _paid_at IS NOT NULL THEN
    -- Uma renovação que repita o id do pedido original, semanas depois, é
    -- outra cobrança: recebe chave própria em vez de ser descartada.
    IF _paid_at < now() - interval '20 days' AND COALESCE(_event, '') ~* 'renew|recovered' THEN
      _order_key := _order_key || ':' || to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM');
    END IF;
    IF EXISTS (SELECT 1 FROM public.plan_payments WHERE order_key = _order_key) THEN
      RETURN jsonb_build_object('outcome', 'duplicate', 'credits', 0);
    END IF;
  END IF;
  PERFORM public.apply_due_plan_change(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;

  -- Mesmo pagamento com outro identificador (a Cakto manda mais de um evento
  -- por cobrança): mesma assinatura e plano, poucos dias depois. Uma
  -- renovação de verdade fica a pelo menos um mês da anterior.
  SELECT EXISTS (
    SELECT 1 FROM public.plan_payments pp
     WHERE pp.user_id = _uid AND pp.plan = _plan AND pp.refunded_at IS NULL AND pp.outcome <> 'duplicate'
       AND CASE WHEN _subscription_id IS NOT NULL AND pp.subscription_id IS NOT NULL
                THEN pp.subscription_id = _subscription_id AND pp.created_at > now() - interval '7 days'
                ELSE pp.created_at > now() - interval '24 hours' END
  ) INTO _duplicate;
  IF _duplicate THEN
    INSERT INTO public.plan_payments(user_id, order_key, plan, subscription_id, event_type, outcome)
    VALUES (_uid, _order_key, _plan, _subscription_id, _event, 'duplicate');
    RETURN jsonb_build_object('outcome', 'duplicate', 'credits', 0);
  END IF;

  _role := public.subscription_role_of(_p, _subscription_id, _plan);
  _current := public.subscription_is_current(_p.plan, _p.subscription_status, _p.subscription_renews_at);
  _s := _p.scheduled_plan;

  -- ── Não vale agora: entra na fila, depois do período já pago ──
  IF _role = 'scheduled' OR (
       _role = 'none' AND _current AND _p.subscription_renews_at IS NOT NULL
       AND (public.plan_rank(_plan) < public.plan_rank(_p.plan)
            OR (public.plan_rank(_plan) = public.plan_rank(_p.plan)
                -- O contrato vigente tem cota negociada: um pagamento pelo link
                -- nunca o substitui antes do fim.
                AND (_p.plan = 'enterprise' OR now() + make_interval(months => _months) <= _p.subscription_renews_at)))
     ) THEN
    IF _s IS NULL THEN
      _starts := _p.subscription_renews_at;
      _s := jsonb_build_object('plan', _plan, 'starts_at', _starts);
    ELSE
      -- Já havia um plano pago na fila: o tempo soma, no maior dos dois planos.
      _starts := (_s->>'renews_at')::timestamptz;
      IF public.plan_rank(_plan) > public.plan_rank(_s->>'plan') THEN
        _s := _s || jsonb_build_object('plan', _plan);
      END IF;
    END IF;
    _ends := _starts + make_interval(months => _months);
    _s := _s || jsonb_build_object('renews_at', _ends, 'subscription_id', _subscription_id,
                                   'customer_id', _customer_id, 'status', 'active');
    UPDATE public.profiles SET scheduled_plan = _s WHERE id = _uid;
    INSERT INTO public.plan_payments(user_id, order_key, plan, subscription_id, event_type, outcome, period_start, period_end)
    VALUES (_uid, _order_key, _plan, _subscription_id, _event, 'scheduled', _starts, _ends);
    RETURN jsonb_build_object('outcome', 'scheduled', 'credits', 0, 'plan', _plan, 'previous_plan', _p.plan,
      'starts_at', _s->>'starts_at', 'renews_at', _ends,
      -- A assinatura atual continua renovando na Cakto até ser cancelada.
      'other_subscription', CASE WHEN COALESCE(_p.subscription_status, 'active') <> 'canceled' THEN _p.cakto_subscription_id END);
  END IF;

  -- ── Vale agora ──
  _outcome := CASE
    WHEN _role = 'current' AND _p.plan = _plan THEN 'renewed'
    WHEN NOT _current THEN 'activated'
    WHEN public.plan_rank(_plan) > public.plan_rank(_p.plan) THEN 'upgraded'
    ELSE 'changed'
  END;
  -- Renovação paga antes do vencimento soma ao período: nenhum dia se perde.
  _starts := CASE WHEN _outcome = 'renewed' AND _current THEN GREATEST(COALESCE(_p.subscription_renews_at, now()), now())
                  ELSE now() END;
  _ends := _starts + make_interval(months => _months);

  -- Um plano na fila continua pago: passa a começar no novo fim.
  IF _s IS NOT NULL THEN
    _s := _s || jsonb_build_object('starts_at', _ends,
      'renews_at', _ends + ((_s->>'renews_at')::timestamptz - (_s->>'starts_at')::timestamptz));
  END IF;

  UPDATE public.profiles
     SET plan = _plan,
         subscription_status = 'active',
         subscription_period_start = now(),
         subscription_renews_at = _ends,
         cakto_subscription_id = COALESCE(_subscription_id, CASE WHEN _role = 'current' THEN cakto_subscription_id END),
         cakto_customer_id = COALESCE(_customer_id, cakto_customer_id),
         credits_monthly_quota = NULL,
         credits_monthly = _quota,
         credits_cycle_anchor = (_starts AT TIME ZONE 'UTC')::date,
         scheduled_plan = _s
   WHERE id = _uid;

  INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
  VALUES (_uid,
          CASE _outcome WHEN 'renewed' THEN 'subscription_renewal' WHEN 'upgraded' THEN 'subscription_upgrade' ELSE 'subscription_monthly' END,
          _quota, COALESCE(_p.credits_bonus, 0), _quota,
          jsonb_build_object('order_id', _order_key, 'plan', _plan, 'previous_plan', _p.plan));
  INSERT INTO public.plan_payments(user_id, order_key, plan, subscription_id, event_type, outcome, credits, period_start, period_end)
  VALUES (_uid, _order_key, _plan, _subscription_id, _event, _outcome, _quota, _starts, _ends);

  RETURN jsonb_build_object('outcome', _outcome, 'credits', _quota, 'plan', _plan, 'previous_plan', _p.plan,
    'renews_at', _ends,
    -- Assinatura substituída que segue ativa na Cakto: precisa ser cancelada lá.
    'other_subscription', CASE WHEN _role <> 'current' AND _current AND public.plan_cycle_months(_p.plan) IS NOT NULL
                                AND COALESCE(_p.subscription_status, 'active') <> 'canceled'
                               THEN _p.cakto_subscription_id END);
END;
$$;

-- Compra avulsa: créditos permanentes. Não mexe em assinatura vigente nem
-- pausada; sem assinatura, a conta passa ao plano avulso.
CREATE OR REPLACE FUNCTION public.apply_single_purchase(
  _uid uuid,
  _order_key text,
  _customer_id text DEFAULT NULL,
  _event text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
  _amount integer := public.single_purchase_credits();
  _keeps_plan boolean;
BEGIN
  IF COALESCE(trim(_order_key), '') = '' THEN
    RAISE EXCEPTION 'Pagamento sem identificação do pedido.' USING ERRCODE = '22023';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Perfil não encontrado.' USING ERRCODE = 'P0002'; END IF;
  IF EXISTS (SELECT 1 FROM public.plan_payments WHERE order_key = _order_key) THEN
    RETURN jsonb_build_object('outcome', 'duplicate', 'credits', 0);
  END IF;
  PERFORM public.apply_due_plan_change(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;

  _keeps_plan := public.plan_rank(_p.plan) > 0 AND (
    _p.subscription_status = 'paused'
    OR public.subscription_is_current(_p.plan, _p.subscription_status, _p.subscription_renews_at));
  IF NOT _keeps_plan THEN
    UPDATE public.profiles
       SET plan = 'single', subscription_status = NULL, cakto_subscription_id = NULL, credits_monthly_quota = NULL,
           cakto_customer_id = COALESCE(_customer_id, cakto_customer_id)
     WHERE id = _uid;
    -- A sobra da cota de uma assinatura encerrada não volta a valer com o avulso.
    IF COALESCE(_p.credits_monthly, 0) > 0 THEN
      PERFORM public.set_monthly_credits(_uid, 0, 'subscription_ended');
    END IF;
  END IF;

  PERFORM public.grant_bonus_credits(_uid, _amount, 'single_purchase');
  INSERT INTO public.plan_payments(user_id, order_key, plan, event_type, outcome, credits)
  VALUES (_uid, _order_key, 'single', _event, 'credited', _amount);
  -- Mantém todas as apresentações no ar por mais 3 meses e restaura as que saíram.
  PERFORM public.extend_presentations_hosting(_uid);
  RETURN jsonb_build_object('outcome', 'credited', 'credits', _amount, 'plan', 'single', 'previous_plan', _p.plan);
END;
$$;

-- Cancelamento: interrompe a renovação; o acesso segue até o fim do período
-- pago. Só vale para a assinatura citada no evento.
CREATE OR REPLACE FUNCTION public.apply_subscription_cancel(_uid uuid, _subscription_id text, _plan text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
  _role text;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = _uid FOR UPDATE;
  PERFORM public.apply_due_plan_change(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;
  IF NOT FOUND THEN RAISE EXCEPTION 'Perfil não encontrado.' USING ERRCODE = 'P0002'; END IF;
  _role := public.subscription_role_of(_p, _subscription_id, _plan);
  IF _role = 'current' THEN
    UPDATE public.profiles SET subscription_status = 'canceled' WHERE id = _uid;
  ELSIF _role = 'scheduled' THEN
    -- O período já pago do plano agendado continua valendo; só não renova.
    UPDATE public.profiles SET scheduled_plan = scheduled_plan || '{"status": "canceled"}'::jsonb WHERE id = _uid;
  END IF;
  RETURN _role;
END;
$$;

-- Pausa suspende a cota mensal; retomar reativa sem recreditar.
CREATE OR REPLACE FUNCTION public.apply_subscription_pause(_uid uuid, _subscription_id text, _plan text, _paused boolean)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
  _role text;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = _uid FOR UPDATE;
  PERFORM public.apply_due_plan_change(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;
  _role := public.subscription_role_of(_p, _subscription_id, _plan);
  IF _role = 'current' THEN
    UPDATE public.profiles SET subscription_status = CASE WHEN _paused THEN 'paused' ELSE 'active' END WHERE id = _uid;
  END IF;
  RETURN _role;
END;
$$;

-- Encerra o plano atual agora. Um plano já pago na fila começa na hora.
CREATE OR REPLACE FUNCTION public.end_current_plan(_uid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _s jsonb;
BEGIN
  UPDATE public.profiles
     SET plan = 'free', subscription_status = 'canceled', subscription_renews_at = now(),
         cakto_subscription_id = NULL, credits_monthly_quota = NULL
   WHERE id = _uid
  RETURNING scheduled_plan INTO _s;
  IF _s IS NOT NULL THEN
    UPDATE public.profiles
       SET scheduled_plan = _s || jsonb_build_object('starts_at', now(),
             'renews_at', now() + ((_s->>'renews_at')::timestamptz - (_s->>'starts_at')::timestamptz))
     WHERE id = _uid;
    PERFORM public.apply_due_plan_change(_uid);
  END IF;
END;
$$;

-- Reembolso ou chargeback: desfaz SÓ o que aquele pedido concedeu.
--
-- scope:
--   single        retira até os créditos daquela compra; o plano fica
--   subscription  encerra a assinatura atual e zera a cota mensal
--   scheduled     tira da fila o período reembolsado; o plano atual fica
--   superseded    pedido de um plano já substituído: não há o que retirar
--   already       este pedido já foi estornado (refund + chargeback)
--   review        não dá para saber o que o pedido concedeu: revisão manual
CREATE OR REPLACE FUNCTION public.apply_order_refund(
  _uid uuid,
  _order_key text,
  _plan text DEFAULT NULL,
  _subscription_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _p public.profiles%ROWTYPE;
  _pay public.plan_payments%ROWTYPE;
  _role text;
  _scope text;
  _revoked jsonb;
  _s jsonb;
  _ends timestamptz;
BEGIN
  PERFORM 1 FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Perfil não encontrado.' USING ERRCODE = 'P0002'; END IF;
  PERFORM public.apply_due_plan_change(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;
  SELECT * INTO _pay FROM public.plan_payments WHERE order_key = _order_key AND user_id = _uid;
  IF _pay.refunded_at IS NOT NULL THEN
    RETURN jsonb_build_object('scope', 'already', 'revoked', 0);
  END IF;
  -- O registro do pagamento manda; o payload só completa.
  _plan := COALESCE(_pay.plan, _plan);
  _subscription_id := COALESCE(_pay.subscription_id, _subscription_id);

  IF _plan = 'single' THEN
    _scope := 'single';
    _revoked := public.revoke_order_credits(_uid, _order_key, public.single_purchase_credits(), false, 'refund_revoke');
  ELSIF _plan IS NULL AND _subscription_id IS NULL THEN
    RETURN jsonb_build_object('scope', 'review', 'reason', 'refund_unknown_plan');
  ELSE
    _role := public.subscription_role_of(_p, _subscription_id, _plan);
    IF _role = 'current' THEN
      _scope := 'subscription';
      _revoked := public.revoke_order_credits(_uid, _order_key, 0, true, 'refund_revoke');
      IF _revoked->>'reason' = 'already_revoked' THEN
        RETURN jsonb_build_object('scope', 'already', 'revoked', 0);
      END IF;
      PERFORM public.end_current_plan(_uid);
    ELSIF _role = 'scheduled' THEN
      _scope := 'scheduled';
      _s := _p.scheduled_plan;
      _ends := (_s->>'renews_at')::timestamptz - make_interval(months => COALESCE(public.plan_cycle_months(_plan), 12));
      UPDATE public.profiles
         SET scheduled_plan = CASE WHEN _ends <= (_s->>'starts_at')::timestamptz + interval '1 day' THEN NULL
                                   ELSE _s || jsonb_build_object('renews_at', _ends, 'status', 'canceled') END
       WHERE id = _uid;
    ELSIF _pay.id IS NOT NULL THEN
      _scope := 'superseded';
    ELSE
      RETURN jsonb_build_object('scope', 'review', 'reason', 'refund_of_other_subscription');
    END IF;
  END IF;

  UPDATE public.plan_payments SET refunded_at = now() WHERE id = _pay.id;
  -- Avulso reembolsado sem outra compra avulsa: a conta volta a ficar sem plano.
  IF _scope = 'single' THEN
    UPDATE public.profiles SET plan = 'free'
     WHERE id = _uid AND plan = 'single' AND NOT EXISTS (
       SELECT 1 FROM public.plan_payments o
        WHERE o.user_id = _uid AND o.plan = 'single' AND o.refunded_at IS NULL AND o.order_key <> _order_key);
  END IF;
  -- Sai do ar o que dependia deste pedido. Outra compra avulsa recente mantém
  -- a hospedagem que ela pagou.
  IF _scope = 'single' AND NOT EXISTS (
    SELECT 1 FROM public.plan_payments o
     WHERE o.user_id = _uid AND o.plan = 'single' AND o.refunded_at IS NULL
       AND o.order_key <> _order_key AND o.created_at > now() - interval '3 months'
  ) THEN
    PERFORM public.revoke_presentations_hosting(_uid);
  ELSE
    PERFORM public.sync_user_presentation_hosting(_uid);
  END IF;
  RETURN jsonb_build_object('scope', _scope, 'revoked', COALESCE((_revoked->>'revoked')::integer, 0));
END;
$$;

-- ─────────────────────────── 5. Contratos Enterprise ───────────────────────────
CREATE OR REPLACE FUNCTION public.assert_staff()
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'developer')) THEN
    RAISE EXCEPTION 'Somente a equipe.' USING ERRCODE = '42501';
  END IF;
END;
$$;

-- Ativa o contrato de uma conta ou altera o vigente (cota, prazo, dados).
CREATE OR REPLACE FUNCTION public.admin_save_enterprise_contract(
  _email text,
  _organization text,
  _monthly_credits integer,
  _ends_at timestamptz,
  _notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _uid uuid;
  _p public.profiles%ROWTYPE;
  _c public.enterprise_contracts%ROWTYPE;
  _monthly integer;
  _replaced text;
BEGIN
  PERFORM public.assert_staff();
  IF COALESCE(trim(_organization), '') = '' THEN
    RAISE EXCEPTION 'Informe a instituição.' USING ERRCODE = '22023';
  END IF;
  IF _monthly_credits IS NULL OR _monthly_credits NOT BETWEEN 100 AND 1000000 THEN
    RAISE EXCEPTION 'A cota mensal precisa ficar entre 100 e 1.000.000 de créditos.' USING ERRCODE = '22023';
  END IF;
  IF _ends_at IS NULL OR _ends_at <= now() THEN
    RAISE EXCEPTION 'A vigência precisa terminar no futuro.' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO _uid FROM auth.users WHERE lower(email) = lower(trim(_email)) LIMIT 1;
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'Nenhuma conta com esse e-mail. A instituição precisa criar a conta antes.' USING ERRCODE = 'P0002';
  END IF;
  PERFORM 1 FROM public.profiles WHERE id = _uid FOR UPDATE;
  PERFORM public.ensure_monthly_credits(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;
  SELECT * INTO _c FROM public.enterprise_contracts WHERE user_id = _uid AND status = 'active';

  IF _c.id IS NOT NULL AND _p.plan = 'enterprise'
     AND public.subscription_is_current(_p.plan, _p.subscription_status, _p.subscription_renews_at) THEN
    -- Contrato vigente: a diferença de cota entra no ciclo atual.
    _monthly := CASE WHEN _monthly_credits >= _c.monthly_credits
                     THEN COALESCE(_p.credits_monthly, 0) + (_monthly_credits - _c.monthly_credits)
                     ELSE LEAST(COALESCE(_p.credits_monthly, 0), _monthly_credits) END;
    UPDATE public.profiles
       SET credits_monthly_quota = _monthly_credits, credits_monthly = _monthly,
           subscription_status = 'active', subscription_renews_at = _ends_at,
           scheduled_plan = CASE WHEN scheduled_plan IS NULL THEN NULL ELSE scheduled_plan || jsonb_build_object(
             'starts_at', _ends_at,
             'renews_at', _ends_at + ((scheduled_plan->>'renews_at')::timestamptz - (scheduled_plan->>'starts_at')::timestamptz)) END
     WHERE id = _uid;
    IF _monthly <> COALESCE(_p.credits_monthly, 0) THEN
      INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
      VALUES (_uid, 'enterprise_adjustment', _monthly - COALESCE(_p.credits_monthly, 0), COALESCE(_p.credits_bonus, 0), _monthly,
              jsonb_build_object('contract_id', _c.id, 'quota', _monthly_credits));
    END IF;
  ELSE
    -- Contrato novo, ou renovação depois de vencido.
    IF public.subscription_is_current(_p.plan, _p.subscription_status, _p.subscription_renews_at)
       AND public.plan_cycle_months(_p.plan) IS NOT NULL AND COALESCE(_p.subscription_status, 'active') <> 'canceled' THEN
      _replaced := COALESCE(_p.cakto_subscription_id, _p.plan);
    END IF;
    UPDATE public.profiles
       SET plan = 'enterprise', subscription_status = 'active', subscription_period_start = now(),
           subscription_renews_at = _ends_at, cakto_subscription_id = NULL,
           credits_monthly_quota = _monthly_credits, credits_monthly = _monthly_credits,
           credits_cycle_anchor = (now() AT TIME ZONE 'UTC')::date
     WHERE id = _uid;
    INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
    VALUES (_uid, 'enterprise_activation', _monthly_credits, COALESCE(_p.credits_bonus, 0), _monthly_credits,
            jsonb_build_object('previous_plan', _p.plan));
  END IF;

  IF _c.id IS NULL THEN
    INSERT INTO public.enterprise_contracts(user_id, organization, monthly_credits, ends_at, notes, created_by)
    VALUES (_uid, left(trim(_organization), 200), _monthly_credits, _ends_at, NULLIF(left(trim(_notes), 2000), ''), auth.uid())
    RETURNING * INTO _c;
  ELSE
    UPDATE public.enterprise_contracts
       SET organization = left(trim(_organization), 200), monthly_credits = _monthly_credits, ends_at = _ends_at,
           notes = NULLIF(left(trim(_notes), 2000), ''), updated_at = now()
     WHERE id = _c.id
    RETURNING * INTO _c;
  END IF;
  -- Cobrança antiga não vale para o contrato.
  UPDATE public.billing_profiles SET billing_alert = NULL, billing_alert_at = NULL, updated_at = now() WHERE user_id = _uid;
  PERFORM public.sync_user_presentation_hosting(_uid);
  RETURN jsonb_build_object('ok', true, 'contract_id', _c.id, 'user_id', _uid, 'replaced_subscription', _replaced);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_end_enterprise_contract(_contract_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _c public.enterprise_contracts%ROWTYPE;
  _p public.profiles%ROWTYPE;
BEGIN
  PERFORM public.assert_staff();
  UPDATE public.enterprise_contracts SET status = 'ended', ended_at = now(), updated_at = now()
   WHERE id = _contract_id AND status = 'active' RETURNING * INTO _c;
  IF _c.id IS NULL THEN RETURN jsonb_build_object('ok', false, 'reason', 'not_active'); END IF;
  SELECT * INTO _p FROM public.profiles WHERE id = _c.user_id FOR UPDATE;
  IF _p.plan = 'enterprise' THEN
    IF COALESCE(_p.credits_monthly, 0) > 0 THEN
      UPDATE public.profiles SET credits_monthly = 0, credits_cycle_anchor = NULL WHERE id = _c.user_id;
      INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
      VALUES (_c.user_id, 'subscription_ended', -_p.credits_monthly, COALESCE(_p.credits_bonus, 0), 0,
              jsonb_build_object('contract_id', _c.id));
    END IF;
    PERFORM public.end_current_plan(_c.user_id);
    PERFORM public.sync_user_presentation_hosting(_c.user_id);
  END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_enterprise_contracts()
RETURNS TABLE(id uuid, user_id uuid, email text, organization text, monthly_credits integer, credits_monthly integer,
              starts_at timestamptz, ends_at timestamptz, status text, notes text, created_at timestamptz)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  PERFORM public.assert_staff();
  RETURN QUERY
    SELECT c.id, c.user_id, p.email, c.organization, c.monthly_credits,
           CASE WHEN p.plan = 'enterprise' THEN p.credits_monthly END,
           c.starts_at, c.ends_at,
           CASE WHEN c.status = 'active' AND c.ends_at <= now() THEN 'expired' ELSE c.status END,
           c.notes, c.created_at
      FROM public.enterprise_contracts c
      LEFT JOIN public.profiles p ON p.id = c.user_id
     ORDER BY (c.status = 'active') DESC, c.ends_at DESC;
END;
$$;

-- ─────────────────────────── 6. Proteção dos campos de cobrança ───────────────────────────
CREATE OR REPLACE FUNCTION public.protect_billing_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path TO 'public'
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF NEW.plan IS DISTINCT FROM OLD.plan
       OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
       OR NEW.subscription_period_start IS DISTINCT FROM OLD.subscription_period_start
       OR NEW.subscription_renews_at IS DISTINCT FROM OLD.subscription_renews_at
       OR NEW.credits_bonus IS DISTINCT FROM OLD.credits_bonus
       OR NEW.credits_monthly IS DISTINCT FROM OLD.credits_monthly
       OR NEW.credits_monthly_quota IS DISTINCT FROM OLD.credits_monthly_quota
       OR NEW.credits_cycle_anchor IS DISTINCT FROM OLD.credits_cycle_anchor
       OR NEW.scheduled_plan IS DISTINCT FROM OLD.scheduled_plan
       OR NEW.cakto_customer_id IS DISTINCT FROM OLD.cakto_customer_id
       OR NEW.cakto_subscription_id IS DISTINCT FROM OLD.cakto_subscription_id
    THEN
      RAISE EXCEPTION 'Campos de faturamento não podem ser alterados diretamente pelo usuário.'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ─────────────────────────── 7. Rotinas que citavam os planos antigos ───────────────────────────

-- Débito: cota mensal primeiro, bônus por último (corpo da 0006).
CREATE OR REPLACE FUNCTION public.consume_credits_with_metadata(_uid uuid, _credits_cost integer, _extra jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _p public.profiles%ROWTYPE;
  _usable_monthly integer;
  _from_bonus integer;
  _from_monthly integer;
BEGIN
  IF _credits_cost IS NULL OR _credits_cost <= 0 THEN
    RETURN jsonb_build_object('ok', true, 'charged', 0);
  END IF;
  PERFORM public.ensure_monthly_credits(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid FOR UPDATE;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'no_profile'); END IF;

  IF public.plan_rank(_p.plan) > 0
     AND NOT public.subscription_is_current(_p.plan, _p.subscription_status, _p.subscription_renews_at) THEN
    _usable_monthly := 0;
  ELSE
    _usable_monthly := GREATEST(COALESCE(_p.credits_monthly, 0), 0);
  END IF;

  IF COALESCE(_p.credits_bonus, 0) + _usable_monthly < _credits_cost THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'insufficient_credits',
      'available', COALESCE(_p.credits_bonus, 0) + _usable_monthly, 'required', _credits_cost);
  END IF;

  _from_monthly := LEAST(_usable_monthly, _credits_cost);
  _from_bonus := _credits_cost - _from_monthly;

  UPDATE public.profiles
    SET credits_bonus = GREATEST(COALESCE(credits_bonus, 0) - _from_bonus, 0),
        credits_monthly = GREATEST(COALESCE(credits_monthly, 0) - _from_monthly, 0)
    WHERE id = _uid
    RETURNING credits_bonus, credits_monthly INTO _p.credits_bonus, _p.credits_monthly;

  INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
  VALUES (_uid, 'consume', -_credits_cost, _p.credits_bonus, _p.credits_monthly,
          COALESCE(_extra, '{}'::jsonb) || jsonb_build_object('from_bonus', _from_bonus, 'from_monthly', _from_monthly));

  RETURN jsonb_build_object('ok', true, 'charged', _credits_cost,
    'balance_bonus', _p.credits_bonus, 'balance_monthly', _p.credits_monthly);
END;
$function$;

-- Planejador de e-mails (corpo da 0008).
CREATE OR REPLACE FUNCTION public.plan_lifecycle_emails(_now timestamptz DEFAULT now())
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _lo timestamptz := _now - interval '12 hours';
  _hi timestamptz := _now + interval '1 hour';
  _n integer;
  _total integer := 0;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('slideai:plan-lifecycle-emails')) THEN
    RETURN jsonb_build_object('skipped', true);
  END IF;

  -- 1) Quem criou conta e não comprou: dias 1, 3, 5, 10, 15 e 30, às 10 h.
  INSERT INTO public.email_schedule(user_id, template, send_at, dedupe_key, data)
  SELECT p.id, 'nurture', public.sp_local_at(p.created_at, d, 10),
         format('nurture_d%s:%s', d, p.id), jsonb_build_object('day', d)
    FROM public.profiles p
   CROSS JOIN unnest(ARRAY[1, 3, 5, 10, 15, 30]) AS d
   WHERE p.created_at > _now - interval '32 days'
     AND public.sp_local_at(p.created_at, d, 10) BETWEEN _lo AND _hi
     AND NOT public.user_has_purchased(p.id)
     AND NOT public.is_internal_account(p.id)
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _total := _total + _n;

  -- 2) Renovação: 5, 3 e 1 dia antes, às 9 h. Cancelada no período: 3 e 1.
  INSERT INTO public.email_schedule(user_id, template, send_at, dedupe_key, data)
  SELECT s.id, 'renewal_reminder', public.sp_local_at(s.due, -d, 9),
         format('renewal_d%s:%s:%s', d, s.id, (s.due AT TIME ZONE 'America/Sao_Paulo')::date),
         jsonb_build_object('days', d, 'due', s.due)
    FROM (
      SELECT p.id, p.subscription_status,
             CASE WHEN b.auto_renew AND b.next_payment_date IS NOT NULL THEN b.next_payment_date
                  ELSE p.subscription_renews_at END AS due
        FROM public.profiles p
        LEFT JOIN public.billing_profiles b ON b.user_id = p.id
       WHERE public.subscription_is_current(p.plan, p.subscription_status, p.subscription_renews_at)
         -- O contrato Enterprise não renova por cobrança automática.
         AND public.plan_cycle_months(p.plan) IS NOT NULL
         -- Cancelada com outro plano já pago na fila: o acesso não termina.
         AND NOT (p.subscription_status = 'canceled' AND p.scheduled_plan IS NOT NULL)
    ) s
   CROSS JOIN unnest(ARRAY[5, 3, 1]) AS d
   WHERE s.due IS NOT NULL
     AND NOT (s.subscription_status = 'canceled' AND d = 5)
     AND public.sp_local_at(s.due, -d, 9) BETWEEN _lo AND _hi
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _total := _total + _n;

  -- 3) Atraso sem solução: 3 dias depois do aviso, às 10 h.
  INSERT INTO public.email_schedule(user_id, template, send_at, dedupe_key, data)
  SELECT b.user_id, 'subscription_late_followup', public.sp_local_at(b.billing_alert_at, 3, 10),
         format('late_d3:%s:%s', b.user_id, b.billing_alert_at::date), '{}'::jsonb
    FROM public.billing_profiles b
   WHERE b.billing_alert = 'late'
     AND public.sp_local_at(b.billing_alert_at, 3, 10) BETWEEN _lo AND _hi
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _total := _total + _n;

  -- 4) Reconquista: 7 e 30 dias depois do fim do acesso, às 10 h. Só EDU e PRO:
  --    com instituições quem conversa é a equipe.
  INSERT INTO public.email_schedule(user_id, template, send_at, dedupe_key, data)
  SELECT p.id, 'winback', public.sp_local_at(p.subscription_renews_at, d, 10),
         format('winback_d%s:%s:%s', d, p.id, p.subscription_renews_at::date),
         jsonb_build_object('day', d, 'previous_plan', p.plan)
    FROM public.profiles p
   CROSS JOIN unnest(ARRAY[7, 30]) AS d
   WHERE public.plan_rank(p.plan) IN (1, 2)
     AND p.subscription_renews_at IS NOT NULL
     AND p.subscription_renews_at < _now
     AND p.subscription_renews_at > _now - interval '32 days'
     AND NOT public.subscription_is_current(p.plan, p.subscription_status, p.subscription_renews_at)
     AND public.sp_local_at(p.subscription_renews_at, d, 10) BETWEEN _lo AND _hi
     AND NOT public.is_internal_account(p.id)
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _total := _total + _n;

  -- 5) Primeira apresentação criada.
  INSERT INTO public.email_schedule(user_id, template, send_at, dedupe_key, data)
  SELECT g.user_id, 'first_deck', g.created_at + interval '5 minutes', format('first_deck:%s', g.user_id),
         jsonb_build_object('presentation_id', g.presentation_id, 'title', g.metadata->>'title')
    FROM public.generation_logs g
   WHERE g.status = 'success'
     AND g.created_at > _now - interval '2 days'
     AND g.user_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1 FROM public.generation_logs o
        WHERE o.user_id = g.user_id AND o.status = 'success' AND o.created_at < g.created_at)
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _total := _total + _n;

  -- 6) Créditos acabando: depois de uma geração, saldo menor que uma
  --    apresentação de 10 slides (120). Um por semana.
  INSERT INTO public.email_schedule(user_id, template, send_at, dedupe_key, data)
  SELECT p.id, 'credits_low', _now, format('credits_low:%s:%s', p.id, to_char(_now, 'IYYY-IW')),
         jsonb_build_object('balance', s.balance)
    FROM public.profiles p
   CROSS JOIN LATERAL (
     SELECT COALESCE(p.credits_bonus, 0)
          + CASE WHEN public.subscription_is_current(p.plan, p.subscription_status, p.subscription_renews_at)
                 THEN GREATEST(COALESCE(p.credits_monthly, 0), 0) ELSE 0 END AS balance
   ) s
   WHERE COALESCE(p.plan, 'free') <> 'dev'
     AND s.balance < 120
     AND EXISTS (SELECT 1 FROM public.generation_logs g
                  WHERE g.user_id = p.id AND g.status = 'success' AND g.created_at > _now - interval '3 hours')
     AND NOT public.is_internal_account(p.id)
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _total := _total + _n;

  -- 7) Geração interrompida e estornada (a pessoa não viu mensagem nenhuma).
  INSERT INTO public.email_schedule(user_id, template, send_at, dedupe_key, data)
  SELECT g.user_id, 'generation_refunded', _now, format('generation_refunded:%s', g.metadata->>'attempt_ref'),
         jsonb_build_object('credits', (g.metadata->>'credits_refunded')::integer)
    FROM public.generation_logs g
   WHERE g.reason = 'stale_timeout'
     AND g.created_at > _now - interval '1 day'
     AND COALESCE((g.metadata->>'credits_refunded')::integer, 0) > 0
     AND g.user_id IS NOT NULL
  ON CONFLICT (dedupe_key) DO NOTHING;
  GET DIAGNOSTICS _n = ROW_COUNT; _total := _total + _n;

  RETURN jsonb_build_object('scheduled', _total);
END;
$function$;

CREATE OR REPLACE FUNCTION public.user_has_purchased(_uid uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.credit_transactions t
     WHERE t.user_id = _uid
       AND t.type IN ('single_purchase', 'subscription_monthly', 'subscription_renewal', 'subscription_upgrade',
                      'subscription_change', 'subscription_signup_bonus', 'enterprise_activation')
  ) OR EXISTS (
    SELECT 1 FROM public.profiles p
     WHERE p.id = _uid AND COALESCE(p.plan, 'free') NOT IN ('free', 'dev')
  );
$function$;

-- Hospedagem (0020): considera a troca de plano agendada que já venceu.
CREATE OR REPLACE FUNCTION public.owner_hosting_active(_uid uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT public.is_internal_account(_uid) OR EXISTS (
    SELECT 1 FROM public.profiles row_
    CROSS JOIN LATERAL public.with_due_plan_change(row_) p
    LEFT JOIN public.billing_profiles b ON b.user_id = row_.id
    WHERE row_.id = _uid
      AND public.subscription_is_current(p.plan, p.subscription_status, p.subscription_renews_at)
      AND NOT (
        b.billing_alert IS NOT NULL
        AND b.billing_alert_at IS NOT NULL
        AND (p.subscription_period_start IS NULL OR b.billing_alert_at > p.subscription_period_start)
      )
  );
$$;

-- Cota de imagens da apresentação: só enquanto ela está no ar. Antes, as imagens
-- que sobravam podiam ser geradas por 30 dias mesmo depois de um reembolso.
CREATE OR REPLACE FUNCTION public.consume_presentation_asset(_presentation_id uuid, _uid uuid, _kind text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _remaining integer;
BEGIN
  IF _kind NOT IN ('ai', 'photo') THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'invalid_kind');
  END IF;
  IF NOT public.presentation_is_hosted(_presentation_id) THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'presentation_offline');
  END IF;
  IF _kind = 'ai' THEN
    UPDATE public.presentation_asset_quotas SET ai_consumed = ai_consumed + 1
     WHERE presentation_id = _presentation_id AND user_id = _uid AND ai_consumed < ai_planned AND expires_at > now()
    RETURNING ai_planned - ai_consumed INTO _remaining;
  ELSE
    UPDATE public.presentation_asset_quotas SET photo_consumed = photo_consumed + 1
     WHERE presentation_id = _presentation_id AND user_id = _uid AND photo_consumed < photo_planned AND expires_at > now()
    RETURNING photo_planned - photo_consumed INTO _remaining;
  END IF;
  IF NOT FOUND THEN RETURN jsonb_build_object('ok', false, 'reason', 'no_quota'); END IF;
  RETURN jsonb_build_object('ok', true, 'remaining', _remaining);
END;
$$;

CREATE OR REPLACE FUNCTION public.run_presentation_hosting_if_due()
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _last timestamptz;
  _uid uuid;
  _users integer := 0;
  _off integer := 0;
  _on integer := 0;
  _r jsonb;
BEGIN
  IF NOT pg_try_advisory_xact_lock(hashtext('slideai:presentation-hosting')) THEN
    RETURN jsonb_build_object('skipped', 'locked');
  END IF;
  SELECT last_run_at INTO _last FROM public.maintenance_runs WHERE task = 'presentation_hosting';
  IF _last IS NOT NULL AND _last > now() - interval '55 minutes' THEN
    RETURN jsonb_build_object('skipped', 'not_due');
  END IF;

  -- Trocas de plano agendadas que venceram (a conta pode não ter entrado no app).
  FOR _uid IN
    SELECT p.id FROM public.profiles p
     WHERE p.scheduled_plan IS NOT NULL AND (p.scheduled_plan->>'starts_at')::timestamptz <= now()
  LOOP
    PERFORM public.apply_due_plan_change(_uid);
  END LOOP;

  FOR _uid IN
    SELECT DISTINCT pr.user_id FROM public.presentations pr
     WHERE pr.offline_since IS NOT NULL
        OR (pr.deleted_at IS NULL AND NOT COALESCE(pr.hosting_expires_at > now(), false)
            AND NOT public.owner_hosting_active(pr.user_id))
  LOOP
    _r := public.sync_user_presentation_hosting(_uid);
    _users := _users + 1;
    _off := _off + COALESCE((_r->>'offline')::integer, 0);
    _on := _on + COALESCE((_r->>'restored')::integer, 0);
  END LOOP;

  _r := jsonb_build_object('users', _users, 'offline', _off, 'restored', _on);
  INSERT INTO public.maintenance_runs(task, last_run_at, last_result)
  VALUES ('presentation_hosting', now(), _r)
  ON CONFLICT (task) DO UPDATE SET last_run_at = EXCLUDED.last_run_at, last_result = EXCLUDED.last_result;
  RETURN _r;
END;
$$;

CREATE OR REPLACE FUNCTION public.my_hosting_status()
RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _p public.profiles%ROWTYPE;
  _b public.billing_profiles%ROWTYPE;
  _active boolean;
  _reason text;
BEGIN
  IF _uid IS NULL THEN RETURN NULL; END IF;
  _active := public.owner_hosting_active(_uid);
  SELECT * INTO _p FROM public.profiles WHERE id = _uid;
  _p := public.with_due_plan_change(_p);
  SELECT * INTO _b FROM public.billing_profiles WHERE user_id = _uid;
  IF _active THEN
    _reason := 'subscription';
  ELSIF public.subscription_is_current(_p.plan, _p.subscription_status, _p.subscription_renews_at) THEN
    _reason := 'payment_failed';
  ELSIF public.plan_rank(_p.plan) > 0 THEN
    _reason := 'subscription_ended';
  ELSE
    _reason := 'no_subscription';
  END IF;
  RETURN jsonb_build_object(
    'active', _active,
    'reason', _reason,
    'subscription_ends_at', CASE WHEN _active AND _p.subscription_status = 'canceled' THEN _p.subscription_renews_at END,
    'grace_days', 30
  );
END;
$$;

-- ─────────────────────────── 8. Permissões ───────────────────────────
DO $do$
DECLARE
  _f text;
BEGIN
  -- Só o servidor (webhook, rotinas).
  FOREACH _f IN ARRAY ARRAY[
    'single_purchase_credits()', 'profile_monthly_quota(public.profiles)', 'monthly_cycle_due(date, timestamptz, timestamptz)',
    'with_due_plan_change(public.profiles)', 'apply_due_plan_change(uuid)', 'ensure_monthly_credits(uuid)',
    'subscription_role_of(public.profiles, text, text)', 'subscription_role(uuid, text, text)',
    'apply_subscription_payment(uuid, text, text, text, text, text)', 'apply_single_purchase(uuid, text, text, text)',
    'apply_subscription_cancel(uuid, text, text)', 'apply_subscription_pause(uuid, text, text, boolean)',
    'end_current_plan(uuid)', 'apply_order_refund(uuid, text, text, text)', 'assert_staff()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon, authenticated', _f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', _f);
  END LOOP;
  -- Painel da equipe: cada função confere o papel de quem chama.
  FOREACH _f IN ARRAY ARRAY[
    'admin_save_enterprise_contract(text, text, integer, timestamptz, text)',
    'admin_end_enterprise_contract(uuid)', 'admin_list_enterprise_contracts()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', _f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated, service_role', _f);
  END LOOP;
END
$do$;
REVOKE ALL ON FUNCTION public.can_user_generate(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_user_generate(uuid, integer) TO authenticated, service_role;

-- ─────────────────────────── 9. Contas existentes ───────────────────────────
-- Nenhuma cota fica acima da nova tabela (só há contas de teste). As contas MAX
-- seguem com o mesmo plano e cota. Numa segunda execução nada muda.
WITH over_quota AS (
  SELECT id, credits_monthly AS monthly_before, public.plan_monthly_credits(plan) AS quota
    FROM public.profiles
   WHERE public.plan_monthly_credits(plan) > 0
     AND COALESCE(credits_monthly, 0) > public.plan_monthly_credits(plan)
     FOR UPDATE
), adjusted AS (
  UPDATE public.profiles p
     SET credits_monthly = o.quota
    FROM over_quota o
   WHERE p.id = o.id
  RETURNING p.id, p.credits_bonus, p.credits_monthly, o.monthly_before
)
INSERT INTO public.credit_transactions(user_id, type, amount, balance_bonus_after, balance_monthly_after, metadata)
SELECT id, 'plan_quota_adjustment', credits_monthly - monthly_before, COALESCE(credits_bonus, 0), credits_monthly,
       jsonb_build_object('reason', 'plans_edu_pro_enterprise', 'monthly_before', monthly_before)
  FROM adjusted;
