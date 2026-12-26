// Páginas de conteúdo para busca: duas páginas das palavras-chave principais
// (/slides-com-ia e /powerpoint-com-ia) e os guias (/guias/<slug>).
//
// Por quê: o site tinha só a home para buscas como "slides com IA". Cada página
// aqui responde a uma intenção diferente, com conteúdo próprio e útil (passo a
// passo, tabelas, exemplos e FAQ), e leva ao gerador. Regras do conteúdo, as
// mesmas da Central de Ajuda: português do Brasil, frases curtas, nada de
// recurso que o produto não tem, preços e limites tirados das constantes de
// cobrança (src/lib/cakto.ts → supabase/functions/_shared/plans.ts).
//
// Marcação nos textos: [rótulo](/caminho) vira link e **texto** vira negrito
// (src/components/content/RichText.tsx).
import {
  CREDITS_PER_SLIDE,
  FAMILY_MONTHLY_CREDITS,
  MAX_SLIDES,
  MIN_DECK_CREDITS,
  MIN_DECK_LABEL,
  MIN_SLIDES,
  PLAN_PRICES,
  SINGLE_PURCHASE_CREDITS,
  SPEECHES_CREDITS,
} from "@/lib/cakto";

export type ContentBlock =
  | { type: "p"; text: string }
  | { type: "ul"; items: string[] }
  | { type: "ol"; items: string[] }
  | { type: "table"; head: string[]; rows: string[][] }
  | { type: "pre"; text: string };

export interface ContentSection {
  id: string;
  title: string;
  blocks: ContentBlock[];
}

export interface ContentPageData {
  path: string;
  kind: "landing" | "guide";
  /** Nome curto: trilha de navegação, cards e links. */
  name: string;
  /** <title>, até 60 caracteres. */
  seoTitle: string;
  /** Meta description, entre 120 e 160 caracteres. */
  metaDescription: string;
  h1: string;
  lead: string[];
  /** Resumo de uma ou duas frases para os cards da página de guias. */
  summary: string;
  sections: ContentSection[];
  faq: { q: string; a: string }[];
  related: { to: string; label: string }[];
}

export { CONTENT_PAGES_UPDATED } from "@/lib/contentPaths";

const fmt = (n: number) => n.toLocaleString("pt-BR");
const EDU = FAMILY_MONTHLY_CREDITS.edu;
const PRO = FAMILY_MONTHLY_CREDITS.pro;
const SINGLE_DECKS = Math.floor(SINGLE_PURCHASE_CREDITS / MIN_DECK_CREDITS);

/** Seção de preços das páginas de palavra-chave, sempre com os valores vigentes. */
const pricingSection = (title: string): ContentSection => ({
  id: "precos",
  title,
  blocks: [
    {
      type: "p",
      text: `Criar a conta é grátis, e o custo aparece antes de você gerar. Cada apresentação custa ${CREDITS_PER_SLIDE} créditos por slide, mais a profundidade do texto e, se quiser, ${SPEECHES_CREDITS} créditos pelas falas dos apresentadores. A menor apresentação (${MIN_DECK_LABEL}) custa ${MIN_DECK_CREDITS} créditos.`,
    },
    {
      type: "table",
      head: ["Opção", "Preço", "Créditos"],
      rows: [
        ["Créditos avulsos, sem assinatura", PLAN_PRICES.single, `${fmt(SINGLE_PURCHASE_CREDITS)} créditos permanentes`],
        ["EDU, para estudantes e professores", PLAN_PRICES.edu_mensal, `${fmt(EDU)} créditos por mês`],
        ["PRO, para uso frequente", PLAN_PRICES.mensal, `${fmt(PRO)} créditos por mês`],
      ],
    },
    {
      type: "p",
      text: "Não há plano gratuito para gerar. Editar, trocar imagens, usar o assistente de IA e exportar não consomem créditos. Detalhes em [planos e preços](/ajuda/planos-e-precos) e [quanto custa cada apresentação](/ajuda/custo-por-apresentacao).",
    },
  ],
});

export const CONTENT_PAGES: ContentPageData[] = [
  {
    path: "/slides-com-ia",
    kind: "landing",
    name: "Slides com IA",
    seoTitle: "Slides com IA em Português: Crie em 1 Minuto | SlideAI",
    metaDescription: `Crie slides com IA em português: descreva o tema e receba de ${MIN_SLIDES} a ${MAX_SLIDES} slides com roteiro, imagens e gráficos, prontos para editar e exportar em PowerPoint.`,
    h1: "Slides com IA: crie slides com inteligência artificial em português",
    lead: [
      "Fazer slides com IA é descrever o que você quer apresentar e deixar a inteligência artificial montar a primeira versão: estrutura, textos, imagens, gráficos e layout. No SlideAI isso leva cerca de um minuto, em português, e tudo continua editável.",
      "Abaixo estão o passo a passo, o que vem pronto, exemplos de temas, dicas e quanto custa.",
    ],
    summary: "Como funciona um gerador de slides com IA, passo a passo, exemplos de temas e preços do SlideAI.",
    sections: [
      {
        id: "o-que-e",
        title: "O que é um gerador de slides com IA",
        blocks: [
          { type: "p", text: "Um gerador de slides com IA transforma um tema ou um texto em uma apresentação pronta. Em vez de começar de um arquivo em branco, você descreve o assunto, o público e o objetivo, e a IA organiza o conteúdo em slides com títulos, tópicos, imagens e gráficos." },
          { type: "p", text: "A diferença para um modelo pronto é que o conteúdo é escrito para o seu tema. A diferença para um chat de IA comum é que o resultado já sai diagramado, no formato de apresentação, pronto para apresentar ou exportar." },
        ],
      },
      {
        id: "como-fazer",
        title: "Como fazer slides com IA no SlideAI",
        blocks: [
          {
            type: "ol",
            items: [
              "**Escreva o tema.** Uma frase com o assunto central, como “Energia solar para pequenas empresas”.",
              "**Conte o contexto.** Na descrição, diga quem vai assistir, o objetivo, os tópicos que não podem faltar e os dados reais que quer usar.",
              `**Escolha o formato.** De ${MIN_SLIDES} a ${MAX_SLIDES} slides, o tipo de apresentação (aula, TCC, corporativo, pitch e outros) e o idioma: português, inglês ou espanhol.`,
              "**Gere.** Você vê o custo em créditos antes de confirmar, e a apresentação fica pronta em cerca de um minuto.",
              "**Revise e ajuste.** Edite textos, imagens e layout no editor, ou peça mudanças em português ao assistente de IA, como “resuma o slide 7 em três tópicos”.",
              "**Apresente ou exporte.** Use o modo apresentação, compartilhe um link público ou baixe em PowerPoint (.pptx), PDF ou imagem.",
            ],
          },
          { type: "p", text: "O passo a passo completo, com todas as opções do formulário, está em [como gerar uma apresentação](/ajuda/como-gerar-apresentacao)." },
        ],
      },
      {
        id: "o-que-vem-pronto",
        title: "O que vem pronto em cada apresentação",
        blocks: [
          {
            type: "ul",
            items: [
              "Roteiro com começo, meio e fim, organizado pelo tipo de apresentação.",
              "Títulos e textos de cada slide, na profundidade que você escolher: curto, equilibrado ou longo.",
              "Imagens do banco Pexels ou geradas por IA, escolhidas para cada slide e trocáveis no editor.",
              "Gráficos quando o tema tem dados, a partir dos números que você informar.",
              "Layout e tema visual: o Tema inteligente escolhe cores e fontes pelo assunto, ou você escolhe um tema fixo.",
              "Falas dos apresentadores (opcional): o roteiro do que dizer em cada slide, para até 8 apresentadores.",
            ],
          },
        ],
      },
      {
        id: "comparacao",
        title: "Slides com IA ou do jeito tradicional?",
        blocks: [
          {
            type: "table",
            head: ["", "Montar do zero", "Com o SlideAI"],
            rows: [
              ["Primeira versão", "Horas, conforme o tamanho", "Cerca de um minuto"],
              ["Estrutura", "Você define cada slide", "Sugerida pelo tipo de apresentação; você ajusta"],
              ["Design", "Formatação manual, slide a slide", "Layout e tema aplicados automaticamente"],
              ["Imagens", "Busca e download uma a uma", "Escolhidas para cada slide, trocáveis no editor"],
              ["Texto", "Escrito por você", "Primeira versão escrita pela IA; você revisa e completa"],
              ["Formato final", "Arquivo do programa usado", "Link público, PowerPoint, PDF ou imagem"],
            ],
          },
          { type: "p", text: "A IA acelera a primeira versão, mas não substitui a sua revisão: confira dados, datas e referências antes de apresentar." },
        ],
      },
      {
        id: "exemplos",
        title: "Exemplos de temas que funcionam bem",
        blocks: [
          {
            type: "ul",
            items: [
              "**Aula:** “Ciclo da água para o 6º ano, com exemplos do dia a dia e 3 perguntas de fixação”.",
              "**TCC:** “Defesa do TCC sobre evasão escolar no ensino médio, com metodologia, resultados e conclusão”, com o resumo do trabalho colado na descrição.",
              "**Trabalho:** “Resultados do 3º trimestre da equipe de vendas, com metas, desvios e plano para o próximo trimestre”.",
              "**Vendas:** “Apresentação comercial de um software de agendamento para clínicas, focada em reduzir faltas”.",
              "**Pitch:** “Pitch de uma startup de entregas sustentáveis para investidores anjo, com mercado, tração e pedido de captação”.",
            ],
          },
          { type: "p", text: "Mais exemplos e uma estrutura que funciona estão em [prompts para criar apresentação com IA](/guias/prompts-para-criar-apresentacao-com-ia). Se preferir, comece por um dos [modelos prontos](/templates)." },
        ],
      },
      {
        id: "dicas",
        title: "Dicas para slides melhores com IA",
        blocks: [
          {
            type: "ul",
            items: [
              "Dê os números reais na descrição. Sem eles, a IA usa exemplos genéricos que você terá de substituir.",
              "Ajuste o número de slides ao tempo de fala. Veja [quantos slides usar](/guias/quantos-slides-deve-ter-uma-apresentacao).",
              "Escolha o tipo certo: acadêmico, escolar, corporativo, marketing, criativo, científico ou pitch. Ele muda a estrutura da apresentação.",
              "Prefira texto curto para projetar e ative as falas se precisar de um roteiro do que dizer.",
              "Revise tudo antes de apresentar: textos gerados por IA podem conter imprecisões.",
            ],
          },
        ],
      },
      pricingSection("Quanto custa fazer slides com IA no SlideAI"),
    ],
    faq: [
      { q: "Existe IA grátis para fazer slides?", a: `No SlideAI, criar a conta é grátis, mas para gerar é preciso ter créditos. A opção mais simples são ${fmt(SINGLE_PURCHASE_CREDITS)} créditos avulsos por ${PLAN_PRICES.single}, sem assinatura, que rendem até ${SINGLE_DECKS} apresentações de ${MIN_DECK_LABEL}.` },
      { q: "A IA faz slides em português?", a: "Sim. O SlideAI é brasileiro e gera em português, inglês ou espanhol. Textos, falas e o assistente de edição funcionam em português." },
      { q: "Posso editar os slides que a IA criou?", a: "Sim. Você muda textos, imagens, gráficos, layout e a ordem dos slides no editor, ou pede ajustes em linguagem natural ao assistente de IA." },
      { q: "Os slides abrem no PowerPoint e no Google Slides?", a: "Sim. O arquivo .pptx exportado abre no PowerPoint, no Keynote e no Google Slides. Veja [como fazer PowerPoint com IA](/powerpoint-com-ia)." },
      { q: "A IA pode errar?", a: "Pode. Textos gerados por IA podem conter imprecisões, por isso tudo é editável. Informe dados reais na descrição e revise números, datas e referências antes de apresentar." },
    ],
    related: [
      { to: "/powerpoint-com-ia", label: "PowerPoint com IA" },
      { to: "/templates", label: "Modelos de apresentação" },
      { to: "/guias/como-fazer-uma-apresentacao", label: "Como fazer uma apresentação" },
      { to: "/ajuda/como-gerar-apresentacao", label: "Passo a passo no SlideAI" },
    ],
  },
  {
    path: "/powerpoint-com-ia",
    kind: "landing",
    name: "PowerPoint com IA",
    seoTitle: "PowerPoint com IA: Gere e Baixe em .pptx | SlideAI",
    metaDescription: "Faça PowerPoint com IA: descreva o tema, gere os slides em cerca de um minuto e baixe o arquivo .pptx editável para PowerPoint, Keynote ou Google Slides.",
    h1: "PowerPoint com IA: gere a apresentação e baixe em .pptx",
    lead: [
      "Com o SlideAI você não monta o PowerPoint slide por slide. A IA cria a apresentação a partir do seu tema e você baixa um arquivo .pptx editável, que abre no PowerPoint, no Keynote e no Google Slides.",
      "Veja o passo a passo, o que vai para o arquivo e quando vale usar PDF ou o link público.",
    ],
    summary: "Como gerar uma apresentação com IA e baixar em .pptx, o que vai para o arquivo e quando usar PDF ou link.",
    sections: [
      {
        id: "passo-a-passo",
        title: "Como fazer um PowerPoint com IA em 5 passos",
        blocks: [
          {
            type: "ol",
            items: [
              "**Crie sua conta** no SlideAI e abra o formulário de criação.",
              "**Descreva o tema e o contexto:** assunto, público, objetivo, tópicos obrigatórios e dados reais.",
              `**Escolha de ${MIN_SLIDES} a ${MAX_SLIDES} slides**, o tipo de apresentação e o tema visual, e gere. Leva cerca de um minuto.`,
              "**Revise no editor:** ajuste textos, imagens e gráficos, ou peça mudanças ao assistente de IA.",
              "**Clique em Exportar e escolha PowerPoint (.pptx).** O arquivo é baixado no seu computador ou celular.",
            ],
          },
          { type: "p", text: "Exportar não consome créditos: você pode baixar de novo depois de cada ajuste." },
        ],
      },
      {
        id: "o-que-vai-no-arquivo",
        title: "O que vai para o arquivo .pptx",
        blocks: [
          { type: "p", text: "O arquivo traz todos os slides, com títulos, textos, imagens e gráficos editáveis, nas cores e no layout do tema escolhido. Alguns recursos não existem no PowerPoint e mudam no arquivo:" },
          {
            type: "ul",
            items: [
              "**Animações avançadas** do SlideAI viram slides estáticos.",
              "**Fontes:** se o computador não tiver as fontes da apresentação (todas do Google Fonts, gratuitas), o PowerPoint usa outras. Instale as fontes ou abra o arquivo no Google Slides, que as carrega sozinho.",
              "**Posições pontuais** podem precisar de ajuste fino no PowerPoint.",
            ],
          },
          { type: "p", text: "Mais detalhes em [PPTX diferente do editor](/ajuda/pptx-diferente-do-editor)." },
        ],
      },
      {
        id: "formatos",
        title: "PowerPoint, PDF ou link: qual usar",
        blocks: [
          {
            type: "table",
            head: ["Formato", "Melhor para", "Observação"],
            rows: [
              ["PowerPoint (.pptx)", "Continuar editando no PowerPoint, Keynote ou Google Slides", "Animações avançadas ficam estáticas"],
              ["PDF", "Enviar, imprimir e arquivar com o visual fiel", "Não é editável"],
              ["Link público", "Apresentar com o visual completo e as animações, em qualquer dispositivo", "Precisa de internet"],
              ["Imagem (.png)", "Usar um slide em redes sociais ou documentos", "Exporta o slide que está na tela"],
            ],
          },
          { type: "p", text: "Veja todos os formatos em [exportar em PDF ou PPTX](/ajuda/exportar-pdf-pptx)." },
        ],
      },
      {
        id: "editar-depois",
        title: "Editar depois no PowerPoint ou no Google Slides",
        blocks: [
          { type: "p", text: "O arquivo exportado é um .pptx comum. No PowerPoint você pode aplicar o modelo da sua empresa, trocar fontes, reorganizar slides e acrescentar animações nativas. No Google Slides, abra o arquivo pelo Google Drive ou use Arquivo > Importar slides." },
          { type: "p", text: "Se ainda vai mexer bastante no conteúdo, ajuste antes no SlideAI: o assistente de IA reescreve textos, resume slides e muda o tom sem você precisar refazer a formatação." },
        ],
      },
      {
        id: "dicas",
        title: "Dicas para um PowerPoint melhor com IA",
        blocks: [
          {
            type: "ul",
            items: [
              "Informe os dados reais na descrição: os gráficos são gerados a partir deles.",
              "Use texto curto para projetar e deixe o detalhe para a fala; as falas dos apresentadores geram esse roteiro.",
              "Antes de apresentar em outro computador, abra o .pptx nele e confira as fontes.",
              "Leve também o PDF como plano B em sala ou evento sem internet.",
              "Na dúvida sobre a estrutura, veja [como fazer uma apresentação](/guias/como-fazer-uma-apresentacao).",
            ],
          },
        ],
      },
      pricingSection("Quanto custa fazer PowerPoint com IA no SlideAI"),
    ],
    faq: [
      { q: "Preciso ter o PowerPoint instalado?", a: "Não para criar: a apresentação é gerada e editada no navegador. Para editar o arquivo .pptx depois, use o PowerPoint, o Keynote ou o Google Slides, que é gratuito." },
      { q: "As animações vão para o PowerPoint?", a: "As animações avançadas do SlideAI viram slides estáticos no .pptx. Para apresentar com elas, use o link público ou o modo apresentação." },
      { q: "Posso usar o modelo da minha empresa?", a: "O SlideAI não importa modelos .pptx. Gere com um dos temas visuais e, depois de exportar, aplique o modelo da empresa no próprio PowerPoint." },
      { q: "Exportar para PowerPoint custa créditos?", a: "Não. As exportações não consomem créditos e podem ser feitas quantas vezes você quiser." },
      { q: "Dá para fazer pelo celular?", a: "Sim. O SlideAI funciona no navegador do celular: você gera, edita e exporta o .pptx, que abre no app do PowerPoint ou do Google Slides." },
    ],
    related: [
      { to: "/slides-com-ia", label: "Slides com IA" },
      { to: "/ajuda/exportar-pdf-pptx", label: "Exportar em PDF ou PPTX" },
      { to: "/templates", label: "Modelos de apresentação" },
      { to: "/guias/quantos-slides-deve-ter-uma-apresentacao", label: "Quantos slides usar" },
    ],
  },
  {
    path: "/guias/como-fazer-uma-apresentacao",
    kind: "guide",
    name: "Como fazer uma apresentação",
    seoTitle: "Como Fazer uma Apresentação de Slides em 7 Passos | SlideAI",
    metaDescription: "Aprenda a fazer uma apresentação de slides do zero: objetivo, público, estrutura, texto, visual, ensaio e um checklist final. Com exemplos e um atalho com IA.",
    h1: "Como fazer uma apresentação de slides: passo a passo",
    lead: [
      "Uma boa apresentação começa antes do primeiro slide: com o objetivo, o público e o tempo que você tem. Este guia mostra o caminho completo, do planejamento ao ensaio, com um checklist para revisar no fim.",
    ],
    summary: "Do objetivo ao ensaio: estrutura, texto, visual e um checklist para revisar antes de apresentar.",
    sections: [
      {
        id: "objetivo",
        title: "1. Defina o objetivo e o público",
        blocks: [
          { type: "p", text: "Escreva em uma frase o que o público deve saber, sentir ou fazer ao final. “Aprovar o orçamento do projeto” é um objetivo; “falar sobre o projeto” não é." },
          { type: "p", text: "Depois, pense em quem vai assistir: o que essas pessoas já sabem, o que esperam e quanto tempo têm. Uma banca de TCC, uma turma do 6º ano e uma diretoria pedem linguagens diferentes para o mesmo assunto." },
        ],
      },
      {
        id: "tempo",
        title: "2. Calcule quantos slides cabem no tempo",
        blocks: [
          { type: "p", text: "Uma referência comum é um slide a cada um ou dois minutos de fala, com variações pelo tipo de apresentação. Para 15 minutos, algo entre 8 e 15 slides costuma funcionar. A tabela completa está em [quantos slides deve ter uma apresentação](/guias/quantos-slides-deve-ter-uma-apresentacao)." },
        ],
      },
      {
        id: "estrutura",
        title: "3. Monte a estrutura: abertura, desenvolvimento e fechamento",
        blocks: [
          {
            type: "ul",
            items: [
              "**Abertura:** capa, um gancho (uma pergunta, um dado ou uma história curta) e o que o público vai ver.",
              "**Desenvolvimento:** os pontos principais, um por slide, na ordem que leva ao objetivo.",
              "**Fechamento:** o resumo do que importa, a conclusão ou o pedido, e o que acontece a seguir.",
            ],
          },
          { type: "p", text: "Antes de abrir qualquer programa, escreva os títulos dos slides numa lista. Se os títulos lidos em sequência contam a história, a estrutura está pronta." },
          { type: "p", text: "Os [modelos do SlideAI](/templates) trazem estruturas slide a slide para TCC, pitch, aula, relatório e outros formatos." },
        ],
      },
      {
        id: "texto",
        title: "4. Escreva pouco texto em cada slide",
        blocks: [
          {
            type: "ul",
            items: [
              "Uma ideia por slide, com um título que já diz a mensagem: “Vendas cresceram 12% com o novo canal”.",
              "Tópicos curtos em vez de parágrafos. O detalhe vai na sua fala ou nas notas do apresentador.",
              "Números com unidade, período e fonte.",
              "Evite ler o slide em voz alta: o público lê mais rápido do que você fala.",
            ],
          },
        ],
      },
      {
        id: "visual",
        title: "5. Cuide do visual",
        blocks: [
          {
            type: "ul",
            items: [
              "Contraste alto entre texto e fundo, principalmente para projetor.",
              "Letras grandes o suficiente para quem está no fundo da sala.",
              "Imagens que explicam algo, não só decoram.",
              "Um gráfico simples por mensagem, com destaque no dado que importa.",
              "O mesmo tema de cores e fontes em toda a apresentação.",
            ],
          },
        ],
      },
      {
        id: "exemplo",
        title: "Exemplo: estrutura de uma apresentação de 10 minutos",
        blocks: [
          { type: "p", text: "Para um tema como “Por que a escola deve adotar a coleta seletiva”, apresentado para a direção em 10 minutos, uma estrutura de 8 slides funcionaria assim:" },
          {
            type: "ol",
            items: [
              "Capa com o título e quem apresenta.",
              "O problema: quanto lixo a escola produz por semana e para onde ele vai.",
              "Por que isso importa: custo, meio ambiente e exemplo para os alunos.",
              "A proposta: lixeiras separadas, parceria com uma cooperativa e campanha com as turmas.",
              "Como implantar: etapas, responsáveis e prazos.",
              "Quanto custa e o que a escola economiza.",
              "Como medir o resultado nos primeiros três meses.",
              "O pedido: aprovar o piloto no próximo bimestre.",
            ],
          },
          { type: "p", text: "Repare que os títulos lidos em sequência já contam a história, e que o último slide diz exatamente o que se espera do público." },
        ],
      },
      {
        id: "ensaio",
        title: "6. Ensaie com cronômetro",
        blocks: [
          { type: "p", text: "Ensaie em voz alta, do começo ao fim, cronometrando. Marque onde você passa do tempo e corte ou junte slides. Se for apresentar em outro computador, teste o arquivo nele e leve um PDF como plano B." },
        ],
      },
      {
        id: "com-ia",
        title: "7. Use a IA para chegar mais rápido à primeira versão",
        blocks: [
          { type: "p", text: "Com um gerador de [slides com IA](/slides-com-ia), você descreve o tema, o público e o objetivo e recebe a estrutura, os textos, as imagens e os gráficos prontos para revisar. O tempo que iria para a formatação vai para o conteúdo e o ensaio." },
          { type: "p", text: "No SlideAI, a primeira versão fica pronta em cerca de um minuto e você ajusta tudo no editor ou conversando com o assistente de IA. Revise sempre: a IA acelera, mas a apresentação é sua." },
        ],
      },
      {
        id: "checklist",
        title: "Checklist antes de apresentar",
        blocks: [
          {
            type: "ul",
            items: [
              "O objetivo cabe em uma frase.",
              "Os títulos contam a história quando lidos em sequência.",
              "Cada slide tem uma ideia principal.",
              "Os números têm unidade, período e fonte.",
              "O texto é legível do fundo da sala.",
              "A apresentação cabe no tempo, com folga para perguntas.",
              "O arquivo foi testado no computador do evento, com um PDF de reserva.",
            ],
          },
        ],
      },
    ],
    faq: [
      { q: "Qual é a estrutura básica de uma apresentação?", a: "Abertura (capa, gancho e o que será apresentado), desenvolvimento (os pontos principais, um por slide) e fechamento (resumo, conclusão ou pedido, e próximos passos)." },
      { q: "Quanto texto colocar em um slide?", a: "Não há regra única, mas slides para projetar funcionam melhor com poucos tópicos curtos. Se o público precisa ler um parágrafo, ele para de ouvir você. O detalhe vai na fala." },
      { q: "Como fazer uma apresentação rápido?", a: "Defina objetivo, público e tempo, e use um gerador de slides com IA para a primeira versão. Depois revise o conteúdo e os dados e ensaie uma vez com cronômetro." },
    ],
    related: [
      { to: "/guias/quantos-slides-deve-ter-uma-apresentacao", label: "Quantos slides usar" },
      { to: "/guias/prompts-para-criar-apresentacao-com-ia", label: "Prompts para apresentação com IA" },
      { to: "/templates", label: "Modelos de apresentação" },
      { to: "/slides-com-ia", label: "Slides com IA" },
    ],
  },
  {
    path: "/guias/quantos-slides-deve-ter-uma-apresentacao",
    kind: "guide",
    name: "Quantos slides usar",
    seoTitle: "Quantos Slides Deve Ter uma Apresentação? Tabela | SlideAI",
    metaDescription: "Quantos slides usar em 5, 10, 15, 20, 30 ou 60 minutos de apresentação: tabela por duração e por tipo (TCC, aula, pitch, palestra) e o que muda a conta.",
    h1: "Quantos slides deve ter uma apresentação?",
    lead: [
      "Depende do tempo de fala, do tipo de apresentação e de quanto cada slide carrega. Uma referência prática é um slide a cada um ou dois minutos. Abaixo estão as faixas mais usadas por duração e por tipo, e os fatores que mudam a conta.",
    ],
    summary: "Tabelas por duração e por tipo de apresentação, e os fatores que aumentam ou diminuem o número de slides.",
    sections: [
      {
        id: "regra-geral",
        title: "A regra prática: um slide a cada 1 a 2 minutos",
        blocks: [
          { type: "p", text: "Na maioria das apresentações faladas, cada slide fica na tela entre um e dois minutos. Slides com gráfico, tabela ou ideia complexa pedem mais tempo; capa, transições e imagens de impacto passam mais rápido." },
          { type: "p", text: "Use a regra como ponto de partida e ajuste no ensaio: se você sempre passa do tempo, há slides demais ou texto demais por slide." },
        ],
      },
      {
        id: "por-duracao",
        title: "Quantos slides por tempo de apresentação",
        blocks: [
          {
            type: "table",
            head: ["Duração", "Faixa comum de slides"],
            rows: [
              ["5 minutos", "3 a 5"],
              ["10 minutos", "5 a 10"],
              ["15 minutos", "8 a 15"],
              ["20 minutos", "10 a 20"],
              ["30 minutos", "15 a 25"],
              ["45 minutos", "20 a 35"],
              ["60 minutos", "25 a 45"],
            ],
          },
          { type: "p", text: "As faixas já contam tempo para abertura e perguntas. Palestras com muitas imagens podem ter mais slides; aulas com exercícios e discussões, menos." },
        ],
      },
      {
        id: "por-tipo",
        title: "Quantos slides por tipo de apresentação",
        blocks: [
          {
            type: "table",
            head: ["Tipo", "Tempo típico", "Slides"],
            rows: [
              ["Apresentação de TCC", "15 a 20 min", "12 a 18"],
              ["Seminário ou trabalho escolar", "10 a 15 min", "8 a 12"],
              ["Aula expositiva", "40 a 50 min", "10 a 15, com tempo para atividades"],
              ["Pitch para investidores", "5 a 10 min", "10 a 15"],
              ["Reunião de resultados", "20 a 30 min", "8 a 12"],
              ["Palestra ou keynote", "20 a 40 min", "15 a 30, com muitas imagens"],
            ],
          },
          { type: "p", text: "Cada formato tem um modelo com a estrutura slide a slide: [TCC](/templates/tcc-defesa), [aula](/templates/aula-historia), [pitch](/templates/pitch-startup), [relatório trimestral](/templates/relatorio-trimestral) e [palestra](/templates/evento-palestra)." },
        ],
      },
      {
        id: "fatores",
        title: "O que muda a conta",
        blocks: [
          {
            type: "ul",
            items: [
              "**Densidade:** um slide com gráfico detalhado vale por dois ou três slides simples.",
              "**Interação:** perguntas, exercícios e demonstrações tomam tempo sem precisar de slides.",
              "**Público:** bancas e diretorias preferem menos slides com mais conteúdo; turmas e eventos, mais slides com menos texto.",
              "**Regras do evento:** cursos, congressos e editais às vezes definem tempo e número de slides. Elas valem mais que qualquer tabela.",
            ],
          },
        ],
      },
      {
        id: "como-calcular",
        title: "Como calcular para a sua apresentação",
        blocks: [
          {
            type: "ol",
            items: [
              "**Desconte o tempo que não é de slides:** perguntas, abertura do evento, exercícios e demonstrações.",
              "**Divida o tempo restante por 1,5 minuto.** É o ponto médio da regra prática e dá uma primeira contagem.",
              "**Some os slides fixos:** capa, agenda (se houver) e encerramento passam rápido, mas contam.",
              "**Ajuste pela densidade:** slides com gráfico ou tabela valem por dois; imagens de impacto valem por meio.",
              "**Confirme no ensaio:** cronometre e corte o que não leva ao objetivo.",
            ],
          },
          { type: "p", text: "Exemplo: numa defesa de TCC de 20 minutos com 5 minutos reservados para a banca, sobram 15 minutos de fala. 15 dividido por 1,5 dá 10 slides de conteúdo; com capa, objetivos e referências, chega-se a 13 ou 14 slides, dentro da faixa da tabela." },
        ],
      },
      {
        id: "sinais",
        title: "Sinais de que há slides demais ou de menos",
        blocks: [
          {
            type: "ul",
            items: [
              "**Demais:** você passa slides sem comentar, corre no final ou repete a mesma ideia em slides seguidos.",
              "**De menos:** os slides ficam cheios de texto, você fica vários minutos no mesmo slide ou o público se perde na explicação.",
              "**No ponto:** cada slide tem uma ideia, você fala sobre todos e termina com alguns minutos de folga.",
            ],
          },
        ],
      },
      {
        id: "no-slideai",
        title: "Escolhendo o número de slides no SlideAI",
        blocks: [
          { type: "p", text: `No SlideAI você escolhe de ${MIN_SLIDES} a ${MAX_SLIDES} slides antes de gerar, e cada slide custa ${CREDITS_PER_SLIDE} créditos. Para apresentações mais longas, gere em partes (por exemplo, um módulo por apresentação) ou acrescente slides depois no editor.` },
          { type: "p", text: "Poucos tópicos em muitos slides geram repetição; muitos tópicos em poucos slides geram textos longos. Veja também [quantos slides escolher](/ajuda/escolher-numero-de-slides)." },
        ],
      },
    ],
    faq: [
      { q: "Quantos slides para uma apresentação de 10 minutos?", a: "Entre 5 e 10 slides costuma funcionar: cerca de um slide por minuto, com capa e fechamento rápidos." },
      { q: "Quantos slides para uma apresentação de TCC?", a: "Para uma defesa de 15 a 20 minutos, de 12 a 18 slides. Confira as regras do seu curso, que às vezes definem tempo e formato." },
      { q: "É ruim ter slides demais?", a: "Slides demais costumam indicar pressa ou texto picado. O problema real é passar do tempo ou ler os slides: ensaie com cronômetro e corte o que não leva ao objetivo." },
    ],
    related: [
      { to: "/guias/como-fazer-uma-apresentacao", label: "Como fazer uma apresentação" },
      { to: "/templates/tcc-defesa", label: "Modelo de apresentação de TCC" },
      { to: "/templates/aula-historia", label: "Modelo de slides para aula" },
      { to: "/slides-com-ia", label: "Slides com IA" },
    ],
  },
  {
    path: "/guias/prompts-para-criar-apresentacao-com-ia",
    kind: "guide",
    name: "Prompts para apresentação com IA",
    seoTitle: "Prompts para Apresentação com IA: 12 Exemplos | SlideAI",
    metaDescription: "Como escrever prompts para criar apresentações com IA: a estrutura que funciona, 12 exemplos prontos para aula, TCC, trabalho e vendas, e os erros mais comuns.",
    h1: "Prompts para criar apresentação com IA: estrutura e 12 exemplos",
    lead: [
      "A qualidade de uma apresentação gerada por IA depende quase toda do que você escreve no pedido. A IA não conhece o seu contexto: quanto mais claros o assunto, o público e o objetivo, melhores ficam a estrutura, os textos e as imagens.",
    ],
    summary: "A estrutura de um bom pedido, 12 exemplos prontos para escola, trabalho e vendas, e como refinar depois de gerar.",
    sections: [
      {
        id: "estrutura",
        title: "A estrutura de um bom prompt",
        blocks: [
          { type: "p", text: "Um prompt completo responde a cinco perguntas: sobre o que é, para quem, com que objetivo, o que não pode faltar e em que tom." },
          { type: "pre", text: "[Assunto] para [público], com foco em [objetivo].\nIncluir: [tópicos obrigatórios, dados reais, nomes].\nTom: [formal / didático / comercial / inspirador].\nEncerrar com: [conclusão, chamada para ação, próximos passos]." },
          { type: "p", text: "No SlideAI, o assunto vai no campo do tema e o resto na descrição. Número de slides, tipo de apresentação e idioma ficam em campos próprios do formulário." },
        ],
      },
      {
        id: "exemplos-escola",
        title: "Exemplos para escola e faculdade",
        blocks: [
          {
            type: "ol",
            items: [
              "**Aula do fundamental:** “Ciclo da água para alunos do 6º ano, com linguagem simples, exemplos do dia a dia e 3 perguntas de fixação no final.”",
              "**Seminário:** “Revolução Industrial para um seminário do 1º ano do ensino médio, com causas, principais invenções, impactos sociais e uma linha do tempo.”",
              "**Defesa de TCC:** “Defesa do TCC ‘Evasão escolar no ensino médio público’, com problema de pesquisa, objetivos, metodologia (questionário com 120 alunos), resultados e conclusão.” Cole o resumo e os resultados do trabalho na descrição.",
              "**Aula de faculdade:** “Introdução à estatística descritiva para calouros de administração: média, mediana, moda e desvio padrão, com um exemplo de vendas mensais.”",
            ],
          },
        ],
      },
      {
        id: "exemplos-trabalho",
        title: "Exemplos para o trabalho",
        blocks: [
          {
            type: "ol",
            items: [
              "**Resultados trimestrais:** “Resultados do 3º trimestre da equipe comercial: receita de R$ 1,2 milhão (meta de R$ 1,1 milhão), 48 novos clientes e queda de 5% no ticket médio. Tom objetivo, terminar com o plano do 4º trimestre.”",
              "**Treinamento:** “Treinamento de atendimento ao cliente para a equipe de uma loja de roupas, com 4 situações difíceis, como responder a cada uma e um exercício prático.”",
              "**Integração de novos funcionários:** “Boas-vindas para novos funcionários de uma empresa de logística: história, valores, áreas, ferramentas e o que esperar no primeiro mês.”",
              "**Proposta de projeto:** “Proposta de um sistema de chamados para o time de TI, com problema atual, solução, custos, cronograma de 3 meses e riscos.”",
            ],
          },
        ],
      },
      {
        id: "exemplos-vendas",
        title: "Exemplos para vendas, marketing e empreendedorismo",
        blocks: [
          {
            type: "ol",
            items: [
              "**Apresentação comercial:** “Apresentação de um software de agendamento para clínicas odontológicas, focada em reduzir faltas de pacientes, com 2 casos de uso e próximos passos.”",
              "**Pitch:** “Pitch da startup EcoEntrega (entregas de bicicleta em São Paulo) para investidores anjo: problema, solução, mercado, 1.200 entregas por mês, modelo de negócio e captação de R$ 500 mil.”",
              "**Plano de lançamento:** “Plano de lançamento de uma linha de cosméticos veganos para mulheres de 25 a 40 anos, com posicionamento, canais, cronograma e metas.”",
              "**Redes sociais:** “Estratégia de Instagram para uma padaria de bairro: pilares de conteúdo, frequência de posts, ideias de stories e métricas para acompanhar.”",
            ],
          },
          { type: "p", text: "Os números e nomes acima são ilustrativos: no seu prompt, use os dados reais do seu trabalho." },
        ],
      },
      {
        id: "erros",
        title: "Erros comuns ao pedir uma apresentação para a IA",
        blocks: [
          {
            type: "ul",
            items: [
              "**Tema de uma palavra só**, como “Marketing”: a IA não sabe o recorte e entrega algo genérico.",
              "**Pedir dados sem fornecê-los:** sem os números reais, a IA usa exemplos que você terá de substituir.",
              "**Misturar assuntos** sem relação na mesma apresentação.",
              "**Número de slides que não combina com o conteúdo:** poucos tópicos em muitos slides geram repetição.",
              "**Incluir dados pessoais sensíveis ou informações confidenciais:** o texto é processado por provedores de IA. Veja [o que acontece com o texto que você envia](/ajuda/privacidade-conteudo-e-ia).",
            ],
          },
        ],
      },
      {
        id: "refinar",
        title: "Como refinar depois de gerar",
        blocks: [
          { type: "p", text: "Depois de gerar, peça ajustes em português ao assistente de edição do SlideAI, sem refazer a apresentação. Seja específico e cite o número do slide:" },
          {
            type: "ul",
            items: [
              "“Deixe o título do slide 3 mais curto e impactante.”",
              "“Reescreva os slides 2 a 4 em tom mais formal.”",
              "“Resuma o slide 7 em três tópicos.”",
              "“Atualize o gráfico do slide 6 com os valores 12, 18 e 25.”",
            ],
          },
          { type: "p", text: "As edições pelo assistente não consomem créditos. Os limites por apresentação estão em [editar com o assistente de IA](/ajuda/editar-com-ia-chat)." },
        ],
      },
    ],
    faq: [
      { q: "O que escrever no prompt de uma apresentação?", a: "O assunto, o público, o objetivo, os tópicos e dados que não podem faltar e o tom. Número de slides e tipo de apresentação ficam em campos próprios do formulário." },
      { q: "Posso colar um texto pronto para virar slides?", a: "Sim. Cole na descrição o resumo, os tópicos ou os resultados que quer usar, e a IA organiza o conteúdo nos slides. Textos longos funcionam melhor resumidos aos pontos principais." },
      { q: "Escrever o prompt em inglês funciona melhor?", a: "Não é necessário. O SlideAI entende pedidos em português e gera a apresentação em português, inglês ou espanhol." },
    ],
    related: [
      { to: "/ajuda/escrever-bom-prompt", label: "Como escrever um bom tema" },
      { to: "/guias/como-fazer-uma-apresentacao", label: "Como fazer uma apresentação" },
      { to: "/slides-com-ia", label: "Slides com IA" },
      { to: "/templates", label: "Modelos de apresentação" },
    ],
  },
];

export const contentPageFor = (path: string): ContentPageData | undefined => {
  const p = (path.replace(/\/+$/, "") || "/").toLowerCase();
  return CONTENT_PAGES.find((c) => c.path === p);
};

export const GUIDE_PAGES = CONTENT_PAGES.filter((c) => c.kind === "guide");
export const LANDING_PAGES = CONTENT_PAGES.filter((c) => c.kind === "landing");

/** Página de guias (/guias): título e descrição. */
export const GUIDES_HUB = {
  path: "/guias",
  seoTitle: "Guias de Apresentação: Estrutura, Slides e IA | SlideAI",
  metaDescription: "Guias práticos para fazer apresentações melhores: como montar uma apresentação, quantos slides usar e como escrever prompts para criar slides com IA.",
  h1: "Guias para fazer apresentações melhores",
  lead: "Dicas práticas de estrutura, tempo e texto, e como usar a inteligência artificial para chegar mais rápido a uma boa primeira versão.",
};
