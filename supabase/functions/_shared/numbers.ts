// Leitura de número escrito por gente, nos dois formatos ("1.234,5" e
// "1,234.5"). Regra única do servidor (diagramas e gráficos) e da contagem
// animada no slide: antes cada lado tinha a sua, e "1.840" virava 1,84.
// Módulo puro (Deno e Vite).

export interface LocaleNumber {
  value: number;
  /** Casas decimais escritas no texto ("1,50" = 2). */
  decimals: number;
  decimalSep: "," | ".";
  /** Separador de milhar usado no texto, se houver. */
  groupSep?: "," | ".";
}

/**
 * Um separador só é ambíguo: seguido de exatamente três dígitos, com um a três
 * dígitos antes e sem zero à esquerda, é milhar ("1.840", "10,000"); nos demais
 * casos é decimal ("4,2", "0.125").
 */
export function parseLocaleNumber(text: string): LocaleNumber | null {
  const s = text.trim().replace(/[.,]+$/, "");
  if (!/^-?\d[\d.,]*$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  if (last < 0) return finite(s, 0, ",");
  const sep = s[last] as "," | ".";
  const other = sep === "." ? "," : ".";
  const count = s.split(sep).length - 1;
  if (s.includes(other)) {
    // Os dois aparecem: o último é o decimal, o outro separa milhares.
    if (count > 1) return null;
    return finite(s.split(other).join("").replace(sep, "."), s.length - last - 1, sep, other);
  }
  const grouped = count > 1 ? /^-?\d{1,3}([.,]\d{3})+$/.test(s) : /^-?[1-9]\d{0,2}[.,]\d{3}$/.test(s);
  if (grouped) return finite(s.split(sep).join(""), 0, other, sep);
  if (count > 1) return null;
  return finite(s.replace(sep, "."), s.length - last - 1, sep);
}

function finite(plain: string, decimals: number, decimalSep: "," | ".", groupSep?: "," | "."): LocaleNumber | null {
  const value = Number(plain);
  return Number.isFinite(value) ? { value, decimals, decimalSep, ...(groupSep ? { groupSep } : {}) } : null;
}
