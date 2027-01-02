# Bancada de slides

Desenha apresentações de teste com o mesmo componente do app (`SlideRenderer`)
e mede o que costuma quebrar: texto cortado, fora do slide ou sobre outro
texto, contraste abaixo do AA, letra pequena, desenho fora da medida da sua
caixa, rótulos vizinhos em linhas diferentes e layout repetido em sequência.
Não chama a IA, o banco nem a busca de imagens: o texto vem de `content.ts` e as
fotos são sintéticas.

O Playwright vem da instalação global:

```bash
export NODE_PATH=$(npm root -g)
```

Medir e capturar:

```bash
node --experimental-strip-types scripts/deck-bench/run.ts --models original,studio --types escolar,pitch
```

Conferir todos os modelos de página, variações, gráficos e diagramas:

```bash
node --experimental-strip-types scripts/deck-bench/run.ts --catalog 1 --types corporativo
```

Conferir slides lotados, com tudo o que o editor deixa pôr num slide só (foto,
desenho com o máximo de itens, texto, tópicos, recado, fonte e referências):

```bash
node --experimental-strip-types scripts/deck-bench/run.ts --catalog cheio --types corporativo --lens longo
```

Conferir que as apresentações antigas continuam iguais às de uma versão
anterior, pixel a pixel, na tela e (`--como arquivo`) no que sai em PDF e imagem:

```bash
node --experimental-strip-types scripts/deck-bench/compare-legacy.ts --ref 456626a
```

Conferir o movimento: cada troca do modo dinâmico, na ida, na volta e passando
correndo (`--check quadros`, com uma folha de fotos por deck), e o ritmo dos
quadros num celular simulado (`--check ritmo`). No meio da troca, nenhuma forma
pode viajar dentro de um bloco apagado nem crescer fora da linha dela. Com
`--catalog 1`, passa por todos os desenhos em vez dos decks:

```bash
node --experimental-strip-types scripts/deck-bench/motion.ts --models studio --types corporativo
```

Conferir os slides de vídeo: quando toca, quando para e a volta para a capa:

```bash
node --experimental-strip-types scripts/deck-bench/clip.ts
```

Conferir o PowerPoint: gera o arquivo como o app gera, confere nomes, entradas e
transições de cada slide e, com o LibreOffice e o `pdftoppm` instalados, compara
o desenho do arquivo e o do PDF com a tela:

```bash
node --experimental-strip-types scripts/deck-bench/pptx.ts --models studio --types corporativo
```

As capturas ficam em `node_modules/.cache/deck-bench/` (fora do git). As opções
de cada comando estão no topo do arquivo.
