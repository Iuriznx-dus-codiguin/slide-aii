# SlideAI

Plataforma brasileira que cria apresentações profissionais com inteligência artificial. O usuário descreve o tema; o SlideAI escreve o roteiro, monta os slides com layout, imagens, gráficos e animações, e entrega um editor completo, modo apresentação, exportação (PowerPoint, PDF, PNG) e publicação por link.

Produção: <https://slideai.com.br> · Central de Ajuda: [/ajuda](https://slideai.com.br/ajuda) · [Termos de Uso](https://slideai.com.br/termos) · [Política de Privacidade](https://slideai.com.br/privacidade)

## Sumário

- [Arquitetura](#arquitetura)
- [Rodando localmente](#rodando-localmente)
- [Testes e verificações](#testes-e-verificações)
- [Banco de dados e migrações](#banco-de-dados-e-migrações)
- [Edge functions e segredos](#edge-functions-e-segredos)
- [Publicação (deploy)](#publicação-deploy)
- [Documentação](#documentação)

## Arquitetura

| Camada | Tecnologia | Onde |
| --- | --- | --- |
| Front-end | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Framer Motion | `src/` |
| Back-end | Lovable Cloud (Supabase): PostgreSQL com RLS, Auth, Storage, Realtime | `supabase/`, `drizzle/` |
| Funções de servidor | Deno (Supabase Edge Functions) | `supabase/functions/` |
| IA | OpenAI e Google Gemini (direto ou pelo gateway de IA da Lovable) | `supabase/functions/_shared/modelRegistry.ts` |
| Imagens | Pexels + geração por IA | `supabase/functions/fetch-image/` |
| Pagamentos | Cakto (checkout + webhook) | `src/lib/cakto.ts`, `supabase/functions/cakto-webhook/` |

Visão detalhada, fluxos e decisões: [docs/arquitetura.md](docs/arquitetura.md).

## Rodando localmente

Requisitos: Node 20+ (ou Bun).

```sh
npm install        # ou: bun install
npm run dev        # http://localhost:8080
```

O front usa o projeto Lovable Cloud configurado em `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`). As edge functions rodam na nuvem; para testá-las localmente é preciso o Supabase CLI com os segredos da seção [Edge functions e segredos](#edge-functions-e-segredos).

## Testes e verificações

```sh
npm test           # vitest (unitários e paridade de catálogos; sem rede)
npm run test:e2e   # *.e2e.test.ts contra o backend real (precisa do .env)
npm run lint       # eslint
npm run build      # build de produção
```

O build também pré-renderiza as páginas públicas (home, templates, Central de Ajuda, páginas institucionais) em HTML estático para buscadores e prévias de redes sociais: veja [docs/seo/auditoria-2026-11.md](docs/seo/auditoria-2026-11.md).

Depois de `npm run build`, confira se `supabase/functions/mcp/index.ts` mudou: o build o regenera com a versão instalada de `@lovable.dev/mcp-js`. Se a versão local for diferente da do lockfile, descarte a alteração (`git checkout -- supabase/functions/mcp/index.ts`).

Suítes que protegem regras de negócio e conformidade:

| Suíte | O que garante |
| --- | --- |
| `src/test/entitlement.test.ts` | Regra de acesso igual à do banco (`can_user_generate`): cancelamento vale até o fim do período, bônus permanente, contrato Enterprise e troca agendada |
| `src/test/caktoWebhook.test.ts` | Webhook de pagamento: oferta certa para cada plano, idempotência, eventos ignorados |
| `src/test/plansParity.test.ts`, `src/test/paymentGate.test.tsx` | Tabela de planos igual no app, nas funções e no banco; modal de planos e troca agendada |
| `src/test/enterpriseChat.test.ts` | Atendimento corporativo: dados do pedido, repasse à equipe e trava de preço inventado |
| `scripts/billing-db-test/run.sh` | Fluxos de cobrança num Postgres local, com todas as migrações |
| `src/test/helpCenterContent.test.ts` | Central de Ajuda publicada = arquivos `.md`; nenhum link quebrado; valores de preço e custo corretos |
| `src/test/catalogParity.test.ts` | Paridade de catálogos entre o motor (Deno) e o renderizador (Vite) |
| `src/test/editorIntegrity.test.tsx` | Editor com Supabase simulado: saves em fila, erro de exclusão, lixeira, troca de apresentação |
| `src/test/aiEditMerge.test.ts` | Resposta do chat de edição aplicada só nos slides alterados, sobre o deck atual |
| `src/test/landingSeo.test.tsx` | Sem promessas antigas na home; planos, preços e estimativas derivados da tabela (AGENTS.md) |
| `src/test/prerender.test.tsx` | Páginas públicas pré-renderizadas: título, descrição, canonical, um h1, JSON-LD válido, FAQ igual ao da página, títulos e descrições únicos |
| `src/test/contentPages.test.ts` | Páginas de conteúdo e guias: limites de título e descrição, tamanho, links internos, marca no JSON-LD e IndexNow |
| `src/test/templateGuides.test.ts`, `src/test/seoFiles.test.ts` | Guias dos templates (estrutura = número de slides, limites de título e descrição); `robots.txt`, `sitemap.xml` e `llms.txt` |
| `src/test/safeRedirect.test.ts`, `src/test/analyticsSafePage.test.ts` | Destino pós-login só no próprio site; nada pessoal na URL enviada ao Google |

Os dois `*.e2e.test.ts` dependem de variáveis de ambiente de um projeto real e rodam só com `npm run test:e2e`.

## Banco de dados e migrações

- As migrações aplicadas pela Lovable Cloud ficam em `drizzle/migrations/` (com `meta/_journal.json`). O histórico anterior está em `supabase/migrations/` (uma cópia de cada migração nova é mantida lá).
- Toda migração deve ser **idempotente** (`CREATE … IF NOT EXISTS`, `CREATE OR REPLACE`, `ON CONFLICT`).
- A tabela de conteúdo `help_articles` é gerada a partir de `docs/central-de-ajuda/artigos` — veja [docs/central-de-ajuda/README.md](docs/central-de-ajuda/README.md).

Modelo de dados, RLS e funções: [docs/arquitetura.md](docs/arquitetura.md#banco-de-dados).

## Edge functions e segredos

| Função | Papel |
| --- | --- |
| `generate-presentation` | Gera a apresentação (motor principal v1; v2 em teste no Dev Mode), cobra e estorna créditos, persiste o deck |
| `fetch-image` | Busca fotos (Pexels) e gera imagens por IA sob cota |
| `chat-editor` | Assistente de edição (limite por apresentação) |
| `regenerate-speeches` | Regera as falas dos apresentadores (só com falas pagas) |
| `cakto-webhook` | Recebe eventos da Cakto: compra, renovação, cancelamento, reembolso |
| `support-chat` | Assistente de suporte com escalonamento para a equipe |
| `og-preview` | Prévia de links publicados para redes sociais |
| `mcp` | Servidor MCP para aplicativos conectados via OAuth (gerado) |

Segredos (configurados em Lovable Cloud → Secrets; **nunca** no repositório):

| Segredo | Uso |
| --- | --- |
| `OPENROUTER_API_KEY` | Texto via OpenRouter: geração (`generate-presentation`) e assistente de edição (`chat-editor`). No código, a variável local às vezes se chama `OPENAI_API_KEY`, mas o segredo lido é este. |
| `LOVABLE_API_KEY` | Gateway de IA da Lovable (Gemini): reserva da geração e do chat, falas, suporte e imagens; também usado no envio de e-mails. |
| `OPENAI_API_KEY` | Imagens por IA em `fetch-image` (modelos de `IMAGE_MODEL_PRIMARY` / `IMAGE_MODEL_ECONOMY`, opcionais). |
| `PEXELS_API_KEY` | Fotos e vídeos de fundo (`fetch-image`). |
| `RESEND_API_KEY` | E-mails da plataforma (`_shared/email.ts`). |
| `CAKTO_WEBHOOK_SECRET` | Autenticação do `cakto-webhook`. |
| `OPS_ALERT_EMAILS` (opcional) | Destinatários extras dos alertas operacionais. |
| `SUPPORT_ALERT_WEBHOOK_URL` (opcional) | Aviso de atendimento escalado. |

As variáveis `SUPABASE_*` são injetadas pela plataforma.

## Publicação (deploy)

1. PR revisado e mesclado na `main`.
2. A Lovable sincroniza o código do front automaticamente.
3. Migrações novas e deploy das edge functions alteradas são aplicados pela Lovable (ou manualmente, rodando o SQL do arquivo, sem editar).
4. Conferência pós-deploy: [docs/operacao/runbooks.md](docs/operacao/runbooks.md#checklist-pós-deploy).

## Documentação

Índice completo em [docs/README.md](docs/README.md): arquitetura, créditos e pagamentos, conformidade legal (LGPD, termos e runbooks do titular e de incidentes), operação e Central de Ajuda.
