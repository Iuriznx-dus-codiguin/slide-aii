# Dois modelos de design no motor principal (v1): desenho técnico e plano

## Objetivo

Quem gera escolhe, no formulário, entre dois modelos de design:

- **Original** (padrão): o visual atual, com as correções e os aprimoramentos do diagnóstico de 12/2026.
- **Estúdio**: o visual novo, em que cada um dos sete tipos de apresentação tem identidade própria.

Pedido que originou esta rodada: aplicar as correções no modelo atual e
acrescentar o novo como opção na geração, sem trocar o visual de quem já usa.

**Fica de fora:** trocar o motor v2 (Dev Mode), cobrança, créditos e estorno,
migração de banco, novas chamadas de IA. Transições, construção animada dentro
do slide, vídeo como conteúdo e exportação com transições são as etapas 6 a 10,
depois da avaliação visual dos dois modelos.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Os dois modelos usam o **mesmo conteúdo** (mesmo esquema, mesmos layouts, mesma regra de mídia). O modelo só decide quem desenha. | Um compositor, um chat e um editor; o que se corrige em um vale nos dois. |
| O modelo viaja **dentro do slide** (`content.design`), não em coluna nova. | Editor, visualizador, exportação e página de compartilhamento já leem `content`; sem migração e sem mudar a função pública do banco. |
| Slide **sem** `content.design` = apresentação antiga: segue pelo caminho de antes, igual pixel a pixel. | Decks antigos não mudam. |
| Tamanhos em unidade do slide (`--su`): `1vw` nos antigos, `1cqw` nos novos. | O mesmo componente serve aos dois, e nos novos o texto tem o mesmo tamanho relativo no editor, na miniatura, no celular e na exportação. |
| Texto sempre em HTML; SVG só para formas. | O PowerPoint e o PDF medem o texto do HTML. |
| Nada de `filter: blur`, `mix-blend-mode`, `backdrop-filter` nem máscara nos desenhos novos. | Regra de desempenho do projeto e limite do html2canvas. |

Três correções valem também para decks antigos, porque eram defeito e não
estilo: número com separador de milhar ("1.840" virava "1.84"), movimento
reduzido ignorado nos slides com foto e slide criado pelo botão "+" no modo
errado.

## Marca do slide

`content.design = { v: 1, model, identity, seed }`

- `model`: `original` ou `studio`.
- `identity`: `escolar`, `academico`, `cientifico`, `corporativo`, `marketing`, `criativo`, `pitch` (derivada do tipo).
- `seed`: 0 a 9999, derivado do título; varia a composição entre apresentações e é igual em todos os slides do deck.

Quem lê ou grava usa só `_shared/designModel.ts`. Slide novo no editor herda a
marca do deck. O chat e a mesclagem preservam a marca porque partem do conteúdo
anterior.

## Módulos

| Arquivo | Responsabilidade |
| --- | --- |
| `_shared/designModel.ts` | Marca, normalização da escolha do formulário, identidade a partir do tipo |
| `_shared/typeIdentity.ts` | Tabela dos sete tipos: roteiro, regras de conteúdo, diagramas, fontes, paletas, decoração, movimento |
| `_shared/palette.ts` | Paleta completa a partir do tema (superfícies, textos, linhas, gradiente, seis cores de gráfico), com contraste AA garantido; paletas por assunto |
| `_shared/honesty.ts` | Rótulo de dado ilustrativo, citação sem autor recusada, lista de fontes só com o que veio do usuário ou já está citado no deck |
| `_shared/deckComposer.ts` | Composição com memória (layout, variante, decoração, lado) e semente |
| `src/lib/slideSize.ts` | Unidade do slide |
| `src/components/slides/*` | Layouts novos no modelo Original |
| `src/components/studio/*` | Modelo Estúdio |
| `src/components/generate/DesignModelPicker.tsx` | Escolha no formulário, com prévia do tipo selecionado |
| `scripts/deck-bench/` | Bancada: monta decks, mede e captura |

## Layouts

Vocabulário dos slides com marca, igual nos dois modelos:
`title-content`, `two-columns`, `centered`, `image-left`, `image-right`,
`full-image`, `quote`, `data-chart`, `stat-highlight`, `visual-hero`,
`diagram-full` e, novos, `section`, `statement`, `cards`, `metrics`, `gallery`,
`closing`. Cada um tem variantes em `content.layout_variant`.

| Layout novo | Quando entra | Conteúdo |
| --- | --- | --- |
| `section` | abertura de parte | título, subtítulo, número da parte |
| `statement` | uma frase é o slide | frase curta em tamanho grande |
| `cards` | 2 a 4 tópicos no formato "Termo: explicação" | tópicos em cartões com ícone |
| `metrics` | 2 a 4 números do mesmo assunto | `metrics: [{ value, label }]` |
| `gallery` | três buscas de imagem no mesmo slide | `gallery: [{ query, caption, image_url, asset }]` |
| `closing` | último slide | mensagem final, próximos passos, fontes |

Regras da composição: nunca o mesmo par layout + variante em slides vizinhos;
lado da imagem alterna de verdade; decoração não se repete em slides vizinhos;
cantoneiras em no máximo 15% dos slides; imagem pedida = imagem exibida,
inclusive na galeria, que conta na cota da apresentação.

## Identidades do modelo Estúdio

| Tipo | Superfície | Fontes | Assinatura visual | Roteiro | Movimento |
| --- | --- | --- | --- | --- | --- |
| Escolar | claro e colorido | Fredoka + Nunito | colinas, sol, cartões muito arredondados com ícone | pergunta, conceito, exemplo do dia a dia, passo a passo, não confunda, palavras novas, revisão | médio |
| Acadêmico | página quase branca | Newsreader + Source Sans 3 | coluna de margem com fio, nota lateral | contexto, objetivo, método, resultados, limites, conclusão, referências | baixo |
| Científico | papel milimetrado | IBM Plex Sans + IBM Plex Mono | grade, eixos, "Figura n", unidade e fonte | hipótese, protocolo, medidas, comparação, limites | baixo |
| Corporativo | branco com bloco cheio | Plus Jakarta Sans | meio bloco de cor, faixa de destaque, indicadores e roadmap | resumo, indicadores, análise, roadmap, riscos, decisão | baixo a médio |
| Marketing | blocos de cor | Archivo Black + Outfit | palavra gigante cortada na borda, tela dividida | gancho, promessa, prova, oferta, chamada | alto |
| Criativo | papel claro | Instrument Serif + Outfit | título itálico inclinado, mosaico, traço | impacto, partes, galeria, fecho autoral | alto |
| Pitch | escuro e limpo | Unbounded + Sora | número enorme, blocos proporcionais, linha de rota | problema, solução, mercado, tração, time, pedido | médio |

O assunto escolhe a paleta e o par de fontes dentro do repertório do tipo; com
tema fixo escolhido no formulário, a estrutura é a do tipo e as cores são as do
usuário.

## Conteúdo honesto

A instrução da IA continua proibindo dado, citação e referência inventados. O
código garante o que dá para verificar:

- gráfico sem fonte recebe o rótulo visível "Dados ilustrativos";
- citação sem autor não vira slide de citação;
- número sem fonte que não está no pedido do usuário gera um aviso nas notas do orador;
- a lista de fontes só reúne o que o usuário escreveu e o que os próprios slides citam. Sem nenhuma, o slide final não mostra lista e as notas pedem as referências.

O código não tem como provar que uma fonte citada pela IA existe. Isso continua
sendo conferência de quem apresenta.

## Critérios de aceite

Medidos em 56 decks (7 tipos × clássico e dinâmico × com e sem imagens × textos
curtos e longos) em cada modelo:

- nenhum texto cortado, fora do slide ou sobre outro texto;
- nenhum par layout + variante repetido em sequência;
- nenhum texto abaixo do contraste AA (4,5; 3,0 para texto grande);
- menor texto de conteúdo com 26 px em 1920 (13 pt) e fontes com 20 px (10 pt);
- o mesmo conteúdo nos sete tipos dá sete composições no Estúdio;
- decks antigos idênticos às capturas de antes, fora as três correções;
- testes, tipos e build passando.

## Plano

Cada etapa termina com testes, bancada e commit.

**Etapa 0 · Bancada.** Criar `scripts/deck-bench/` (conteúdo dos sete tipos,
banco simulado, captura, medição, comparação com decks antigos). Capturar os
decks antigos no código de antes. Pronto quando a bancada reproduz os problemas
do diagnóstico.

**Etapa 1 · Marca e correções.** `designModel.ts`; leitura de número com
milhar; movimento reduzido; slide novo herda modo e marca; fonte por palavra
inteira; fonte de destaque em capas e slides com foto; transição proibida nunca
sorteada; saída neutra dos elementos no modo dinâmico; título legível sobre
foto; lado da foto pedido pelo compositor.

**Etapa 2 · Base visual do Original.** Unidade do slide e escala de texto;
`palette.ts` e cores de gráfico derivadas; par de fontes por tipo e assunto,
obrigatório na resposta da IA; capa sem desfoque animado.

**Etapa 3 · Modelos e sequência.** Seis capas com imagem; layouts novos;
memória e semente na composição; decoração sem repetição; galeria na cota.

**Etapa 4 · Diagramas.** De 9 para 18: entram `PIPELINE`, `WORKFLOW`,
`SEQUENCE`, `LOOP`, `EVOLUTION`, `PROGRESSION`, `FEATURE_COMPARISON`,
`SCALE_COMPARISON` e `LAYERED_VIEW`, cada um com desenho distinto. Continuam
desligados os que dependem de imagem com marcadores e os grafos.

**Etapa 5 · Estúdio.** `typeIdentity.ts` alimentando direção, roteiro,
conteúdo e composição; `src/components/studio/`; opção no formulário; editor,
chat, PDF e PowerPoint com o modelo novo.

**Pausa** para avaliação das capturas dos sete tipos nos dois modelos. Depois:
6 modo dinâmico, 7 construção dentro do slide, 8 vídeo como conteúdo,
9 exportações, 10 validação final.

## Pontos de atenção na revisão

- Slide de deck antigo editado pelo chat ou com slide novo inserido: continua no caminho antigo.
- Deck novo aberto com o site antigo em cache: conteúdo desconhecido não pode quebrar a tela.
- Título muito longo ou com uma palavra só no modelo de palavra gigante.
- Tema fixo claro ou escuro em qualquer identidade.
- Deck sem imagens, sem gráficos e com 5 slides.
