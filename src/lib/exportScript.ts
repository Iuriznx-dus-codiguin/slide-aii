// Exporta o roteiro de falas em PDF, PDF com slides, Word, Markdown, TXT e
// impressão. Todos os formatos desenham o MESMO roteiro (./speechScript):
// só quem fala em cada slide, a passagem de vez depois da fala, duração
// estimada e o recorte por apresentador.
import { jsPDF } from "jspdf";
import {
  AlignmentType, BorderStyle, Document, Footer, HeadingLevel, Packer, PageNumber, Paragraph, ShadingType,
  Table, TableCell, TableRow, TextRun, WidthType,
} from "docx";
import { downloadBlob, exportFileName, throwIfAborted, toPdfText, type ExportProgress } from "@/lib/exportFiles";
import { formatClock, formatDuration, type SpeechScript, type SpeechSegment, type SpeechSlide } from "@/lib/speechScript";
import type { DeckLook, RasterSlide } from "@/lib/exportRaster";

export type ScriptFormat = "pdf" | "pdf-slides" | "docx" | "md" | "txt" | "print";

// Cor estável por apresentador (mesma ordem em todos os formatos).
const PRESENTER_COLORS = ["6C2BD9", "0E8F80", "D9480F", "1C6ED6", "C2255C", "2B8A3E", "9C36B5", "E67700"];
export const presenterColor = (index: number): string => PRESENTER_COLORS[((index % PRESENTER_COLORS.length) + PRESENTER_COLORS.length) % PRESENTER_COLORS.length];
const rgb = (hex: string): [number, number, number] => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

/** [1,2,3,5,7,8] → "1–3, 5, 7–8". */
export function formatSlideList(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const out: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    out.push(j > i ? `${sorted[i]}–${sorted[j]}` : `${sorted[i]}`);
    i = j;
  }
  return out.join(", ");
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "Roteiro de falas · 10 slides · ~4 min 30 s de fala". */
export function scriptSubtitle(script: SpeechScript): string {
  const head = script.presenter ? `Roteiro de ${script.presenter}` : "Roteiro de falas";
  return `${head} · ${plural(script.slides.length, "slide", "slides")} · ~${formatDuration(script.totalSeconds)} de fala`;
}

function handoffLabel(seg: SpeechSegment): string {
  return seg.nextPresenter ? `Passa para ${seg.nextPresenter}` : "Transição";
}

function scriptFileName(script: SpeechScript, ext: string): string {
  return exportFileName(script.title, ext, script.presenter ? `roteiro-${script.presenter}` : "roteiro");
}

// ────────────────────────────────────────────────────────────────
// TXT e Markdown
// ────────────────────────────────────────────────────────────────

export function scriptToText(script: SpeechScript): string {
  const rule = "─".repeat(56);
  const lines: string[] = [script.title.toUpperCase(), `${scriptSubtitle(script)} (${script.wordsPerMinute} palavras/min)`, ""];
  if (!script.presenter && script.presenters.length > 1) {
    lines.push("APRESENTADORES");
    const width = Math.max(...script.presenters.map((p) => p.name.length));
    for (const p of script.presenters) {
      lines.push(`  ${p.name.padEnd(width)}   slides ${formatSlideList(p.slides) || "—"}   ${plural(p.words, "palavra", "palavras")}   ~${formatDuration(p.seconds)}`);
    }
    lines.push("");
  }
  for (const s of script.slides) {
    lines.push(rule, `SLIDE ${s.number} · ${s.headline}   [${formatClock(s.startSeconds)}]`, rule, "");
    if (s.cue) lines.push(`  Deixa (${s.cue.presenter}): "${s.cue.text}"`, "");
    if (!s.segments.length) lines.push("(sem fala neste slide)", "");
    for (const seg of s.segments) {
      if (seg.text) lines.push(`${seg.presenter.toUpperCase()} (~${formatDuration(seg.seconds)})`, seg.text, "");
      if (seg.handoff) lines.push(`  » ${handoffLabel(seg)}: "${seg.handoff}"`, "");
    }
    if (s.notes) lines.push(`Notas: ${s.notes}`, "");
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

const mdEscape = (s: string) => s.replace(/([\\`*_[\]#|<>])/g, "\\$1");

export function scriptToMarkdown(script: SpeechScript): string {
  const out: string[] = [`# ${mdEscape(script.title)}`, "", `_${scriptSubtitle(script)} (${script.wordsPerMinute} palavras/min)_`, ""];
  if (!script.presenter && script.presenters.length > 1) {
    out.push("| Apresentador | Slides | Palavras | Tempo |", "| --- | --- | ---: | ---: |");
    for (const p of script.presenters) out.push(`| ${mdEscape(p.name)} | ${formatSlideList(p.slides) || "—"} | ${p.words} | ~${formatDuration(p.seconds)} |`);
    out.push("");
  }
  for (const s of script.slides) {
    out.push(`## Slide ${s.number} · ${mdEscape(s.headline)}`, "", `\`${formatClock(s.startSeconds)}\``, "");
    if (s.cue) out.push(`> _Deixa (${mdEscape(s.cue.presenter)}):_ “${mdEscape(s.cue.text)}”`, "");
    if (!s.segments.length) out.push("_Sem fala neste slide._", "");
    for (const seg of s.segments) {
      if (seg.text) {
        out.push(`**${mdEscape(seg.presenter)}** · ~${formatDuration(seg.seconds)}`, "");
        out.push(...seg.text.split(/\n{2,}/).flatMap((p) => [mdEscape(p).replace(/\n/g, "  \n"), ""]));
      }
      if (seg.handoff) out.push(`> **${handoffLabel(seg)}:** ${mdEscape(seg.handoff)}`, "");
    }
    if (s.notes) out.push(`**Notas:** ${mdEscape(s.notes).replace(/\n/g, "  \n")}`, "");
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}

// ────────────────────────────────────────────────────────────────
// PDF (A4, retrato)
// ────────────────────────────────────────────────────────────────

const A4_W = 595.28;
const A4_H = 841.89;
const M = 54;
const INK: [number, number, number] = [28, 28, 34];
const MUTED: [number, number, number] = [118, 118, 128];
const BRAND: [number, number, number] = [108, 43, 217];

class ScriptPdf {
  pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  y = M;
  readonly width = A4_W - 2 * M;

  constructor(private script: SpeechScript) {
    this.pdf.setProperties({ title: `${script.title} — roteiro`, creator: "SlideAI", subject: scriptSubtitle(script) });
  }

  private font(size: number, style: "normal" | "bold" | "italic" | "bolditalic" = "normal", color: [number, number, number] = INK) {
    this.pdf.setFont("helvetica", style);
    this.pdf.setFontSize(size);
    this.pdf.setTextColor(...color);
  }

  newPage() { this.pdf.addPage(); this.y = M; }

  ensure(h: number) { if (this.y + h > A4_H - M - 18) this.newPage(); }

  /** Texto quebrado em linhas; quebra página entre linhas. */
  text(raw: string, size: number, opts: { style?: "normal" | "bold" | "italic" | "bolditalic"; color?: [number, number, number]; indent?: number; gapAfter?: number; lineHeight?: number } = {}) {
    const indent = opts.indent ?? 0;
    this.font(size, opts.style, opts.color);
    const lh = size * (opts.lineHeight ?? 1.45);
    for (const para of toPdfText(raw).split("\n")) {
      const lines: string[] = para.trim() ? this.pdf.splitTextToSize(para, this.width - indent) : [""];
      for (const ln of lines) {
        this.ensure(lh);
        this.pdf.text(ln, M + indent, this.y + size * 0.8);
        this.y += lh;
      }
    }
    this.y += opts.gapAfter ?? 0;
  }

  cover() {
    const s = this.script;
    this.text(s.title, 22, { style: "bold", gapAfter: 2, lineHeight: 1.25 });
    this.text(scriptSubtitle(s), 10.5, { color: MUTED, gapAfter: 8 });
    this.pdf.setDrawColor(...BRAND);
    this.pdf.setLineWidth(2);
    this.pdf.line(M, this.y, M + 48, this.y);
    this.y += 18;
    if (!s.presenter && s.presenters.length > 1) this.summary();
  }

  private summary() {
    const cols = [0, 0.42, 0.68, 0.84].map((f) => M + f * this.width);
    const row = (cells: string[], bold = false, color: [number, number, number] = INK) => {
      this.ensure(18);
      this.font(9.5, bold ? "bold" : "normal", color);
      cells.forEach((c, i) => this.pdf.text(toPdfText(c), cols[i], this.y + 9, { maxWidth: (cols[i + 1] ?? M + this.width) - cols[i] - 6 }));
      this.y += 17;
    };
    row(["APRESENTADOR", "SLIDES", "PALAVRAS", "TEMPO"], true, MUTED);
    this.pdf.setDrawColor(225, 225, 232);
    this.pdf.setLineWidth(0.6);
    this.pdf.line(M, this.y - 4, M + this.width, this.y - 4);
    for (const p of this.script.presenters) {
      this.pdf.setFillColor(...rgb(presenterColor(p.index)));
      this.pdf.circle(cols[0] + 3, this.y + 6, 2.6, "F");
      this.font(9.5);
      this.pdf.text(toPdfText(p.name), cols[0] + 11, this.y + 9, { maxWidth: cols[1] - cols[0] - 18 });
      this.pdf.text(toPdfText(formatSlideList(p.slides) || "—"), cols[1], this.y + 9);
      this.pdf.text(String(p.words), cols[2], this.y + 9);
      this.pdf.text(`~${toPdfText(formatDuration(p.seconds))}`, cols[3], this.y + 9);
      this.y += 17;
    }
    this.y += 14;
  }

  slideHeader(s: SpeechSlide) {
    this.font(12, "bold");
    const titleLines: string[] = this.pdf.splitTextToSize(toPdfText(s.headline), this.width - 120);
    const h = 14 + titleLines.length * 16;
    this.ensure(h + 50);
    this.pdf.setFillColor(245, 242, 252);
    this.pdf.roundedRect(M, this.y, this.width, h, 4, 4, "F");
    this.font(9, "bold", BRAND);
    this.pdf.text(`SLIDE ${s.number}`, M + 10, this.y + 17);
    this.font(12, "bold");
    titleLines.forEach((ln, i) => this.pdf.text(ln, M + 70, this.y + 18 + i * 16));
    this.font(9, "normal", MUTED);
    this.pdf.text(formatClock(s.startSeconds), M + this.width - 10, this.y + 17, { align: "right" });
    this.y += h + 12;
  }

  segment(seg: SpeechSegment) {
    if (seg.text) {
      this.ensure(44);
      const color = rgb(presenterColor(seg.presenterIndex));
      this.pdf.setFillColor(...color);
      this.pdf.circle(M + 3.5, this.y + 6, 3, "F");
      this.font(10.5, "bold", color);
      this.pdf.text(toPdfText(seg.presenter), M + 12, this.y + 9.5);
      this.font(8.5, "normal", MUTED);
      this.pdf.text(toPdfText(`~${formatDuration(seg.seconds)} · ${plural(seg.words, "palavra", "palavras")}`), M + this.width, this.y + 9.5, { align: "right" });
      this.y += 18;
      this.text(seg.text, 11.5, { indent: 12, gapAfter: 6, lineHeight: 1.5 });
    }
    if (seg.handoff) this.text(`» ${handoffLabel(seg)}: "${seg.handoff}"`, 9.5, { style: "italic", color: MUTED, indent: 12, gapAfter: 8 });
  }

  slideBody(s: SpeechSlide) {
    if (s.cue) this.text(`Deixa (${s.cue.presenter}): "${s.cue.text}"`, 9, { style: "italic", color: MUTED, gapAfter: 6 });
    if (!s.segments.length) this.text("Sem fala neste slide.", 9.5, { style: "italic", color: MUTED, gapAfter: 6 });
    for (const seg of s.segments) this.segment(seg);
    if (s.notes) {
      this.ensure(30);
      this.text("NOTAS", 7.5, { style: "bold", color: MUTED, gapAfter: 1 });
      this.text(s.notes, 9.5, { color: [88, 88, 98], gapAfter: 8 });
    }
    this.y += 10;
  }

  footer() {
    const total = this.pdf.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      this.pdf.setPage(i);
      this.font(8, "normal", MUTED);
      this.pdf.text(toPdfText(this.script.title).slice(0, 80), M, A4_H - 28);
      this.pdf.text(`${i} / ${total}`, A4_W - M, A4_H - 28, { align: "right" });
    }
  }
}

export function scriptToPdf(script: SpeechScript): jsPDF {
  const w = new ScriptPdf(script);
  w.cover();
  for (const s of script.slides) {
    w.slideHeader(s);
    w.slideBody(s);
  }
  w.footer();
  return w.pdf;
}

/**
 * Roteiro com a imagem de cada slide (folheto do apresentador): uma página
 * por slide, imagem no topo e as falas embaixo.
 */
export async function scriptToPdfWithSlides(
  script: SpeechScript,
  deck: { slides: RasterSlide[]; look: DeckLook },
  { onProgress, signal }: { onProgress?: ExportProgress; signal?: AbortSignal } = {},
): Promise<jsPDF> {
  const { createSlideRasterizer, captureEach, encodeLater } = await import("@/lib/exportRaster");
  const wanted = script.slides.map((s) => s.number - 1).filter((i) => deck.slides[i]);
  const slides = wanted.map((i) => deck.slides[i]);
  const raster = await createSlideRasterizer(deck.look, slides, signal);
  let images: Promise<Uint8Array>[];
  try {
    images = await captureEach(raster, slides, { scale: 0.75, background: "#000000" }, ({ canvas }) => encodeLater(canvas, "image/jpeg", 0.85), { signal, onProgress });
  } finally {
    raster.dispose();
  }
  const byNumber = new Map(wanted.map((i, k) => [i + 1, images[k]]));

  const w = new ScriptPdf(script);
  w.cover();
  for (let k = 0; k < script.slides.length; k++) {
    throwIfAborted(signal);
    const s = script.slides[k];
    const img = byNumber.get(s.number);
    const h = w.width * (9 / 16);
    // Um slide por página; o primeiro divide a página com a capa se couber
    // (cabeçalho + imagem + começo da fala).
    if (k > 0) w.newPage(); else w.ensure((img ? h + 16 : 0) + 120);
    w.slideHeader(s);
    if (img) {
      w.ensure(h + 16);
      w.pdf.addImage(await img, "JPEG", M, w.y, w.width, h, `thumb-${s.number}`, "NONE");
      w.pdf.setDrawColor(225, 225, 232);
      w.pdf.setLineWidth(0.5);
      w.pdf.rect(M, w.y, w.width, h);
      w.y += h + 16;
    }
    w.slideBody(s);
  }
  w.footer();
  return w.pdf;
}

// ────────────────────────────────────────────────────────────────
// Word (.docx)
// ────────────────────────────────────────────────────────────────

export function scriptToDocx(script: SpeechScript): Document {
  const children: (Paragraph | Table)[] = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun({ text: script.title, bold: true })] }),
    new Paragraph({
      spacing: { after: 240 },
      children: [new TextRun({ text: `${scriptSubtitle(script)} (${script.wordsPerMinute} palavras/min)`, color: "777777", size: 22 })],
    }),
  ];

  if (!script.presenter && script.presenters.length > 1) {
    const cell = (text: string, opts: { bold?: boolean; color?: string; header?: boolean; width: number }) => new TableCell({
      width: { size: opts.width, type: WidthType.PERCENTAGE },
      shading: opts.header ? { type: ShadingType.CLEAR, color: "auto", fill: "F3F0FB" } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({ children: [new TextRun({ text, bold: opts.bold, color: opts.color, size: 20 })] })],
    });
    const widths = [40, 26, 17, 17];
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: {
        top: { style: BorderStyle.SINGLE, size: 4, color: "DDDDDD" }, bottom: { style: BorderStyle.SINGLE, size: 4, color: "DDDDDD" },
        left: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" }, right: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
        insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "EEEEEE" }, insideVertical: { style: BorderStyle.NONE, size: 0, color: "FFFFFF" },
      },
      rows: [
        new TableRow({ tableHeader: true, children: ["Apresentador", "Slides", "Palavras", "Tempo"].map((t, i) => cell(t, { bold: true, header: true, color: "555555", width: widths[i] })) }),
        ...script.presenters.map((p) => new TableRow({
          children: [
            cell(p.name, { bold: true, color: presenterColor(p.index), width: widths[0] }),
            cell(formatSlideList(p.slides) || "—", { width: widths[1] }),
            cell(String(p.words), { width: widths[2] }),
            cell(`~${formatDuration(p.seconds)}`, { width: widths[3] }),
          ],
        })),
      ],
    }));
  }

  for (const s of script.slides) {
    children.push(new Paragraph({
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 360, after: 120 },
      keepNext: true,
      children: [
        new TextRun({ text: `Slide ${s.number}  `, color: "6C2BD9" }),
        new TextRun({ text: s.headline }),
        new TextRun({ text: `   ${formatClock(s.startSeconds)}`, color: "999999", size: 20 }),
      ],
    }));
    if (s.cue) {
      children.push(new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: `Deixa (${s.cue.presenter}): “${s.cue.text}”`, italics: true, color: "888888", size: 19 })] }));
    }
    if (!s.segments.length) children.push(new Paragraph({ children: [new TextRun({ text: "Sem fala neste slide.", italics: true, color: "999999" })] }));
    for (const seg of s.segments) {
      if (seg.text) {
        children.push(new Paragraph({
          spacing: { before: 160, after: 60 },
          keepNext: true,
          children: [
            new TextRun({ text: seg.presenter, bold: true, color: presenterColor(seg.presenterIndex) }),
            new TextRun({ text: `   ~${formatDuration(seg.seconds)} · ${plural(seg.words, "palavra", "palavras")}`, color: "999999", size: 18 }),
          ],
        }));
        for (const para of seg.text.split(/\n{2,}/)) {
          children.push(new Paragraph({
            spacing: { after: 120, line: 320 },
            children: para.split("\n").map((ln, i) => new TextRun({ text: ln, size: 24, break: i > 0 ? 1 : undefined })),
          }));
        }
      }
      if (seg.handoff) {
        children.push(new Paragraph({
          spacing: { after: 120 },
          indent: { left: 360 },
          children: [new TextRun({ text: `» ${handoffLabel(seg)}: `, italics: true, bold: true, color: "777777", size: 20 }), new TextRun({ text: `“${seg.handoff}”`, italics: true, color: "777777", size: 20 })],
        }));
      }
    }
    if (s.notes) {
      children.push(new Paragraph({
        spacing: { before: 80, after: 120 },
        children: [new TextRun({ text: "Notas: ", bold: true, color: "888888", size: 19 }), new TextRun({ text: s.notes, color: "666666", size: 19 })],
      }));
    }
  }

  return new Document({
    creator: "SlideAI",
    title: `${script.title} — roteiro`,
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{
      properties: { page: { margin: { top: 1134, bottom: 1134, left: 1134, right: 1134 } } },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.RIGHT,
            children: [new TextRun({ text: `${script.title} · `, color: "999999", size: 16 }), new TextRun({ children: [PageNumber.CURRENT, " / ", PageNumber.TOTAL_PAGES], color: "999999", size: 16 })],
          })],
        }),
      },
      children,
    }],
  });
}

// ────────────────────────────────────────────────────────────────
// Impressão
// ────────────────────────────────────────────────────────────────

/** Texto do deck entra como texto, nunca como HTML (a janela é da mesma origem do app). */
const esc = (v: unknown): string =>
  String(v ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
const escBlock = (v: string) => esc(v).replace(/\n/g, "<br>");

export function scriptToHtml(script: SpeechScript): string {
  const summary = !script.presenter && script.presenters.length > 1
    ? `<table class="sum"><thead><tr><th>Apresentador</th><th>Slides</th><th>Palavras</th><th>Tempo</th></tr></thead><tbody>${script.presenters.map((p) =>
      `<tr><td><span class="dot" style="background:#${presenterColor(p.index)}"></span>${esc(p.name)}</td><td>${esc(formatSlideList(p.slides) || "—")}</td><td>${p.words}</td><td>~${esc(formatDuration(p.seconds))}</td></tr>`).join("")}</tbody></table>`
    : "";
  const slides = script.slides.map((s) => `
    <section class="slide">
      <h2><span class="no">Slide ${s.number}</span>${esc(s.headline)}<span class="clock">${esc(formatClock(s.startSeconds))}</span></h2>
      ${s.cue ? `<p class="cue">Deixa (${esc(s.cue.presenter)}): “${esc(s.cue.text)}”</p>` : ""}
      ${s.segments.length ? "" : `<p class="cue">Sem fala neste slide.</p>`}
      ${s.segments.map((seg) => `
        ${seg.text ? `<div class="seg" style="--c:#${presenterColor(seg.presenterIndex)}"><h3>${esc(seg.presenter)}<small>~${esc(formatDuration(seg.seconds))} · ${seg.words} palavras</small></h3><p>${escBlock(seg.text)}</p></div>` : ""}
        ${seg.handoff ? `<p class="handoff"><b>» ${esc(handoffLabel(seg))}:</b> “${esc(seg.handoff)}”</p>` : ""}`).join("")}
      ${s.notes ? `<p class="notes"><b>Notas:</b> ${escBlock(s.notes)}</p>` : ""}
    </section>`).join("");
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(script.title)} — roteiro</title>
<style>
  body{font-family:Georgia,"Times New Roman",serif;max-width:760px;margin:40px auto;padding:0 28px;line-height:1.6;color:#1c1c22}
  h1{font-size:26px;margin:0 0 4px} .sub{color:#777;margin:0 0 20px;font-family:system-ui,sans-serif;font-size:13px}
  .sum{border-collapse:collapse;width:100%;margin:0 0 24px;font:13px system-ui,sans-serif} .sum th{text-align:left;color:#777;font-weight:600;border-bottom:1px solid #ddd;padding:4px 6px} .sum td{padding:4px 6px;border-bottom:1px solid #f0f0f0}
  .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
  .slide{margin-top:26px;break-inside:auto}
  h2{font:600 16px system-ui,sans-serif;background:#f5f2fc;padding:8px 12px;border-radius:6px;display:flex;gap:10px;align-items:baseline;break-after:avoid}
  h2 .no{color:#6c2bd9;font-size:12px;letter-spacing:.06em;text-transform:uppercase;white-space:nowrap} h2 .clock{margin-left:auto;color:#999;font-weight:400;font-size:12px}
  .seg{margin:14px 0 6px;padding-left:12px;border-left:3px solid var(--c)} .seg h3{font:700 14px system-ui,sans-serif;color:var(--c);margin:0 0 4px;break-after:avoid} .seg h3 small{color:#999;font-weight:400;margin-left:8px}
  .seg p{margin:0;font-size:16px} .handoff,.cue{font-style:italic;color:#777;font-size:13px;margin:6px 0 6px 15px} .notes{color:#666;font-size:13px;font-family:system-ui,sans-serif}
  @media print{body{margin:0 auto}}
</style></head><body>
<h1>${esc(script.title)}</h1><p class="sub">${esc(scriptSubtitle(script))} (${script.wordsPerMinute} palavras/min)</p>
${summary}${slides}
</body></html>`;
}

/**
 * Imprime num iframe escondido da própria página. Antes abria uma janela
 * (window.open) depois de carregar o roteiro — fora do clique, o Safari e
 * bloqueadores de pop-up barravam a janela e a impressão não acontecia.
 */
export function printScript(script: SpeechScript): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement("iframe");
    frame.setAttribute("aria-hidden", "true");
    frame.setAttribute("tabindex", "-1");
    frame.title = "roteiro";
    // Tamanho zero (não display:none: o Firefox não imprime iframe escondido assim).
    frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
    document.body.appendChild(frame);
    const win = frame.contentWindow;
    const doc = frame.contentDocument;
    if (!win || !doc) {
      frame.remove();
      reject(new Error("Não foi possível abrir a impressão neste navegador."));
      return;
    }
    doc.open();
    doc.write(scriptToHtml(script));
    doc.close();
    let removed = false;
    const remove = () => { if (!removed) { removed = true; frame.remove(); } };
    win.addEventListener("afterprint", () => setTimeout(remove, 500), { once: true });
    setTimeout(() => {
      try {
        win.focus();
        win.print();
        resolve();
      } catch (e) {
        remove();
        reject(e);
        return;
      }
      // Navegadores sem afterprint: some depois de um tempo folgado.
      setTimeout(remove, 5 * 60_000);
    }, 250);
  });
}

// ────────────────────────────────────────────────────────────────
// Ponto de entrada
// ────────────────────────────────────────────────────────────────

export async function exportSpeechScript(
  script: SpeechScript,
  format: ScriptFormat,
  opts: { deck?: { slides: RasterSlide[]; look: DeckLook }; onProgress?: ExportProgress; signal?: AbortSignal } = {},
): Promise<void> {
  switch (format) {
    case "pdf":
      downloadBlob(scriptToPdf(script).output("blob"), scriptFileName(script, "pdf"));
      return;
    case "pdf-slides": {
      if (!opts.deck) throw new Error("Slides indisponíveis para o roteiro com imagens");
      const pdf = await scriptToPdfWithSlides(script, opts.deck, opts);
      downloadBlob(pdf.output("blob"), scriptFileName(script, "pdf").replace(/\.pdf$/, "-com-slides.pdf"));
      return;
    }
    case "docx":
      downloadBlob(await Packer.toBlob(scriptToDocx(script)), scriptFileName(script, "docx"));
      return;
    case "md":
      downloadBlob(new Blob([scriptToMarkdown(script)], { type: "text/markdown;charset=utf-8" }), scriptFileName(script, "md"));
      return;
    case "txt":
      downloadBlob(new Blob([scriptToText(script)], { type: "text/plain;charset=utf-8" }), scriptFileName(script, "txt"));
      return;
    case "print":
      await printScript(script);
      return;
  }
}
