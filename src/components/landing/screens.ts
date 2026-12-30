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

/** Tipos de apresentação, na ordem em que as capas passam pela frente na órbita do topo. */
export const COVER_TYPES = ["Escolar", "Acadêmico", "Científico", "Corporativo", "Pitch de negócios", "Marketing", "Criativo"];

/** Capa gerada pelo motor (scripts/landing-screens/hero-covers.ts), uma por tipo e modelo de design. */
const cover = (model: "original" | "estudio", type: string, title: string) => {
  const file = type.split(" ")[0].normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return {
    ...load(`capa-${model}-${file}`, [400, 800, 1200], 16 / 9),
    alt: `Capa ${title}, ${type.toLowerCase()}, no modelo ${model === "original" ? "Original" : "Estúdio"}`,
    orbit: COVER_TYPES.indexOf(type) + (model === "original" ? 0 : COVER_TYPES.length),
  };
};

/** As seis primeiras formam o leque (Estúdio à esquerda, Original à direita); no celular, as quatro primeiras. */
export const HERO_COVERS = [
  cover("estudio", "Escolar", "Por que o céu é azul?"),
  cover("original", "Pitch de negócios", "Café do Bairro"),
  cover("original", "Escolar", "Sistema Solar"),
  cover("estudio", "Acadêmico", "Hábitos de Leitura na Graduação"),
  cover("estudio", "Marketing", "Festival de Inverno"),
  cover("original", "Marketing", "Lançamento da Linha Verão"),
  cover("estudio", "Pitch de negócios", "Rota Verde"),
  cover("original", "Acadêmico", "Hábitos de Estudo no Ensino Superior"),
  cover("estudio", "Corporativo", "Plano de Vendas 2027"),
  cover("original", "Corporativo", "Resultados do 3º Trimestre"),
  cover("estudio", "Criativo", "Cidades Que Desenhei"),
  cover("original", "Criativo", "Portfólio de Design Gráfico"),
  cover("estudio", "Científico", "Como o Feijão Cresce"),
  cover("original", "Científico", "Energia do Vento"),
];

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
