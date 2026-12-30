# Dois modelos de design no motor principal (v1)

## Objetivo

Quem gera escolhe, no formulário, entre dois modelos de design:

- **Original** (padrão): o visual atual, com as correções e os aprimoramentos do diagnóstico de 12/2026.
- **Estúdio**: o visual novo, em que cada um dos sete tipos de apresentação tem identidade própria.

Pedido que originou esta rodada: aplicar as correções no modelo atual e
acrescentar o novo como opção na geração, sem trocar o visual de quem já usa.

**Fica de fora:** motor v2 (Dev Mode), cobrança, créditos e estorno, migração
de estrutura do banco e novas chamadas de IA. Transições entre slides,
construção animada dentro do slide, vídeo como conteúdo e PowerPoint com
transições são as etapas 6 a 10, depois da avaliação visual dos dois modelos.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Os dois modelos usam o **mesmo conteúdo** (mesmo esquema, mesmos layouts, mesma regra de mídia). O modelo só decide quem desenha. | Um compositor, um chat e um editor; o que se corrige em um vale nos dois. |
| O modelo viaja **dentro do slide** (`content.design`), não em coluna nova. | Editor, visualizador, exportação e página de compartilhamento já leem `content`; sem migração e sem mudar a função pública do banco. |
| Slide **sem** `content.design` = apresentação antiga: segue pelo desenho de antes, que ficou congelado. | Decks antigos não mudam, nem quando o desenho novo evoluir. |
| Slides com marca, dos dois modelos, saem das **mesmas peças** (`src/components/deck/`). Cada modelo é um conjunto de escolhas (`Look`): fundo, moldura e cenas próprias. | Título, lista, gráfico, diagrama e ajuste de tamanho existem uma vez só. |
| Tamanhos em `cqw` (fração da largura do slide; 1cqw = 19,2 px em 1920). | O texto tem o mesmo tamanho relativo no editor, na miniatura, no celular e na exportação, sem escala por `transform`. |
| Texto sempre em HTML; SVG só para formas. | O PowerPoint e o PDF medem o texto do HTML. |
| Nada de `filter: blur`, `mix-blend-mode`, `backdrop-filter` nem máscara nos desenhos novos. | Regra de desempenho do projeto e limite do html2canvas. |

O que muda também em apresentações antigas, porque era defeito e não estilo:
número com separador de milhar ("1.840" virava "1.84"), movimento reduzido
ignorado nos slides com foto, slide criado pelo botão "+" no modo errado e, no
**arquivo** de PowerPoint editável, "90 %" com espaço, número fora do centro do
círculo e texto deslocado na vertical. A tela das antigas continua igual, pixel a pixel.

## Marca do slide

`content.design = { v: 1, model, identity, seed, lang? }`

- `model`: `original` ou `studio`.
- `identity`: `escolar`, `academico`, `cientifico`, `corporativo`, `marketing`, `criativo`, `pitch` (derivada do tipo).
- `seed`: varia a composição entre apresentações e é igual em todos os slides do deck.
- `lang`: idioma dos textos fixos ("Fonte", "Referências", "Não confunda"); ausente = português.

Quem lê ou grava usa só `_shared/designModel.ts`. Marca de versão desconhecida
conta como ausente. Slide novo no editor herda a marca do deck. O chat e a
mesclagem preservam a marca porque partem do conteúdo anterior.

## Módulos

| Arquivo | Responsabilidade |
| --- | --- |
| `_shared/designModel.ts` | Marca, normalização da escolha do formulário, identidade a partir do tipo |
| `_shared/typeIdentity.ts` | Tabela dos sete tipos: roteiro, regras de conteúdo, diagramas, fontes, paletas, decoração, movimento |
| `_shared/deckFields.ts`, `_shared/deckContent.ts` | Campos novos do slide (cartões, indicadores, galeria, recado, fonte, referências) e a leitura segura deles |
| `_shared/arrangement.ts` | O que vira protagonista e onde fica; diz quando dois slides parecem o mesmo |
| `_shared/layoutPicker.ts` | Escolha do modelo de página com memória e semente; opções que o editor oferece |
| `_shared/palette.ts` | Paleta completa a partir do tema (superfícies, textos, linhas, cores de gráfico), com contraste AA garantido |
| `_shared/honesty.ts` | Rótulo de dado ilustrativo, citação sem autor recusada, referências só com o que veio do usuário ou já está citado |
| `_shared/deckComposer.ts` | Composição do deck na geração |
| `_shared/deckEdit.ts`, `_shared/editDirector.ts` | O mesmo acerto depois de uma edição pelo chat |
| `src/components/deck/` | Desenho dos slides com marca: `kit` (medidas e entrada), `blocks`, `diagrams`, `chart`, `layouts`, `scenes`, `original` e `studio/` (um arquivo por tipo) |
| `src/components/generate/DesignModelPicker.tsx` | Escolha no formulário, com um desenho genérico e fixo de cada modelo |
| `src/components/editor/DeckPanels.tsx` | Painéis do editor para os slides com marca |
| `scripts/deck-bench/` | Bancada: monta decks, mede, captura e compara com versões antigas |

## Layouts

Vocabulário dos slides com marca, igual nos dois modelos: `title-content`,
`two-columns`, `centered`, `image-left`, `image-right`, `full-image`, `quote`,
`data-chart`, `stat-highlight`, `visual-hero`, `diagram-full` e, novos,
`section`, `statement`, `cards`, `metrics`, `gallery`, `closing`. Cada um tem
dois arranjos em `content.layout_variant` (`a` e `b`).

| Layout novo | Quando entra | Conteúdo |
| --- | --- | --- |
| `section` | abertura de parte | título, subtítulo, número da parte |
| `statement` | uma frase é o slide | frase curta em tamanho grande |
| `cards` | 2 a 6 ideias independentes | `cards: [{ label, detail, icon }]` |
| `metrics` | 2 a 4 números do mesmo assunto | `metrics: [{ value, label }]` |
| `gallery` | 2 a 4 fotos que se completam | `gallery: [{ image_query, caption, image_url, asset }]` |
| `closing` | último slide | mensagem final, próximos passos, referências |

Regras da composição: nunca o mesmo arranjo em slides vizinhos; lado da imagem
alterna; decoração não se repete em slides vizinhos; cantoneiras em no máximo
15% dos slides; imagem pedida = imagem exibida, inclusive na galeria, que conta
na cota da apresentação; o que o slide tem nunca some, mesmo que o modelo de
página pedido não combine com o conteúdo.

Diagramas: de 9 para 18. Entraram `PIPELINE`, `WORKFLOW`, `SEQUENCE`, `LOOP`,
`EVOLUTION`, `PROGRESSION`, `FEATURE_COMPARISON`, `SCALE_COMPARISON` e
`LAYERED_VIEW`. Continuam desligados os que dependem de imagem com marcadores,
os grafos de sistema e os retirados por instabilidade.

## Identidades do modelo Estúdio

| Tipo | Superfície | Fontes | Assinatura visual | Movimento |
| --- | --- | --- | --- | --- |
| Escolar | claro e colorido | Fredoka + Nunito | colinas, sol, cartões muito arredondados com ícone | médio |
| Acadêmico | página quase branca | Newsreader + Source Sans 3 | coluna de margem com fio, nota lateral, página numerada | baixo |
| Científico | papel milimetrado | IBM Plex Sans + IBM Plex Mono | grade, réguas, "Figura n", unidade e fonte | baixo |
| Corporativo | branco com bloco cheio | Plus Jakarta Sans | meio bloco de cor, faixa de destaque, indicadores e roadmap | baixo |
| Marketing | blocos de cor | Archivo Black + Outfit | palavra gigante, tela dividida | alto |
| Criativo | papel claro | Instrument Serif + Outfit | título itálico inclinado, foto colada, traço contínuo | alto |
| Pitch | escuro e limpo | Unbounded + Sora | número enorme, blocos proporcionais, rota que avança | médio |

O assunto escolhe a paleta e o par de fontes dentro do repertório do tipo; com
tema fixo escolhido no formulário, a estrutura é a do tipo e as cores são as do
usuário. O roteiro e as regras de texto de cada tipo valem nos dois modelos.

## Conteúdo honesto

A instrução da IA continua proibindo dado, citação e referência inventados. O
código garante o que dá para verificar:

- gráfico sem fonte recebe o rótulo visível "Dados ilustrativos";
- citação sem autor não vira slide de citação;
- número sem fonte que não está no pedido do usuário gera um aviso nas notas do orador;
- a lista de referências só reúne o que o usuário escreveu e o que os próprios slides citam. Sem nenhuma, o slide final não mostra lista e as notas pedem as referências.

O código não tem como provar que uma fonte citada pela IA existe. Isso continua
sendo conferência de quem apresenta.

## Critérios de aceite e resultado

Medido na bancada em 56 decks por modelo (7 tipos × clássico e dinâmico × com e
sem imagens × textos curtos e longos; 680 slides por modelo).

| Critério | Antes | Agora, nos dois modelos |
| --- | --- | --- |
| Texto cortado, fora do slide ou sobre outro texto | 56 casos em 280 slides | 0 em 1.360 |
| Texto abaixo do contraste AA (4,5; 3,0 para texto grande) | 109 casos | 0 |
| Texto de conteúdo com menos de 26 px em 1920 (13 pt) ou fonte com menos de 20 px (10 pt) | 1.114 casos | 0 |
| Mesmo arranjo em slides seguidos | 12 casos | 0 |
| O mesmo conteúdo nos sete tipos do Estúdio | um desenho só | sete desenhos |
| Apresentações antigas na tela | — | 1.020 de 1.020 slides idênticos aos da versão 456626a |

Também sem problemas:

- os oito temas fixos (680 slides por modelo);
- o catálogo com todos os modelos de página, capas, gráficos e diagramas (127
  desenhos por tamanho de texto e por tipo; 2.540 slides);
- slides lotados, com foto, desenho com o máximo de itens, texto, tópicos,
  recado, fonte e referências juntos (100 desenhos por tamanho de texto, por
  tipo e por modelo; 2.800 slides).

A geração limita o texto de cada página, então o slide lotado só aparece quando
alguém acrescenta conteúdo depois, no editor ou no chat. Nele o texto pode ficar
menor que 26 px, mas nada é cortado nem fica por cima de outra coisa.

### Quem cede quando falta espaço

Cada desenho diz a altura de que precisa (`data-b`) e a área onde está
(`data-box`); o ajuste mede os dois junto com os textos. A ordem é: primeiro o
corpo do texto e o respiro diminuem até o piso (26 px); só depois, e tudo junto,
passa do piso. Ao lado de um gráfico, de cartões ou de um diagrama, a foto ocupa
um terço do slide em vez de metade.

O texto muda o espaço do desenho, e o desenho pode mudar o do texto. Depois de
três voltas o texto só diminui: sem isso, os dois se alternavam para sempre e o
desenho ficava torto (`src/test/deckFit.test.tsx`).

## Situação das etapas

| Etapa | Situação |
| --- | --- |
| 0 · Bancada de testes visuais | feita |
| 1 · Marca do slide e correções isoladas | feita |
| 2 · Base visual (paletas, fontes, escala de texto, capas) | feita |
| 3 · Modelos de página e sequência com memória | feita |
| 4 · Diagramas, de 9 para 18 | feita |
| 5 · Modelo Estúdio, opção no formulário, editor, chat, falas, PDF e PowerPoint | feita |
| **Pausa** para avaliação visual dos dois modelos | agora |
| 6 · Modo dinâmico: cartões, nós, imagens e formas que permanecem e se transformam entre slides | depois da avaliação |
| 7 · Construção dentro do slide em ordem de leitura | depois da avaliação |
| 8 · Vídeo como conteúdo, com imagem de reserva | depois da avaliação |
| 9 · PowerPoint com transições e fontes mais fiéis | depois da avaliação |
| 10 · Validação final e desempenho no celular | depois da avaliação |

## O que aplicar na Lovable

Não há segredo novo nem mudança de estrutura no banco; a única migração publica
os textos da Central de Ajuda. O site entra **antes** das funções: assim, quando
a primeira apresentação com marca nascer, a tela já sabe desenhá-la. Depois do
merge na `main`, o bloco abaixo pode ser colado inteiro no chat da Lovable:

```text
Contexto: o repositório recebeu os dois modelos de design do motor principal
(v1) do SlideAI: "Original" e "Estúdio". O código já está pronto, revisado e
testado. NÃO reescreva, refatore nem "corrija" arquivos de código. A tarefa é
publicar o que não entra por commit, validar e me reportar. Se alguma etapa
falhar, pare e me mostre o erro exato.

Não altere tabelas, funções de crédito/cobrança/estorno, políticas,
config.toml, verify_jwt nem secrets.

ETAPA 1 — Build e testes
  1. npm install
  2. npm run build → deve terminar sem erro
  3. npm test → todos passando. Me mostre o resumo.

ETAPA 2 — Publicar o site (Publish → Update)

ETAPA 3 — Deploy de TRÊS edge functions, nesta ordem (os módulos de
supabase/functions/_shared vão juntos no bundle):
  - chat-editor
  - regenerate-speeches
  - generate-presentation
Nenhuma outra função mudou.

ETAPA 4 — Migração de conteúdo da Central de Ajuda
  supabase/migrations/20261229000100_help_center_design_models.sql
  (só grava textos em help_articles e nos links do catálogo de erros)

ETAPA 5 — Verificação funcional (conta de teste, motor v1 = padrão)
  a) Gere "Fotossíntese", 10 slides, tipo Escolar, modelo Original, imagens
     ligadas, tema "De acordo com o tema". Esperado: nenhuma página repetida em
     sequência e todas as fotos aparecendo.
  b) Gere o mesmo pedido com o modelo Estúdio. Esperado: visual claro com
     colinas e sol, letra arredondada.
  c) No editor da segunda, abra um slide e troque o desenho na aba Layout.
     Peça no chat "transforme o slide 3 em cartões". Desfaça.
  d) Exporte em PDF e em PowerPoint.
  e) Abra uma apresentação ANTIGA: ela tem de estar igual a antes.
  f) Rode e me mostre:
     SELECT created_at, status, metadata->>'design_model' AS modelo,
            metadata->'layouts' AS paginas, metadata->'dropped' AS descartados,
            metadata->'tokens' AS tokens, actual_cost_usd, duration_ms
       FROM public.generation_logs
      ORDER BY created_at DESC LIMIT 3;

Não mude código para "melhorar" nada que eu não pedi. Se algo divergir do
esperado, descreva o que viu e pare.
```
