// Planos, preços, créditos e checkout no app.
//
// Nada é definido aqui: a fonte única é supabase/functions/_shared/plans.ts,
// a mesma usada pelo webhook, pelos e-mails e pela cobrança da geração.
import { computeCreditsCost } from "../../supabase/functions/_shared/plans.ts";

export * from "../../supabase/functions/_shared/plans.ts";

/** Custo em créditos de uma geração: 10/slide + profundidade + falas. */
export const estimateCreditsCost = (slidesCount: number, textDepth = "balanced", includeSpeeches = false): number =>
  computeCreditsCost({ slidesCount, textDepth, includeSpeeches });
