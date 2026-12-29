// O que a IA escreve sem fonte não pode parecer fato.
import { describe, expect, it } from "vitest";
import {
  citesSource, comesFromUser, isMadeUpSource, isNamedAuthor, numbersIn, sourcesInRequest, uniqueSources,
} from "../../supabase/functions/_shared/honesty.ts";

describe("honestidade do conteúdo", () => {
  it("citação só vale com autor identificado", () => {
    for (const a of ["Paulo Freire", "Provérbio popular", "Moradora do bairro", "IBGE"]) expect(isNamedAuthor(a), a).toBe(true);
    for (const a of [undefined, null, "", "Autor", "Autor desconhecido", "Anônimo", "o autor", "Unknown", "Desconhecido", "—"]) expect(isNamedAuthor(a), String(a)).toBe(false);
  });

  it("lê números com ponto, vírgula e unidade", () => {
    expect(numbersIn("R$ 1.250,50 em 2024 e 12,5%")).toEqual([1250.5, 2024, 12.5]);
    expect(numbersIn("1.250 alunos")).toEqual([1250, 1.25]);
    expect(numbersIn("sem número")).toEqual([]);
  });

  it("reconhece o número que o usuário escreveu no pedido", () => {
    const request = "Vendemos R$ 1.250 mil em 2025, 38% a mais que em 2024 (905 mil).";
    expect(comesFromUser("R$ 1.250 mil", request)).toBe(true);
    expect(comesFromUser("38%", request)).toBe(true);
    expect(comesFromUser([1250, 905], request)).toBe(true);
    expect(comesFromUser([1250, 700], request)).toBe(false);
    expect(comesFromUser("72%", request)).toBe(false);
    expect(comesFromUser("muitos", request)).toBe(false);
    expect(comesFromUser("38%", undefined)).toBe(false);
  });

  it("ano ou fonte no texto já dá origem ao número", () => {
    expect(citesSource("visitantes em 2023")).toBe(true);
    expect(citesSource("segundo o IBGE")).toBe(true);
    expect(citesSource("dos clientes voltam")).toBe(false);
  });

  it("junta as fontes do pedido e as dos slides, sem repetir nem citar dado inventado", () => {
    const request = "Aula sobre clima.\nFontes: IPCC, relatório de 2023; Atlas do Clima\n\nVer https://exemplo.org/dados.";
    expect(sourcesInRequest(request)).toEqual(["IPCC, relatório de 2023", "Atlas do Clima", "https://exemplo.org/dados"]);
    expect(sourcesInRequest("Fale das fontes de energia: solar e eólica")).toEqual([]);
    expect(uniqueSources(["Fonte: IBGE, 2022", "IBGE, 2022", undefined, "dados fictícios", "INPE"])).toEqual(["IBGE, 2022", "INPE"]);
    expect(isMadeUpSource("Dados de exemplo")).toBe(true);
    expect(isMadeUpSource("Atlas do Clima")).toBe(false);
  });
});
