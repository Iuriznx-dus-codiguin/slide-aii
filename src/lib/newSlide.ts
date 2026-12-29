// Conteúdo do slide criado pelo botão "+" do editor.
//
// O slide novo nascia sem `transition`, e a ausência significa "dinâmico": num
// deck clássico ele entrava sozinho no modo errado. Agora herda o modo e a
// marca do modelo de design da apresentação.
import { deckDesign } from "../../supabase/functions/_shared/designModel.ts";

export function newSlideContent(slides: { content?: Record<string, unknown> | null }[]): Record<string, unknown> {
  const design = deckDesign(slides);
  const transitions = slides.map((s) => s.content?.transition).filter((t): t is string => typeof t === "string" && t !== "");
  const dynamic = transitions.filter((t) => t === "dynamic").length;
  return {
    headline: "Novo slide",
    subtitle: "",
    body_text: "",
    animation: "fade",
    // Empate fica com o dinâmico, o padrão do produto.
    ...(transitions.length ? { transition: dynamic * 2 >= transitions.length ? "dynamic" : "fade" } : {}),
    ...(design ? { design } : {}),
  };
}
