import {
  FAMILY_NAMES, MAX_DISCOUNT_PCT, PLAN_MONTHLY_CREDITS, PLAN_PRICES, SINGLE_PURCHASE_CREDITS, cycleSavings, monthlyEquivalent,
} from "@/lib/cakto";

// Só o que a tabela de planos sustenta: percentuais e valores são calculados,
// nunca escritos à mão (src/test/landingSeo.test.tsx confere).
export const OFFER_ITEMS: readonly string[] = [
  `Até ${MAX_DISCOUNT_PCT}% de desconto no anual`,
  `${FAMILY_NAMES.edu} por R$ ${monthlyEquivalent("edu_anual")}/mês no plano anual`,
  "Cancele quando quiser",
  `Economize R$ ${cycleSavings("anual")} no ${FAMILY_NAMES.pro} anual`,
  "7 dias para desistir",
  `${PLAN_MONTHLY_CREDITS.anual.toLocaleString("pt-BR")} créditos todo mês no ${FAMILY_NAMES.pro}`,
  `${SINGLE_PURCHASE_CREDITS} créditos avulsos por ${PLAN_PRICES.single}`,
];

/** O que dá para criar: a segunda faixa, decorativa. */
export const IDEA_ITEMS: readonly string[] = [
  "Seminário", "Aula de revisão", "Defesa de TCC", "Reunião de pais", "Plano de negócio", "Feira de ciências",
  "Sequência didática", "Trabalho em grupo", "Relatório de resultados", "Treinamento",
];
