// Escolha do par de fontes por assunto e tipo.
import { describe, expect, it } from "vitest";
import { autoFontForContext, FONT_PAIRING_IDS, fontCandidates, isFontPairing } from "../../supabase/functions/_shared/typography.ts";
import { DESIGN_MODELS, identityForType } from "../../supabase/functions/_shared/designModel.ts";
import { TYPE_IDENTITIES } from "../../supabase/functions/_shared/typeIdentity.ts";
import { PRESENTATION_TYPES } from "@/lib/presentationTypes";

describe("fonte pelo assunto", () => {
  it("palavras terminadas em \"ia\" não recebem a fonte de tecnologia", () => {
    for (const title of ["Biologia marinha", "Geografia do Brasil", "Economia doméstica", "Filosofia grega", "História da Itália"]) {
      expect(autoFontForContext("Corporativo", "auto", title), title).not.toBe("space-editorial");
    }
    expect(autoFontForContext("Corporativo", "auto", "IA nas empresas")).toBe("space-editorial");
    expect(autoFontForContext("Corporativo", "auto", "Inteligência artificial")).toBe("space-editorial");
  });

  it("trechos no meio da palavra não disparam regra: \"arte\" em \"parte\", \"moda\" em \"cômoda\"", () => {
    const neutral = autoFontForContext("Corporativo", "auto", "Zzz");
    for (const title of ["Uma parte do todo", "Cartela de clientes", "A cômoda antiga"]) {
      expect(autoFontForContext("Corporativo", "auto", title), title).toBe(neutral);
    }
  });

  it("os candidatos saem sempre do repertório do tipo, nos dois modelos", () => {
    for (const model of DESIGN_MODELS) for (const type of PRESENTATION_TYPES) {
      const pool = TYPE_IDENTITIES[identityForType(type)].fonts[model];
      for (const title of ["Fotossíntese", "Vendas do trimestre", "Guerra Fria", "Moda sustentável"]) {
        const list = fontCandidates({ type, title, model });
        expect([...list].sort(), `${model} ${type} ${title}`).toEqual([...pool].sort());
        expect(list.length).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("no Estúdio, cada tipo abre com a sua assinatura", () => {
    const first = PRESENTATION_TYPES.map((type) => autoFontForContext(type, "auto", "Assunto qualquer", "studio"));
    expect(new Set(first).size).toBe(PRESENTATION_TYPES.length);
    expect(first.every(isFontPairing)).toBe(true);
    expect(FONT_PAIRING_IDS).toEqual(expect.arrayContaining(first));
  });
});
