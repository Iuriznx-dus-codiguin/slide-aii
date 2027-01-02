// Utilitários dos exports: nome de arquivo, texto seguro no PDF, ZIP e a
// caixa de texto nativa do PowerPoint editável.
import { describe, expect, it } from "vitest";
import { exportBaseName, exportFileName, toPdfText } from "@/lib/exportFiles";
import { crc32, zipBytes } from "@/lib/zip";
import { textBoxFor, INCH_PER_PX } from "@/lib/pptxTextBox";
import type { TextBlock, TextRun } from "@/lib/exportRaster";

describe("nome do arquivo", () => {
  it("tira acentos em vez de cortar a palavra", () => {
    // Antes: "Energia eólica" → "energia-e-lica".
    expect(exportBaseName("Energia eólica no Brasil")).toBe("energia-eolica-no-brasil");
    expect(exportBaseName("Ação & Reação: 2ª edição!")).toBe("acao-reacao-2-edicao");
    expect(exportBaseName("   ")).toBe("apresentacao");
    expect(exportBaseName("x".repeat(80))).toHaveLength(60);
  });
  it("monta sufixo e extensão", () => {
    expect(exportFileName("Energia eólica", "pdf")).toBe("energia-eolica.pdf");
    expect(exportFileName("Energia eólica", ".docx", "roteiro-João")).toBe("energia-eolica-roteiro-joao.docx");
  });
});

describe("texto do PDF (fontes padrão, WinAnsi)", () => {
  it("mantém acentos, aspas e travessões", () => {
    expect(toPdfText("Ação — “teste” • … ‘x’ – € × é")).toBe("Ação — “teste” • … ‘x’ – € × é");
  });
  it("troca setas e marcadores que viravam lixo e remove emoji", () => {
    expect(toPdfText("▸ Ana ↪ vento → luz 🎤 ok")).toBe("» Ana » vento » luz ok");
    expect(toPdfText("≥ 50%")).toBe(">= 50%");
  });
});

describe("zip", () => {
  it("crc32 confere com o valor de referência", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("gera um .zip válido (cabeçalhos, diretório central e nomes UTF-8)", () => {
    const a = new Uint8Array([1, 2, 3, 4]);
    const b = new TextEncoder().encode("olá");
    const buf = zipBytes([{ name: "deck/slide-01.png", data: a }, { name: "deck/ção.txt", data: b }]);
    const view = new DataView(buf.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const end = buf.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const cdOffset = view.getUint32(end + 16, true);
    expect(view.getUint32(cdOffset, true)).toBe(0x02014b50);
    expect(view.getUint16(cdOffset + 8, true) & 0x0800).toBe(0x0800);
    expect(view.getUint32(cdOffset + 16, true)).toBe(crc32(a));
    const nameLen = view.getUint16(cdOffset + 28, true);
    expect(new TextDecoder().decode(buf.subarray(cdOffset + 46, cdOffset + 46 + nameLen))).toBe("deck/slide-01.png");
    // Dados do primeiro arquivo logo depois do cabeçalho local.
    const localName = view.getUint16(26, true);
    expect([...buf.subarray(30 + localName, 30 + localName + 4)]).toEqual([1, 2, 3, 4]);
  });
});

const run = (text: string, extra: Partial<TextRun> = {}): TextRun => ({
  text, color: "FFFFFF", alpha: 1, bold: false, italic: false, underline: false, strike: false,
  fontSize: 64, fontFamily: "Unbounded", letterSpacing: 0, ...extra,
});

const block = (over: Partial<TextBlock>): TextBlock => ({
  x: 100, y: 200, w: 800, h: 80, align: "left", lineHeight: 72,
  runs: [run("Energia eólica no Brasil")],
  lineRuns: [run("Energia eólica"), run("no Brasil", { breakBefore: true })],
  lines: [{ text: "Energia eólica", x: 100, y: 200, w: 500, h: 72, fontSize: 64 }, { text: "no Brasil", x: 100, y: 272, w: 300, h: 72, fontSize: 64 }],
  ...over,
});

describe("caixa de texto do PowerPoint editável", () => {
  it("converte px do slide de 1920 para polegadas e pontos", () => {
    const { options, runs } = textBoxFor(block({}));
    expect(options.x).toBeCloseTo(100 * INCH_PER_PX, 5);
    expect(options.y).toBeCloseTo(200 * INCH_PER_PX, 5);
    expect(runs[0].options.fontSize).toBe(32);
    expect(runs[0].options.fontFace).toBe("Unbounded");
    expect(options.lineSpacing).toBe(36);
    expect(options.margin).toBe(0);
  });

  it("fonte que só existe pesada vai em negrito: a substituta não sai fina", () => {
    const bold = (fontFamily: string) => textBoxFor(block({ lineRuns: [run("Leve como o verão", { fontFamily })] })).runs[0].options.bold;
    expect([bold("Archivo Black"), bold("Archivo"), bold("Unbounded")]).toEqual([true, false, false]);
  });

  it("títulos curtos mantêm as quebras da tela e não quebram de novo", () => {
    const { options, runs } = textBoxFor(block({}));
    expect(options.wrap).toBe(false);
    expect(runs.map((r) => [r.text, r.options.softBreakBefore])).toEqual([["Energia eólica", undefined], ["no Brasil", true]]);
  });

  it("parágrafos longos quebram sozinhos (texto natural, folga pequena)", () => {
    const lines = Array.from({ length: 5 }, (_, i) => ({ text: `linha ${i}`, x: 100, y: 200 + i * 40, w: 780, h: 36, fontSize: 30 }));
    const { options, runs } = textBoxFor(block({ lines }));
    expect(options.wrap).toBe(true);
    expect(runs).toHaveLength(1);
    expect(options.w / INCH_PER_PX).toBeLessThan(800 * 1.05);
  });

  it("a folga não descentraliza texto centralizado nem sai do slide", () => {
    const centered = textBoxFor(block({ align: "center", x: 560, w: 800 })).options;
    expect((centered.x + centered.w / 2) / INCH_PER_PX).toBeCloseTo(960, 3);
    const edge = textBoxFor(block({ align: "center", x: 0, w: 600 })).options;
    expect(edge.x).toBeGreaterThanOrEqual(0);
    const right = textBoxFor(block({ align: "right", x: 1500, w: 400 })).options;
    expect((right.x + right.w) / INCH_PER_PX).toBeCloseTo(1900, 3);
  });

  it("a primeira linha fica na altura da tela, com entrelinha apertada, folgada ou natural", () => {
    // Texto de 96 px de altura natural com linhas a cada 72 px: a caixa desce os 24 px que o PowerPoint tira.
    const tight = [{ text: "a", x: 100, y: 200, w: 500, h: 96, fontSize: 64 }, { text: "b", x: 100, y: 272, w: 300, h: 96, fontSize: 64 }];
    expect(textBoxFor(block({ lines: tight })).options.y / INCH_PER_PX).toBeCloseTo(224, 3);
    const one = textBoxFor(block({ lines: tight.slice(0, 1) })).options;
    expect(one.y / INCH_PER_PX).toBeCloseTo(200, 3);
    expect(one.lineSpacing).toBeUndefined();
  });

  it("texto torto: a caixa gira em torno do próprio centro, no lugar em que estava na tela", () => {
    const straight = textBoxFor(block({})).options;
    expect(straight.rotate).toBeUndefined();
    const { options } = textBoxFor(block({ tilt: { deg: -90, x: 500, y: 240 } }));
    expect(options.rotate).toBe(270);
    expect([options.w, options.h]).toEqual([straight.w, straight.h]);
    // O centro estava (dx, dy) do ponto de giro; a 90° anti-horário vai para (dy, −dx).
    const from = [straight.x + straight.w / 2 - 500 * INCH_PER_PX, straight.y + straight.h / 2 - 240 * INCH_PER_PX];
    expect(options.x + options.w / 2).toBeCloseTo(500 * INCH_PER_PX + from[1], 5);
    expect(options.y + options.h / 2).toBeCloseTo(240 * INCH_PER_PX - from[0], 5);
  });

  it("transparência vem da opacidade medida", () => {
    const { runs } = textBoxFor(block({ lineRuns: [run("Sutil", { alpha: 0.6 })], lines: [{ text: "Sutil", x: 0, y: 0, w: 10, h: 10, fontSize: 10 }] }));
    expect(runs[0].options.transparency).toBe(40);
  });
});
