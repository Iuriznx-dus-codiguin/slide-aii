// Utilitários comuns a todos os exports (apresentação e roteiro de falas):
// nome de arquivo, download, cancelamento e texto seguro para as fontes
// padrão do PDF.

/** Nome de arquivo legível: sem acento, minúsculo, com hífens ("Energia eólica" → "energia-eolica"). */
export function exportBaseName(title: string, fallback = "apresentacao"): string {
  const base = (title || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
  return base || fallback;
}

/** "energia-eolica-roteiro.pdf" a partir do título, sufixo opcional e extensão. */
export function exportFileName(title: string, ext: string, suffix?: string): string {
  return `${exportBaseName(title)}${suffix ? `-${exportBaseName(suffix, "")}` : ""}.${ext.replace(/^\./, "")}`;
}

/**
 * Baixa um Blob. O object URL só é liberado depois: revogar logo após o
 * clique cancelava o download no Safari e no Firefox.
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.rel = "noopener";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Erro de cancelamento pelo usuário: quem chama mostra "cancelado", não "falhou". */
export class ExportCancelledError extends Error {
  constructor() {
    super("Exportação cancelada");
    this.name = "ExportCancelledError";
  }
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new ExportCancelledError();
}

export const isExportCancelled = (e: unknown): boolean =>
  e instanceof ExportCancelledError || (e instanceof DOMException && e.name === "AbortError");

/** Progresso: `done` de `total` etapas concluídas. */
export type ExportProgress = (done: number, total: number) => void;

// As 14 fontes padrão do PDF (Helvetica etc.) só têm a tabela WinAnsi: setas,
// triângulos e emoji saíam como lixo ("▸" virava "%¸"). Troca pelo
// equivalente mais próximo e remove o que não tem equivalente.
const PDF_REPLACEMENTS: Record<string, string> = {
  "→": "»", "⇒": "»", "➜": "»", "➔": "»", "↪": "»", "▸": "»", "►": "»", "▶": "»", "⟶": "»",
  "←": "«", "⇐": "«", "◂": "«", "◄": "«",
  "↔": "<->", "↑": "^", "↓": "v",
  "✓": "v", "✔": "v", "✗": "x", "✘": "x",
  "●": "•", "◦": "•", "▪": "•", "■": "•", "□": "•", "○": "•", "◆": "•", "◇": "•", "★": "*", "☆": "*",
  "≈": "~", "≠": "!=", "≤": "<=", "≥": ">=", "−": "-", "‑": "-", "‐": "-", "⁄": "/",
  " ": " ", " ": " ", " ": " ", " ": " ", " ": " ",
};

// Caracteres além do Latin-1 que a codificação WinAnsi cobre.
const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

/** Texto que as fontes padrão do jsPDF desenham sem lixo. */
export function toPdfText(text: string): string {
  let out = "";
  for (const ch of String(text ?? "").normalize("NFC")) {
    const mapped = PDF_REPLACEMENTS[ch];
    if (mapped !== undefined) { out += mapped; continue; }
    const code = ch.codePointAt(0) ?? 0;
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code <= 126) || (code >= 160 && code <= 255) || WIN_ANSI_EXTRA.has(ch)) {
      out += ch;
      continue;
    }
    // Acento combinado que o NFC não juntou, emoji, símbolos: some.
  }
  return out.replace(/[ \t]{2,}/g, " ");
}

/** Posição na tela de um ponto medido no texto reto (TextBlock.tilt, em exportRaster). */
export function tiltPoint(tilt: { deg: number; x: number; y: number } | undefined, x: number, y: number): [number, number] {
  if (!tilt) return [x, y];
  const rad = (tilt.deg * Math.PI) / 180;
  const dx = x - tilt.x;
  const dy = y - tilt.y;
  return [tilt.x + dx * Math.cos(rad) - dy * Math.sin(rad), tilt.y + dx * Math.sin(rad) + dy * Math.cos(rad)];
}
