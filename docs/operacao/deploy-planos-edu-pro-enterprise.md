# Deploy dos planos EDU, PRO e Enterprise (PR #21): prompt para a Lovable

**Antes de colar:**

1. Junte o PR #21 ao `main` e espere a Lovable sincronizar.
2. Na Cakto, confira os preços do EDU (R$ 19,90 / 49,90 / 157,90) e do PRO (R$ 34,90 / 88,90 / 276,90).
3. Na Cakto, ligue o webhook também para os três produtos do EDU. Não arquive os produtos MAX.

---

````
Deploy do PR #21 (planos EDU, PRO e Enterprise), que já está no main. O código está pronto e testado. Faça SOMENTE o que está abaixo, na ordem.

REGRAS
- NÃO edite nenhum arquivo do projeto (código, textos, migrações, config) e NÃO crie, altere ou apague secrets.
- NÃO altere contas, saldos ou planos de usuários.
- NÃO gere apresentações e NÃO envie e-mails de teste.
- Se algum passo falhar, pare e me mostre o erro exato. Não tente consertar reescrevendo SQL ou código.

O QUE MUDOU (para você reconhecer; não refaça nada)
- EDU: R$ 19,90/mês, R$ 49,90/trimestre, R$ 157,90/ano. 1.000 créditos por mês. Ids edu_mensal, edu_trimestral, edu_anual.
- PRO: R$ 34,90/mês, R$ 88,90/trimestre, R$ 276,90/ano. 2.000 créditos por mês. Ids mensal, trimestral, anual.
- Créditos avulsos: R$ 14,90, 500 créditos permanentes. Id single.
- Enterprise: sob consulta. Todo botão leva a "Fale conosco" (/suporte/corporativo). A equipe ativa o plano em /admin/suporte, aba Corporativo, sem depender de pagamento.
- Os ids max_mensal, max_trimestral e max_anual CONTINUAM existindo de propósito: são o pagamento por link do Enterprise, com 8.500 créditos por mês. NÃO os remova, não os converta e não crie nenhum botão, link, texto ou e-mail que leve a eles.
- Preços, créditos e links ficam em um lugar só: supabase/functions/_shared/plans.ts.
- Quem decide créditos, renovação, troca, cancelamento e reembolso é o banco (migração 0021). O webhook só identifica o evento.
- Central de ajuda, Termos (nova versão, pede novo aceite), e-mails, FAQ, SEO e seção de planos já atualizados.

1) CÓDIGO
Confirme que o projeto está no commit do merge do PR #21 (ou posterior) e que existem:
- drizzle/migrations/0020_presentation_hosting_retention.sql
- drizzle/migrations/0021_plans_edu_pro_enterprise.sql
- drizzle/migrations/0022_help_center_plans_edu_pro_enterprise.sql
- supabase/functions/support-chat/enterprise.ts

2) BANCO, antes das funções
a) Veja se a 0020 já foi aplicada:
   select to_regprocedure('public.owner_hosting_active(uuid)') is not null as tem_0020;
   Se der false, aplique primeiro drizzle/migrations/0020_presentation_hosting_retention.sql. Se der true, NÃO aplique a 0020 de novo.
b) Aplique drizzle/migrations/0021_plans_edu_pro_enterprise.sql
c) Aplique drizzle/migrations/0022_help_center_plans_edu_pro_enterprise.sql
Use o conteúdo EXATO dos arquivos. Os arquivos 20261224000100 e 20261224000200 em supabase/migrations são cópias da 0021 e da 0022: aplique cada uma uma vez só. A 0022 é grande: se não couber numa chamada, divida entre comandos completos (cada INSERT ... ; inteiro), sem mudar nenhum texto, e aplique todas as partes.

3) FUNÇÕES: logo depois do banco, faça o deploy de:
- cakto-webhook
- generate-presentation
- chat-editor
- regenerate-speeches
- fetch-image
- support-chat
- email-dispatcher
- send-email
- email-unsubscribe
- og-preview
- mcp
Mantenha verify_jwt = false em cakto-webhook, og-preview, email-dispatcher e email-unsubscribe, como está em supabase/config.toml.

4) SITE: publique a versão atual (Publish / Update).

5) VERIFICAÇÃO: rode e me mostre o resultado de cada item.
a) Créditos por plano:
   select p as plano, public.plan_monthly_credits(p) as creditos from unnest(array['edu_mensal','edu_trimestral','edu_anual','mensal','trimestral','anual','max_mensal','max_trimestral','max_anual']) p;
   (esperado: 1000 nos três edu_*, 2000 em mensal, trimestral e anual, 8500 nos três max_*)
b) Créditos do avulso:
   select public.single_purchase_credits();
   (esperado: 500)
c) Estruturas novas:
   select to_regclass('public.plan_payments'), to_regclass('public.enterprise_contracts'), to_regprocedure('public.apply_subscription_payment(uuid,text,text,text,text,text)'), to_regprocedure('public.apply_order_refund(uuid,text,text,text)');
   (nenhum pode vir vazio)
d) Funções de cobrança fechadas para o cliente:
   select has_function_privilege('authenticated', 'public.apply_subscription_payment(uuid,text,text,text,text,text)', 'execute') as pagamento, has_function_privilege('authenticated', 'public.apply_order_refund(uuid,text,text,text)', 'execute') as reembolso;
   (esperado: false nos dois)
e) Secret CAKTO_WEBHOOK_SECRET: confirme só que existe. NÃO mostre o valor.
f) No site publicado, seção de planos: o EDU e o PRO abrem o checkout da Cakto, o Enterprise abre /suporte/corporativo e a palavra MAX não aparece como plano.

Ao final, responda com uma linha por passo (OK ou erro) e os resultados da verificação.
````

---

## Depois do deploy

- **Teste de verdade:** compre o EDU mensal com uma conta sua. Devem entrar 1.000 créditos em até um minuto. Peça o reembolso na Cakto: o plano, as ferramentas de IA e as apresentações param.
- **Enterprise sem pagamento:** em `/admin/suporte`, aba Corporativo, crie um contrato para uma conta de teste e encerre em seguida.
- **Se um pagamento não creditar:** veja [runbooks.md](runbooks.md). Reenviar o evento pela Cakto não duplica créditos.
