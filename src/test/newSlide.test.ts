// Slide criado pelo botão "+": entra no mesmo modo e no mesmo modelo do deck.
import { describe, expect, it } from "vitest";
import { newSlideContent } from "@/lib/newSlide";
import { designMark } from "../../supabase/functions/_shared/designModel.ts";

const slide = (content: Record<string, unknown>) => ({ content });

describe("conteúdo do slide novo", () => {
  it("herda o modo clássico ou dinâmico do deck", () => {
    expect(newSlideContent([slide({ transition: "fade" }), slide({ transition: "portal" })]).transition).toBe("fade");
    expect(newSlideContent([slide({ transition: "dynamic" }), slide({ transition: "dynamic" })]).transition).toBe("dynamic");
    // Um slide com transição própria não muda o modo do deck.
    expect(newSlideContent([slide({ transition: "dynamic" }), slide({ transition: "iris" }), slide({ transition: "dynamic" })]).transition).toBe("dynamic");
  });

  it("deck antigo sem a informação continua sem ela", () => {
    const c = newSlideContent([slide({ headline: "a" }), slide({})]);
    expect(c).not.toHaveProperty("transition");
    expect(c).not.toHaveProperty("design");
    expect(c.headline).toBe("Novo slide");
  });

  it("herda a marca do modelo de design", () => {
    const design = designMark("studio", "Escolar", "Fotossíntese");
    expect(newSlideContent([slide({ design, transition: "dynamic" })])).toMatchObject({ design, transition: "dynamic" });
  });
});
