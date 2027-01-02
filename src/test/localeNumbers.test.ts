// Números com separador de milhar: "1.840" é mil oitocentos e quarenta.
import { describe, expect, it } from "vitest";
import { parseLocaleNumber } from "../../supabase/functions/_shared/numbers.ts";
import { parseValue } from "../../supabase/functions/_shared/visualBlock.ts";
import { sanitizeChart } from "../../supabase/functions/_shared/chartSpec.ts";
import { formatAnimatedNumber, parseNumberFromString } from "@/lib/animations";

describe("leitura do número", () => {
  it.each([
    ["1.840", 1840], ["10.000", 10000], ["1.234.567", 1234567], ["1.234,5", 1234.5], ["1,234.5", 1234.5],
    ["1,46", 1.46], ["3.4", 3.4], ["0.125", 0.125], ["0,125", 0.125], ["12", 12], ["-3,5", -3.5], ["1,840", 1840], ["4,2", 4.2], ["2023", 2023],
  ])("%s", (text, value) => {
    expect(parseLocaleNumber(text)?.value).toBeCloseTo(value);
  });

  it("os valores de diagrama e gráfico seguem a mesma regra", () => {
    expect(parseValue("1.840 entregas")).toEqual({ value: 1840, unit: "entregas" });
    expect(parseValue("R$ 1.234.567")).toEqual({ value: 1234567, unit: "R$" });
    expect(parseValue("R$ 1,2 mi")).toEqual({ value: 1.2, unit: "R$ mi" });
    expect(parseValue("45%")).toEqual({ value: 45, unit: "%" });
    expect(sanitizeChart({ type: "bar", labels: ["a", "b"], values: ["1.200", "950"] })?.values).toEqual([1200, 950]);
  });
});

describe("contador animado", () => {
  const last = (text: string) => {
    const p = parseNumberFromString(text)!;
    return `${p.prefix}${formatAnimatedNumber(p.num, p.num, p.decimalSep, p.groupSep, p.decimals)}${p.suffix}`;
  };

  it("o último quadro é exatamente o texto do slide", () => {
    for (const text of ["1.840", "R$ 1.200", "10.000 km", "R$ 4,2 mi", "78%", "1,46 tri", "R$ 1,50", "1.234,5 kg", "3x", "2.5M"]) {
      expect(last(text), text).toBe(text);
    }
  });

  it("no meio da contagem o milhar também aparece separado", () => {
    const p = parseNumberFromString("12.500 km")!;
    expect(formatAnimatedNumber(6250, p.num, p.decimalSep, p.groupSep, p.decimals)).toBe("6.250");
    expect(formatAnimatedNumber(950, p.num, p.decimalSep, p.groupSep, p.decimals)).toBe("950");
  });
});
