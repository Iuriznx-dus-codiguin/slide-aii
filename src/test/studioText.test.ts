// Os textos que o modelo Estúdio destaca saem do próprio slide: nada é
// acrescentado, e um valor que não é parte de um todo não vira proporção.
import { describe, expect, it } from "vitest";
import { periodOf } from "@/components/deck/studio/corporativo";
import { posterOf } from "@/components/deck/studio/marketing";
import { loudOn, shareOf } from "@/components/deck/studio/parts";

describe("textos destacados no Estúdio", () => {
  it("palavra gigante do Marketing: nenhuma palavra do título se perde nem muda de ordem", () => {
    expect(posterOf("Lançamento da Linha Verão")).toEqual({ before: "", word: "Lançamento", after: "da Linha Verão" });
    expect(posterOf("A nova campanha, enfim!")).toEqual({ before: "A nova", word: "campanha", after: "enfim!" });
    expect(posterOf("Verão 2027")).toEqual({ before: "", word: "Verão", after: "2027" });
    expect(posterOf("Rua")).toEqual({ before: "", word: "Rua", after: "" });
    expect(posterOf("  ")).toEqual({ before: "", word: "", after: "" });
    for (const title of ["10 dicas de SEO para 2026", "Marketing: o que muda", "Por que o cliente volta?"]) {
      const { before, word, after } = posterOf(title);
      expect([before, word, after].join(" ").match(/[\p{L}\p{N}]+/gu)).toEqual(title.match(/[\p{L}\p{N}]+/gu));
    }
  });

  it("número da capa Corporativa só existe quando o título traz um período", () => {
    expect(periodOf("Resultados do 3T 2026")).toBe("3T");
    expect(periodOf("Resultados do 3º trimestre")).toBeNull();
    expect(periodOf("Quarterly review, Q4")).toBe("Q4");
    expect(periodOf("Planejamento 2027")).toBe("2027");
    expect(periodOf("Meta de 20000 clientes")).toBeNull();
    expect(periodOf(undefined)).toBeNull();
  });

  it("só porcentagem vira barra de proporção", () => {
    expect(shareOf("92%")).toBeCloseTo(0.92);
    expect(shareOf("12,5 %")).toBeCloseTo(0.125);
    for (const v of ["150%", "0%", "-8%", "R$ 600 mil", "3x", "42", "", undefined]) expect(shareOf(v), String(v)).toBeNull();
  });

  it("cor de enfeite se vê sobre o bloco, ou cede lugar a preto ou branco", () => {
    expect(loudOn("#2B3AFF", "#2A35F0", "#FFD84A")).toBe("#FFD84A");
    expect(["#FFFFFF", "#050507"]).toContain(loudOn("#777777", "#7A7A7A"));
  });
});
