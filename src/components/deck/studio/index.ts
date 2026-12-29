// Modelo "Estúdio": um visual próprio para cada tipo de apresentação.
import type { IdentityId } from "../../../../supabase/functions/_shared/designModel.ts";
import type { Look } from "../look";
import { academicoLook } from "./academico";
import { cientificoLook } from "./cientifico";
import { corporativoLook } from "./corporativo";
import { criativoLook } from "./criativo";
import { escolarLook } from "./escolar";
import { marketingLook } from "./marketing";
import { pitchLook } from "./pitch";

const LOOKS: Record<IdentityId, Look> = {
  escolar: escolarLook, academico: academicoLook, cientifico: cientificoLook, corporativo: corporativoLook, marketing: marketingLook, criativo: criativoLook, pitch: pitchLook,
};

export const studioLook = (id: IdentityId): Look => LOOKS[id];
