# Dois modelos de design no motor principal (v1)

## Objetivo

Quem gera escolhe, no formulário, entre dois modelos de design:

- **Original** (padrão): o visual atual, com as correções e os aprimoramentos do diagnóstico de 12/2026.
- **Estúdio**: o visual novo, em que cada um dos sete tipos de apresentação tem identidade própria.

Pedido que originou esta rodada: aplicar as correções no modelo atual e
acrescentar o novo como opção na geração, sem trocar o visual de quem já usa.

**Fica de fora:** motor v2 (Dev Mode), cobrança, créditos e estorno, migração
de estrutura do banco e novas chamadas de IA.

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
ignorado nos slides com foto e slide criado pelo botão "+" no modo errado. Nos
**arquivos**: a foto sai parada (o PDF a capturava no meio do zoom lento) e, no
PowerPoint editável, "90 %" com espaço, número fora do centro do círculo, texto
deslocado na vertical e subtítulo fino onde a fonte pesada não está instalada. O
PowerPoint das antigas também ganhou as trocas de slide.
A tela delas continua igual, pixel a pixel.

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
| `src/components/deck/continuity.ts` | Modo dinâmico: qual forma do slide novo continua qual forma do anterior |
| `src/lib/slideShapes.ts` | PowerPoint: tira do desenho as formas que viram objetos |
| `src/lib/pptxObjects.ts` | PowerPoint: cria os objetos e dá a cada um o nome que o liga ao slide seguinte |
| `src/lib/pptxMotion.ts` | PowerPoint: trocas de slide, entradas, degradês, cantos e fontes que a biblioteca não escreve |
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

## Movimento

Vale para os slides com marca; os antigos seguem com as animações de antes.

### Entre slides, no modo dinâmico

Cada forma (cartão, nó, barra, painel, filete, foto) ocupa um lugar com nome no
slide: `item-0`, `panel`, `photo`. Na troca, o lugar novo herda a identidade de
um lugar do slide anterior, e a forma viaja, cresce e muda de cor em vez de sumir
e aparecer. Quem herda de quem, nesta ordem:

1. itens com o mesmo nome nos dois slides;
2. o item que virou assunto do slide seguinte (o cartão "Colheita" vira o slide
   "Colheita") e a volta;
3. se só um dos dois tem foto, ela e o primeiro item livre: o cartão cresce com
   a cor dele até o lugar da foto e só então a foto aparece; na volta, a foto
   encolhe e vira o cartão;
4. os demais, na ordem de leitura.

Uma linha de tópico também é um lugar, sem cor própria: o cartão encolhe até ela
e se desfaz quando o texto chega, e na volta o cartão nasce da linha.

Gráfico de barras: cada cartão vira uma barra. Linha, área e fatia são desenho, e
quem viaja é o painel do gráfico, que sai do primeiro cartão ou vira ele.

Forma e texto são separados: a forma se transforma, e o texto troca por cima, sem
esticar; o título solto no fundo passa por cima das formas. Uma forma que viaja
nunca fica dentro de um bloco que ainda está surgindo, nem vira um bloco da cor
do fundo, senão ninguém a vê. São no máximo oito itens ligados por slide. Nada
disso é gravado: é calculado na hora, e por isso vale para qualquer ordem de
navegação e depois de editar. O roteiro do modo dinâmico pede à IA slides
vizinhos que dividam itens, na mesma chamada de sempre.

O modo clássico não liga formas: usa as trocas cinematográficas, agora sem cair
nas proibidas quando o filtro esvazia a lista.

### Dentro do slide

Um padrão só, em `kit.tsx`: a mesma curva, a posição na leitura decide a vez de
cada elemento e a energia do tipo (1 no Acadêmico, no Científico e no
Corporativo; 3 no Marketing e no Criativo) decide duração e intervalo, sempre
perto de meio segundo. O título entra primeiro; no modo dinâmico, o texto espera
as formas chegarem, e a foto não, para a tela nunca ficar vazia no meio da troca.
Conectores se desenham, barras crescem da base, números contam quando aparecem.
Com movimento reduzido ligado no sistema, o slide aparece pronto.

## Vídeo como conteúdo

Página `video`, nos dois modelos: tela ao lado do título ou de cinema, embaixo
dele. A **capa** do vídeo é a imagem do slide (`image_url`), então editor,
celular, PDF e PowerPoint sempre têm o que mostrar. O vídeo (`content.video`)
toca por cima só ao apresentar no computador, sem som, depois que o slide entrou,
e para quando ele sai. Se a busca não acha vídeo, ou se ele falha, fica a foto.

Na geração, a IA marca a cena que tem movimento real; no máximo um vídeo por
apresentação, dois a partir de 12 slides, sem chamada nova e sem crédito. No
editor e no chat dá para buscar, trocar e remover.

## PowerPoint

No arquivo editável, cartões, painéis, barras e fotos são objetos de verdade
sobre o fundo; o que não vira forma nativa sem perder qualidade (ícones,
conectores, decoração) vai como imagem.

| Na tela | No PowerPoint |
| --- | --- |
| Modo dinâmico | Transição **Transformar**; as formas ligadas têm o mesmo nome (`!!forma-1`) nos dois slides |
| Modo clássico | A transição do PowerPoint mais próxima de cada troca |
| Construção em ordem de leitura | Entrada automática, sem clique: esmaecer, ou "Apagar" no sentido em que a barra cresce |
| Vídeo | A capa |

**Não vai:** número contando, conector se desenhando ponto a ponto, zoom lento da
foto e o vídeo tocando. As fontes não são embutidas: sem a fonte instalada, o
PowerPoint usa outra do mesmo jeito (com serifa, sem serifa, de largura fixa), e
as que só existem pesadas vão marcadas como negrito, para a substituta não sair
fina. "Transformar" existe no Microsoft 365 e a partir do PowerPoint 2019; nos
outros, a troca é um esmaecer. O arquivo "em imagens" leva só a troca de slide.

O arquivo foi conferido com o validador do formato e no LibreOffice, que não toca
"Transformar". **Falta abrir no PowerPoint.**

### PDF e imagens

O capturador (html2canvas) pinta cada desenho SVG como imagem, com margem, giro e
opacidade aplicados duas vezes: no elemento e dentro da cópia. Nos slides com
marca, `styleDrawingsOnce` tira esses estilos da cópia. Nas antigas nada muda: o
arquivo delas continua como sempre foi.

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
| Rótulos de cartões vizinhos fora da mesma linha | 25 em 680 slides, na primeira versão destes modelos | 0 |
| O mesmo conteúdo nos sete tipos do Estúdio | um desenho só | sete desenhos |
| Forma que viaja escondida ou fora da linha dela, no modo dinâmico | 99 em 312 trocas, na primeira versão | 0 em 2.472 (624 de decks e 1.848 do catálogo) |
| Troca que termina com sobra do slide anterior, texto apagado ou forma fora do lugar, nos dois modos | — | 0 em 3.096 |
| Apresentações antigas na tela | — | 1.020 de 1.020 slides idênticos aos da versão 456626a |
| Apresentações antigas no arquivo, fora os slides com foto | — | 306 de 306 idênticos |
| Desenho do PDF comparado com a tela, em 1920 × 1080 | ícones com margem saíam cortados | igual, fora desvios menores que um pixel |
| Desenho do PowerPoint, aberto no LibreOffice, comparado com a tela | uma imagem só, sem peças | diferença de até 0,2% dos pixels, em 1.952 slides |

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

### No celular

Medido com `motion.ts --check ritmo`: tela de 844 × 475, processador 4× mais
lento e sem placa de vídeo, uma apresentação por vez. Conta cada quadro que demora
mais de 50 ms, da troca até o slide parar.

| | Estúdio | Original | Antes (versão 456626a) |
| --- | --- | --- | --- |
| Dinâmico, com imagens | 0,7% | 0,6% | 3,5% |
| Dinâmico, sem imagens | 0,5% | 0,5% | 4,3% |
| Clássico, com imagens | 1,0% | 1,0% | 4,0% |

O vídeo não toca no celular: vai a capa. A página de apresentação baixa 543 KB
comprimidos, 53 KB a mais que antes, por causa do desenho dos dois modelos; o
código de exportação continua vindo só quando alguém exporta.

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
| 6 · Modo dinâmico: cartões, nós, imagens e formas que permanecem e se transformam entre slides | feita |
| 7 · Construção dentro do slide em ordem de leitura | feita |
| 8 · Vídeo como conteúdo, com imagem de reserva | feita |
| 9 · PowerPoint com transições, formas próprias e entrada em ordem de leitura | feita |
| 10 · Validação final e desempenho no celular | feita |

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
  d) Gere "Plano de lançamento de um aplicativo", 12 slides, tipo Marketing,
     modelo Estúdio, modo Dinâmico, imagens ligadas. Apresente em tela cheia.
     Esperado: cartões e fotos viajam de um slide ao outro, sem piscar; se
     houver slide de vídeo, ele toca sem som e, se o vídeo não vier, fica a foto.
  e) Exporte em PDF e em PowerPoint.
  f) Abra uma apresentação ANTIGA: ela tem de estar igual a antes.
  g) Rode e me mostre:
     SELECT created_at, status, metadata->>'design_model' AS modelo,
            metadata->'layouts' AS paginas, metadata->'dropped' AS descartados,
            metadata->'tokens' AS tokens, actual_cost_usd, duration_ms
       FROM public.generation_logs
      ORDER BY created_at DESC LIMIT 3;

Não mude código para "melhorar" nada que eu não pedi. Se algo divergir do
esperado, descreva o que viu e pare.
```
