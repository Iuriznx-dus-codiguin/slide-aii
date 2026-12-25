# Créditos e pagamentos — regras vigentes

Referência do comportamento atual. Os textos para o cliente estão nos [Termos de Uso](../src/pages/Terms.tsx) (seções 5 a 9) e na Central de Ajuda (categoria `planos`). Qualquer mudança aqui exige atualizar os dois e o `LEGAL.termsVersion`.

## Onde os planos são definidos

**Fonte única: [`supabase/functions/_shared/plans.ts`](../supabase/functions/_shared/plans.ts).** Nomes, preços, cotas, descontos, recursos de cada cartão, links de checkout e custo da geração saem dali para o app (`src/lib/cakto.ts` só reexporta), o webhook, os e-mails, o suporte com IA, os Termos, o FAQ e os dados estruturados da home.

O banco precisa da cota para renovar e cobrar sem depender do app, por isso repete os números em `plan_monthly_credits` e `single_purchase_credits` (migração 0021). O teste `src/test/plansParity.test.ts` falha se os dois lados divergirem; `helpCenterContent.test.ts` e `seoFiles.test.ts` fazem o mesmo com os artigos de ajuda e o `llms.txt`.

### Trocar um link de checkout

1. Crie a oferta na Cakto com o preço da tabela abaixo.
2. Cole o link em `CHECKOUT_URLS` (ou `ENTERPRISE_CHECKOUT_URLS`), em `_shared/plans.ts`. É o único lugar: o botão e o webhook passam a usar a oferta nova.
3. Rode `npm run build` e `npm test`, publique o site e as funções `cakto-webhook`, `email-dispatcher` e `support-chat`.

Com o link vazio, o botão mostra "Assinaturas em breve" e fica desativado. Se um pagamento chegar por uma oferta que não está no mapa, ninguém é creditado com o plano errado: a equipe recebe o alerta `payment_plan_not_resolved`.

## Tabela de preços

**O valor cobrado é o da oferta no painel da Cakto**: mudar um preço aqui exige mudar a oferta lá. O webhook avisa a equipe (`payment_price_mismatch`) quando o valor recebido é diferente do anunciado.

| Plano | Preço | Equivale a | Desconto sobre o mensal | Créditos |
| --- | --- | --- | --- | --- |
| EDU mensal | R$ 19,90/mês | — | — | 1.000/mês |
| EDU trimestral | R$ 49,90/trimestre | R$ 16,63/mês | 16% | 1.000/mês |
| EDU anual | R$ 157,90/ano | R$ 13,16/mês | 34% | 1.000/mês |
| PRO mensal | R$ 34,90/mês | — | — | 2.000/mês |
| PRO trimestral | R$ 88,90/trimestre | R$ 29,63/mês | 15% | 2.000/mês |
| PRO anual | R$ 276,90/ano | R$ 23,08/mês | 34% | 2.000/mês |
| Enterprise por contrato | Sob consulta | — | — | Definidos em contrato |
| Enterprise por link (oculto) | O da oferta na Cakto | — | — | 8.500/mês |
| Créditos avulsos | R$ 14,90 | — | — | 500 permanentes |

Não há plano gratuito. Os recursos são os mesmos em todos os planos: muda o volume.

## Limites e custos

| Constante | Valor | Fonte |
| --- | --- | --- |
| Créditos por slide | 10 (5 a 20 slides) | `_shared/plans.ts` |
| Profundidade | curto 0 · equilibrado 20 · longo 30 | idem |
| Falas dos apresentadores | 50 | idem |
| Apresentação mínima, base do "até N apresentações" | 50 (5 slides, texto curto): avulso 10, EDU 20/mês, PRO 40/mês | `MIN_DECK_CREDITS`, `maxDecks` |
| Gerações por hora | 12 (dev: 5/h e 5/dia) | `generate-presentation` |
| Assistente de edição | 10 mensagens e 3 edições complexas por apresentação | `chat-editor` |
| Regenerar falas | 5 por apresentação | `regenerate-speeches` |
| Imagens por IA no editor | 15/h | `fetch-image` |

`src/lib/fairUse.ts` reúne os limites citados nos Termos.

## Acesso (`can_user_generate` / `decideEntitlement`)

| Situação | Resultado |
| --- | --- |
| Desenvolvedor/admin | Liberado (`dev`) |
| Assinatura ou contrato vigente (ativo, ou cancelado antes de `subscription_renews_at`) | Saldo = bônus + cota do ciclo. Faltou saldo: `insufficient_credits`, com a data da próxima cota |
| Avulso | Saldo = bônus (+ mensal residual, normalmente 0) |
| Sem assinatura vigente (vencida, cancelada após o período, inadimplente, sem plano) | **Bônus continua valendo** (`bonus_only`); sem bônus suficiente → `subscription_canceled` / `subscription_expired` / `insufficient_credits` / `no_plan` |

Quem autoriza e cobra é o banco; o app só espelha a regra para mostrar saldo e avisos.

## Eventos de pagamento (`cakto-webhook`)

O webhook identifica a conta, o plano e o pedido. O efeito é decidido no banco, numa transação com o perfil travado.

| Evento | Função | Efeito |
| --- | --- | --- |
| Créditos avulsos | `apply_single_purchase` | +500 de bônus, com ou sem assinatura |
| Primeira assinatura | `apply_subscription_payment` → `activated` | Plano ativo e cota completa |
| Renovação | → `renewed` | Cota volta ao valor do plano (não acumula) e o período é estendido |
| Plano maior, ou o mesmo plano num período maior | → `upgraded` / `changed` | Vale na hora, com a cota completa. A sobra do plano anterior não é somada |
| Plano menor, ou período menor que o já pago | → `scheduled` | Fica em `profiles.scheduled_plan` e começa quando o período pago terminar. Nenhum crédito entra antes |
| Cancelamento | `apply_subscription_cancel` | Acesso e cota até `subscription_renews_at` |
| Pausa / retomada | `apply_subscription_pause` | Suspende ou devolve a vigência |
| Reembolso / chargeback | `apply_order_refund` | Desfaz só o que aquele pedido concedeu; sem outro plano ou compra, as ferramentas de IA e as apresentações param na hora. Caso ambíguo: revisão manual (`refund_needs_review`) |
| Recusa, atraso, Pix/boleto gerado ou expirado, renovação pendente, abandono | — | Nenhum crédito. Recusa e atraso ligam o alerta de cobrança, que tira as apresentações do ar |

Cada plano é uma assinatura separada na Cakto. Na troca, a anterior precisa ser cancelada lá: a equipe recebe o alerta `subscription_overlap`, e o cliente, a orientação por e-mail.

### Proteção contra créditos duplicados

1. `payment_events` recusa o mesmo evento repetido (`event_type` + pedido).
2. `plan_payments.order_key` é único: um pedido credita uma vez, mesmo que a Cakto mande `purchase_approved`, `subscription_created` e reentregas do mesmo pagamento, inclusive ao mesmo tempo.
3. Um evento que falhou no meio, ou que chegou sem conta ou plano reconhecido, é processado de novo quando reenviado.
4. `protect_billing_columns` impede que o cliente altere plano, saldo, cota ou troca agendada; as funções de cobrança só podem ser chamadas pelo servidor.

## Ciclo mensal

A cota renova um mês depois de `credits_cycle_anchor` (data da ativação ou da última renovação), inclusive no trimestral, no anual e no Enterprise. A renovação é preguiçosa: acontece no próximo débito, e a interface calcula o mesmo valor (`isMonthlyCycleDue`).

**Sem pagamento, sem cota nova:** no fim do período pago a cota não renova sozinha (`CYCLE_END_MARGIN_DAYS`). Quem libera é o pagamento da renovação. Assim, um atraso não gera um mês grátis, e um trimestre rende exatamente três cotas.

## Enterprise

1. O cliente chega por **Fale conosco** (`/suporte/corporativo`) e responde, no próprio chat, a cinco perguntas com opções prontas (`support-chat/intake.ts`). O formulário não passa pela IA. Dúvidas escritas na caixa de texto vão para a IA corporativa, que nunca informa preço (`support-chat/enterprise.ts`) e fica ativa antes, durante e depois do formulário.
2. As respostas são salvas assim que a última é tocada, e a equipe recebe o alerta `enterprise_lead`. Em seguida o cliente deixa telefone e e-mail, e a equipe recebe um segundo alerta com o contato. Quem desiste no fim ainda fica registrado, com o e-mail da conta. Os pedidos ficam em **/admin/suporte → Corporativo**.
3. Fechada a proposta, a equipe cria o contrato na mesma tela: conta, cota mensal e vigência (`admin_save_enterprise_contract`). A cota entra na hora e renova todo mês até o fim.
4. Se a proposta for a cota padrão de 8.500 créditos por mês, não precisa de contrato: envie um dos links abaixo.
5. Ajuste de cota vale no ciclo atual (só a diferença). Encerrar tira a cota na hora. O contrato não renova por cobrança automática.

### Pagamento por link (checkouts do antigo MAX)

| Período | Link | Id do plano |
| --- | --- | --- |
| Mensal | `pay.cakto.com.br/8hk6vba_996784` | `max_mensal` |
| Trimestral | `pay.cakto.com.br/aubz6ai` | `max_trimestral` |
| Anual | `pay.cakto.com.br/57bwznr_996791` | `max_anual` |

Nenhuma tela ou e-mail leva a estes links: no site e nos avisos, o Enterprise sempre abre o Fale conosco, e quem envia o link é a equipe. Também não são obrigatórios: o plano pode ser pago por outro meio e ativado pelo contrato. O pagamento pelo link ativa a conta sozinho, com 8.500 créditos por mês, e o cliente vê o plano como **Enterprise**. Renovação, cancelamento, recusa e reembolso funcionam como no EDU e no PRO.

- **A instituição precisa pagar com o mesmo e-mail da conta.**
- O valor pode ser alterado na própria oferta: o alerta de preço diferente não vale para estes planos. Uma oferta **nova** precisa ter o link colado no código.
- Conta com contrato vigente: o pagamento não troca a cota negociada. Fica na fila até o contrato terminar, e a equipe recebe o alerta `contract_payment_queued`.

O contrato vale para **uma conta**. Várias contas da mesma instituição pedem um contrato para cada uma.

## Testes

| O que | Como rodar |
| --- | --- |
| Regras no banco: contratação, renovação, upgrade, downgrade, cancelamento, falha, reembolso, duplicidade, Enterprise e permissões | `scripts/billing-db-test/run.sh` (Postgres local; veja o cabeçalho do arquivo) |
| Webhook, planos, acesso, telas e atendimento corporativo | `npm test` |

## Pontos de atenção

- Geração que trava (queda da função ou tempo esgotado) é estornada automaticamente em até 15 minutos (`generation_attempts` + `refund_stale_generations`): [runbook](operacao/runbooks.md#créditos-de-geração-que-travou).
- Imagens de IA não consomem créditos: é a principal alavanca de custo (ver revisão de 27/09/2026, decisão B1).
