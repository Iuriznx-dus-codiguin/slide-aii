// Notas do orador nunca vazias. Em produção, depois do motor v2, a IA passou
// a devolver `speaker_notes` vazio na maioria dos slides; o servidor agora
// completa a nota a partir do conteúdo real do slide, nos dois motores.

import { describe, expect, it } from "vitest";
import { buildFallbackSpeech } from "@/lib/presenterSpeech";
import { fillSpeakerNotes, synthSpeech } from "../../supabase/functions/generate-presentation/speeches.ts";
import { spokenContent } from "../../supabase/functions/regenerate-speeches/lib.ts";

describe("fillSpeakerNotes", () => {
  it("mantém a nota da IA quando ela existe", () => {
    expect(fillSpeakerNotes("  Comece pela história da turbina.  ", { headline: "Energia" })).toBe("Comece pela história da turbina.");
  });

  it("completa nota vazia de slide com bloco visual (sem incluir arestas)", () => {
    const n = fillSpeakerNotes("", {
      headline: "Do vento à rede",
      subtitle: "Como a energia chega à sua casa",
      visual: { items: [{ label: "Vento" }, { label: "Rotor" }, { label: "Rede" }, { label: "liga", from: "Vento", to: "Rotor" }] },
    });
    expect(n).toContain("Do vento à rede");
    expect(n).toContain("Vento → Rotor → Rede");
    expect(n).not.toContain("liga");
  });

  it("usa bullets, número e citação quando existem", () => {
    expect(fillSpeakerNotes(null, { headline: "Resultados", bullets: ["a", "b"], stat_value: "42%", stat_label: "de economia" }))
      .toMatch(/Pontos a comentar: a; b\..*42% — de economia/);
    expect(fillSpeakerNotes(undefined, { headline: "Visão", quote_text: "O vento é infinito", quote_author: "Alguém" }))
      .toContain("citação de Alguém");
  });

  it("nunca devolve texto enorme e aproveita só a primeira frase do corpo", () => {
    const body = `${"palavra ".repeat(80)}. Segunda frase que não entra.`;
    const n = fillSpeakerNotes("", { headline: "T", body_text: body });
    expect(n.length).toBeLessThanOrEqual(700);
    expect(n).not.toContain("Segunda frase");
  });

  it("para qualquer slide com título, a nota não fica vazia", () => {
    for (const s of [{ headline: "A" }, { headline: "B", subtitle: "sub" }, { headline: "C", bullets: [] }]) {
      expect(fillSpeakerNotes("", s).length).toBeGreaterThan(0);
    }
  });

  it("cartões e indicadores entram na nota quando não há tópicos", () => {
    const n = fillSpeakerNotes("", { headline: "Horta", cards: [{ label: "Água", detail: "todo dia" }, { label: "Sol" }], metrics: [{ value: "38 min", label: "de rega" }] });
    expect(n).toContain("Pontos a comentar: Água: todo dia; Sol; 38 min — de rega.");
    expect(synthSpeech({ headline: "Horta", cards: [{ label: "Água" }] }, 1)).toContain("Água");
    expect(buildFallbackSpeech({ content: { headline: "Horta", metrics: [{ value: "38 min", label: "de rega" }] } }, 1)).toContain("38 min — de rega");
  });
});

describe("spokenContent", () => {
  it("manda só o que o slide diz, sem receitas nem endereços de imagem", () => {
    const text = spokenContent({
      asset: { recipe: { subject: "x".repeat(900) } }, gallery: [{ image_url: "https://img/a.jpg" }], image_url: "https://img/b.jpg",
      design: { v: 1 }, headline: "Horta", body_text: "Texto do slide", cards: [{ label: "Água" }], stat_value: "",
    });
    expect(JSON.parse(text)).toEqual({ headline: "Horta", body_text: "Texto do slide", cards: [{ label: "Água" }] });
  });
});
