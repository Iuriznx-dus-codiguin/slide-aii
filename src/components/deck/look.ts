// Contrato entre as peças (kit, blocos, diagramas) e um modelo de design.
//
// O conteúdo do slide é o mesmo em qualquer modelo; o que muda é quem desenha:
//   • skin      — fontes, cores dos cartões, raios, marcador, traço, energia;
//   • Backdrop  — fundo e decoração, sempre fora das caixas de texto;
//   • Eyebrow   — o sinal que antecede o título;
//   • Frame     — o esqueleto do slide: onde ficam título, miolo, foto e rodapé;
//   • scenes    — cenas de slide inteiro que o modelo desenha do seu jeito.
import { createContext, useContext, type ReactNode } from "react";
import type { DesignMark } from "../../../supabase/functions/_shared/designModel.ts";
import type { DeckPalette } from "../../../supabase/functions/_shared/palette.ts";
import type { Skin } from "./kit";

export type SceneName = "cover" | "section" | "statement" | "quote" | "stat" | "closing" | "full-image" | "gallery";
/** Onde fica o miolo em relação ao título. */
export type Place = "under" | "beside" | "center" | "photo-left" | "photo-right";

export interface FrameProps {
  place: Place;
  head: ReactNode;
  main?: ReactNode;
  photo?: ReactNode;
  foot?: ReactNode;
  /** Foto até a borda do slide. */
  bleed?: boolean;
  /** O miolo é um desenho que ocupa a área toda (diagrama, cartões, gráfico). */
  fill?: boolean;
}

export interface FontPair { family: string; display?: string }

export interface Look {
  skin: (p: DeckPalette, font: FontPair, mark: DesignMark) => Skin;
  Backdrop: () => JSX.Element | null;
  Eyebrow: () => JSX.Element | null;
  Frame: (props: FrameProps) => JSX.Element;
  scenes?: Partial<Record<SceneName, () => JSX.Element>>;
}

const LookContext = createContext<Look | null>(null);
export const LookProvider = LookContext.Provider;
export function useLook(): Look {
  const look = useContext(LookContext);
  if (!look) throw new Error("useLook fora do DeckSlide");
  return look;
}
