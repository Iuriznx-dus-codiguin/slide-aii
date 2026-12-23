/**
 * Números da faixa abaixo do topo. São limites do produto, não métricas de
 * uso; src/test/landingRedesign.test.tsx confere cada um com o catálogo.
 */
export const LANDING_FACTS = [
  { value: 20, prefix: "até", short: "slides", label: "slides por apresentação" },
  { value: 7, short: "tipos", label: "tipos, da aula ao pitch" },
  { value: 12, short: "modelos", label: "modelos para começar" },
  { value: 3, short: "idiomas", label: "idiomas: português, inglês e espanhol" },
] as const;
