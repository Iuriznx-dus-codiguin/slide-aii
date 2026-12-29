// Imagens da home. As telas do produto são geradas por
// scripts/landing-screens/capture.ts, que abre o próprio app com
// apresentações de exemplo. Para atualizar depois de mudar o editor, rode o
// script de novo (veja o cabeçalho dele).
const files = import.meta.glob<string>("../../assets/landing/*.webp", { eager: true, import: "default" });

export interface ScreenSource {
  src: string;
  srcSet: string;
  width: number;
  height: number;
}

const load = (name: string, widths: number[], ratio: number): ScreenSource => {
  const url = (w: number) => files[`../../assets/landing/${name}-${w}.webp`];
  const largest = widths[widths.length - 1];
  return {
    src: url(widths[0]),
    srcSet: widths.map((w) => `${url(w)} ${w}w`).join(", "),
    width: largest,
    height: Math.round(largest / ratio),
  };
};

/** Slide de uma das apresentações de exemplo (scripts/landing-screens/decks.ts), em 16:9. */
const slide = (deck: string, n: number, alt: string) => ({ ...load(`${deck}-${n}`, [480, 960], 16 / 9), alt });

export type SlideScreen = ReturnType<typeof slide>;

export const EXAMPLE_SLIDES = {
  sistemaSolar: [
    slide("sistema-solar", 1, "Capa Sistema Solar sobre uma foto de galáxias"),
    slide("sistema-solar", 2, "Comparação entre planetas rochosos e gigantes"),
    slide("sistema-solar", 3, "Gráfico de barras com o diâmetro dos planetas"),
    slide("sistema-solar", 4, "Linha do tempo da exploração espacial, de 1957 a 2021"),
  ],
  cafeDoBairro: [
    slide("cafe-do-bairro", 1, "Capa Plano de Negócios: Café do Bairro com foto de uma xícara de café"),
    slide("cafe-do-bairro", 2, "Funil do primeiro café ao cliente assinante"),
    slide("cafe-do-bairro", 3, "Gráfico de barras com a receita mensal projetada, em dados de exemplo"),
    slide("cafe-do-bairro", 4, "Fluxo de abertura da loja em quatro etapas"),
  ],
  defesaTcc: [
    slide("defesa-tcc", 1, "Capa Hábitos de Estudo no Ensino Superior"),
    slide("defesa-tcc", 2, "Fluxo com as quatro etapas da pesquisa"),
    slide("defesa-tcc", 3, "Gráfico de barras com horas de estudo por semana, em dados de exemplo"),
    slide("defesa-tcc", 4, "Conclusões da pesquisa em tópicos"),
  ],
  resultados: [
    slide("resultados-trimestre", 1, "Capa Resultados do 3º Trimestre"),
    slide("resultados-trimestre", 2, "Gráfico de área com a receita por mês, em dados de exemplo"),
  ],
  lancamento: [
    slide("lancamento-app", 1, "Capa Lançamento do Aplicativo"),
    slide("lancamento-app", 2, "Plano de lançamento em quatro semanas"),
  ],
  portfolio: [slide("portfolio-design", 1, "Capa Portfólio de Design Gráfico")],
  luz: [
    slide("luz-e-crescimento", 1, "Capa Efeito da Luz no Crescimento do Feijão"),
    slide("luz-e-crescimento", 2, "Gráfico de linha com a altura dos brotos em 15 dias, em dados de exemplo"),
  ],
};

/** Slides do leque do topo (scripts/landing-screens/hero-slides.ts). */
const heroSlides = (deck: string, alts: string[]) => alts.map((alt, i) => ({ ...load(`topo-${deck}-${i + 1}`, [400, 800], 16 / 9), alt }));

export const HERO_SLIDES = {
  aula: heroSlides("aula", [
    "Capa Por que o céu é azul?, com sol, nuvem e colinas",
    "Três cartões: luz do Sol, ar e olhos",
    "O caminho da luz em três passos",
    "Frase em destaque: a luz azul se espalha mais no ar",
    "Comparação entre o meio-dia e o pôr do sol",
    "Três perguntas para revisar com a turma",
  ]),
  negocio: heroSlides("negocio", [
    "Capa Rota Verde, entregas de bicicleta no mesmo dia",
    "Problema, solução e pedido em três cartões",
    "O pedido de R$ 600 mil dividido em três partes, em dados de exemplo",
    "Frase em destaque: entregas de bicicleta no mesmo dia",
    "Comparação entre a van no trânsito e a bicicleta na ciclovia",
    "Próximos 12 meses em três etapas",
  ]),
  tcc: heroSlides("tcc", [
    "Capa Hábitos de leitura na graduação, com um livro em traço fino",
    "Método da pesquisa em quatro etapas",
    "Gráfico de barras com onde a turma lê, em dados de exemplo",
    "Pergunta da pesquisa: o que leva alguém a ler por escolha?",
    "Três objetivos numerados",
    "Limites do estudo em tópicos",
  ]),
};

const PHONE = 390 / 720;
const STEP = 390 / 470;

export const APP_SCREENS = {
  editor: load("editor", [800, 1600], 16 / 9),
  editorCelular: load("editor-celular", [390, 780], PHONE),
  passoTema: load("passo-tema", [390, 780], STEP),
  passoGerando: load("passo-gerando", [390, 780], STEP),
  passoEditor: load("passo-editor", [390, 780], STEP),
  assistente: load("assistente", [640], 640 / 894),
  falas: load("falas", [768], 768 / 1094),
  exportar: load("exportar", [520, 1040], 1040 / 800),
  compartilhar: load("compartilhar", [520, 1040], 1040 / 800),
};
