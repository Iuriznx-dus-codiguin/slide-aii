// Textos fixos que o próprio sistema escreve no slide ou nas notas do orador,
// nos três idiomas do formulário. Módulo puro (Deno e Vite).

export const DECK_LANGS = ["pt", "en", "es"] as const;
export type DeckLang = (typeof DECK_LANGS)[number];

/** "pt-BR", "en", "es"… do formulário; o resto fica em português. */
export function deckLang(language: unknown): DeckLang {
  const code = typeof language === "string" ? language.slice(0, 2).toLowerCase() : "";
  return (DECK_LANGS as readonly string[]).includes(code) ? (code as DeckLang) : "pt";
}

export interface DeckLabels {
  source: string;
  references: string;
  /** Fonte de um gráfico cujos valores ninguém informou. */
  illustrative: string;
  /** Fatias pequenas somadas em uma só. */
  others: string;
  /** Chamada do encerramento didático. */
  remember: string;
  /** Legenda numerada de gráfico, diagrama ou foto. */
  figure: string;
  notes: {
    quote: string;
    highlight: string;
    details: string;
    illustrativeChart: string;
    checkNumber: (value: string) => string;
    addReferences: string;
  };
}

export const DECK_LABELS: Record<DeckLang, DeckLabels> = {
  pt: {
    source: "Fonte", references: "Referências", illustrative: "Dados ilustrativos", others: "Outros", remember: "Para lembrar", figure: "Figura",
    notes: {
      quote: "Citação", highlight: "Destaque", details: "Detalhes adicionais",
      illustrativeChart: "Atenção: os valores deste gráfico são ilustrativos. Troque pelos dados reais e informe a fonte antes de apresentar.",
      checkNumber: (v) => `Atenção: confira ${v} e informe a fonte antes de apresentar.`,
      addReferences: "Inclua aqui as referências do trabalho: nenhuma fonte foi informada no pedido.",
    },
  },
  en: {
    source: "Source", references: "References", illustrative: "Illustrative data", others: "Others", remember: "Remember", figure: "Figure",
    notes: {
      quote: "Quote", highlight: "Highlight", details: "More details",
      illustrativeChart: "Note: the values in this chart are illustrative. Replace them with real data and name the source before presenting.",
      checkNumber: (v) => `Note: check ${v} and name its source before presenting.`,
      addReferences: "Add the references here: no source was given in the request.",
    },
  },
  es: {
    source: "Fuente", references: "Referencias", illustrative: "Datos ilustrativos", others: "Otros", remember: "Para recordar", figure: "Figura",
    notes: {
      quote: "Cita", highlight: "Destacado", details: "Más detalles",
      illustrativeChart: "Atención: los valores de este gráfico son ilustrativos. Cámbialos por los datos reales e indica la fuente antes de presentar.",
      checkNumber: (v) => `Atención: verifica ${v} e indica la fuente antes de presentar.`,
      addReferences: "Incluye aquí las referencias del trabajo: no se informó ninguna fuente en el pedido.",
    },
  },
};
