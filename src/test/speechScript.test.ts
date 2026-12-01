// Roteiro de falas: um modelo só para todos os formatos (TXT, Markdown, PDF,
// Word, impressão e notas do PowerPoint).
import { describe, expect, it } from "vitest";
import {
  buildSpeechScript, cleanSpeech, formatClock, formatDuration, lastSentence, slideNotesText, type SpeechSlideInput,
} from "@/lib/speechScript";
import { formatSlideList, scriptToHtml, scriptToMarkdown, scriptToText } from "@/lib/exportScript";

const words = (n: number, w = "palavra") => Array.from({ length: n }, () => w).join(" ");
const names = ["Ana", "Bruno"];

const deck: SpeechSlideInput[] = [
  { headline: "Abertura", speaker_notes: "Sorria.", presenters_data: [
    { name: "Ana", exact_speech: words(70), transition_anchor: "" },
    { name: "Bruno", exact_speech: "", transition_anchor: "" },
  ] },
  { headline: "Contexto", presenters_data: [
    { name: "Ana", exact_speech: `${words(35)}. Fim da minha parte.`, transition_anchor: "Agora o Bruno explica os números." },
    { name: "Bruno", exact_speech: "  ", transition_anchor: "" },
  ] },
  { headline: "Números", presenters_data: [
    { name: "Ana", exact_speech: "" },
    { name: "Bruno", exact_speech: words(140) },
  ] },
];

describe("buildSpeechScript", () => {
  const script = buildSpeechScript({ title: "Energia", slides: deck, presentersNames: names });

  it("lista só quem fala em cada slide (sem 'silêncio' para os outros)", () => {
    expect(script.slides.map((s) => s.segments.map((x) => x.presenter))).toEqual([["Ana"], ["Ana"], ["Bruno"]]);
  });

  it("a transição fica depois da fala e diz para quem passa a vez", () => {
    const seg = script.slides[1].segments[0];
    expect(seg.handoff).toBe("Agora o Bruno explica os números.");
    expect(seg.nextPresenter).toBe("Bruno");
    expect(script.slides[0].segments[0].nextPresenter).toBeUndefined();
  });

  it("estima duração por fala, por slide, acumulada e por apresentador (140 palavras/min)", () => {
    expect(script.slides[0].seconds).toBe(30);
    expect(script.slides[2].seconds).toBe(60);
    expect(script.slides.map((s) => s.startSeconds)).toEqual([0, 30, 47]);
    expect(script.presenters).toEqual([
      expect.objectContaining({ name: "Ana", slides: [1, 2], words: 109 }),
      expect.objectContaining({ name: "Bruno", slides: [3], words: 140, seconds: 60 }),
    ]);
    expect(script.totalSeconds).toBe(107);
  });

  it("mantém as notas do orador quando pedidas", () => {
    expect(script.slides[0].notes).toBe("Sorria.");
    expect(buildSpeechScript({ title: "E", slides: deck, presentersNames: names, includeNotes: false }).hasNotes).toBe(false);
  });

  it("recorte por apresentador: só os slides dele, com a deixa de quem fala antes", () => {
    const bruno = buildSpeechScript({ title: "Energia", slides: deck, presentersNames: names, presenter: "Bruno" });
    expect(bruno.presenter).toBe("Bruno");
    expect(bruno.slides.map((s) => s.number)).toEqual([3]);
    expect(bruno.slides[0].cue).toEqual({ presenter: "Ana", text: "Agora o Bruno explica os números." });
    expect(bruno.totalWords).toBe(140);
    // O resumo continua sendo o da apresentação inteira.
    expect(bruno.presenters.map((p) => p.name)).toEqual(["Ana", "Bruno"]);
  });

  it("sem transição, a deixa é a última frase da fala anterior", () => {
    const d: SpeechSlideInput[] = [
      { headline: "A", presenters_data: [{ name: "Ana", exact_speech: "Primeira frase. Última frase da Ana!" }] },
      { headline: "B", presenters_data: [{ name: "Ana", exact_speech: "" }, { name: "Bruno", exact_speech: "Oi." }] },
    ];
    expect(buildSpeechScript({ title: "T", slides: d, presentersNames: names, presenter: "Bruno" }).slides[0].cue?.text).toBe("Última frase da Ana!");
  });

  it("aceita apresentador fora da lista configurada e nomes vazios", () => {
    const s = buildSpeechScript({ title: "", slides: [{ presenters_data: [{ exact_speech: "Olá" }, { name: "Zé", exact_speech: "Oi" }] }], presentersNames: ["Ana"] });
    expect(s.title).toBe("Apresentação");
    expect(s.slides[0].headline).toBe("(sem título)");
    expect(s.slides[0].segments.map((x) => x.presenter)).toEqual(["Ana", "Zé"]);
  });
});

describe("formatos de texto do roteiro", () => {
  const script = buildSpeechScript({ title: "Energia <b>eólica</b>", slides: deck, presentersNames: names });

  it("TXT: cabeçalho com tempo, resumo por apresentador e passagem de vez", () => {
    const txt = scriptToText(script);
    expect(txt).toContain("ENERGIA <B>EÓLICA</B>");
    expect(txt).toContain("Roteiro de falas · 3 slides · ~1 min 47 s de fala");
    expect(txt).toMatch(/Ana\s+slides 1–2/);
    expect(txt).toContain('» Passa para Bruno: "Agora o Bruno explica os números."');
    expect(txt).not.toMatch(/silêncio/i);
    expect(txt.indexOf("Fim da minha parte")).toBeLessThan(txt.indexOf("Passa para Bruno"));
  });

  it("Markdown: tabela de apresentadores e títulos por slide, com escape", () => {
    const md = scriptToMarkdown(script);
    expect(md).toContain("# Energia \\<b\\>eólica\\</b\\>");
    expect(md).toContain("| Ana | 1–2 | 109 |");
    expect(md).toContain("## Slide 3 · Números");
    expect(md).toContain("> **Passa para Bruno:** Agora o Bruno explica os números.");
  });

  it("impressão: o texto do deck entra escapado, nunca como HTML", () => {
    const html = scriptToHtml(script);
    expect(html).toContain("Energia &lt;b&gt;eólica&lt;/b&gt;");
    expect(html).not.toContain("<b>eólica</b>");
  });
});

describe("notas do PowerPoint", () => {
  const script = buildSpeechScript({ title: "E", slides: deck, presentersNames: names });
  it("trazem a fala, a passagem e as notas do orador", () => {
    expect(slideNotesText(script.slides[0])).toMatch(/^ANA \(~30 s\)\n/);
    expect(slideNotesText(script.slides[0])).toContain("NOTAS\nSorria.");
    expect(slideNotesText(script.slides[1])).toContain("» Passagem para Bruno: Agora o Bruno explica os números.");
  });
  it("sem falas, ficam só as notas", () => {
    expect(slideNotesText(undefined, "  Nota  ")).toBe("Nota");
    const onlyNotes = buildSpeechScript({ title: "E", slides: [{ headline: "A", speaker_notes: "Só nota" }] });
    expect(slideNotesText(onlyNotes.slides[0])).toBe("Só nota");
  });
});

describe("utilitários", () => {
  it("formatam tempo e listas de slides", () => {
    expect(formatDuration(45)).toBe("45 s");
    expect(formatDuration(80)).toBe("1 min 20 s");
    expect(formatDuration(600)).toBe("10 min");
    expect(formatClock(75)).toBe("1:15");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatSlideList([5, 1, 2, 3, 8, 7])).toBe("1–3, 5, 7–8");
  });
  it("limpam a fala sem perder parágrafos", () => {
    expect(cleanSpeech("  Olá   mundo \r\n\r\n\r\n\r\nSegundo  ")).toBe("Olá mundo\n\nSegundo");
    expect(lastSentence("Um. Dois? Três!")).toBe("Três!");
  });
});
