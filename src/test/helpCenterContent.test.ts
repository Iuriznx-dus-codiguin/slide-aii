import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  ERROR_ARTICLE_LINKS,
  HELP_CATEGORIES,
  MIGRATION_FILES,
  SITEMAP_FILE,
  HELP_INDEX_FILE,
  buildHelpIndex,
  buildSitemap,
  buildSql,
  internalLinks,
  loadArticles,
} from "../../scripts/help-center.ts";
import { HELP_CATEGORY_META } from "../lib/helpCategories";
import {
  ENTERPRISE_CONTACT_PATH, PLAN_MONTHLY_CREDITS, PLAN_PRICES, SINGLE_PURCHASE_CREDITS, TYPICAL_DECK_CREDITS, cycleDiscountPct,
  maxDecks, MIN_DECK_LABEL, monthlyEquivalent, planFor, type SubscriptionFamily,
} from "../lib/cakto";

const fmt = (n: number) => n.toLocaleString("pt-BR");

// A Central de Ajuda é publicada por migração gerada a partir dos .md em
// docs/central-de-ajuda. Estes testes impedem que o conteúdo publicado e os
// arquivos fiquem diferentes, e que um link aponte para artigo inexistente.
const articles = loadArticles();
const slugs = new Set(articles.map((a) => a.slug));

describe("Central de Ajuda", () => {
  it("as migrações estão atualizadas com os arquivos .md", () => {
    const sql = buildSql(articles);
    for (const f of MIGRATION_FILES) expect(readFileSync(f, "utf8")).toBe(sql);
  });

  it("o sitemap lista todos os artigos (gerado pelo mesmo script)", () => {
    expect(readFileSync(SITEMAP_FILE, "utf8")).toBe(buildSitemap(articles));
  });

  it("o índice da Central (lista de /ajuda sem esperar o banco) está atualizado", () => {
    expect(readFileSync(HELP_INDEX_FILE, "utf8")).toBe(buildHelpIndex(articles));
  });

  it("links internos /ajuda/<slug> apontam para artigos existentes", () => {
    const broken = articles.flatMap((a) => internalLinks(a).filter((s) => !slugs.has(s)).map((s) => `${a.slug} → ${s}`));
    expect(broken).toEqual([]);
  });

  it("o catálogo de erros só aponta para artigos existentes", () => {
    const broken = Object.entries(ERROR_ARTICLE_LINKS).flatMap(([code, xs]) => xs.filter((s) => !slugs.has(s)).map((s) => `${code} → ${s}`));
    expect(broken).toEqual([]);
  });

  it("toda categoria tem rótulo na interface e ao menos um artigo", () => {
    for (const c of HELP_CATEGORIES) {
      expect(HELP_CATEGORY_META[c]?.label, c).toBeTruthy();
      expect(articles.some((a) => a.category === c), c).toBe(true);
    }
  });

  it("valores citados nos artigos batem com as regras de cobrança", () => {
    const custo = articles.find((a) => a.slug === "custo-por-apresentacao")!.content;
    expect(custo).toContain("| 10 slides, equilibrado | 120 |");
    expect(custo).toContain("| 20 slides, longo, com falas | 280 (o máximo) |");
    const planos = articles.find((a) => a.slug === "planos-e-precos")!.content;
    expect(planos).toContain(`| Pagamento único | ${PLAN_PRICES.single} | ${fmt(SINGLE_PURCHASE_CREDITS)} créditos permanentes`);
    expect(planos).toContain(ENTERPRISE_CONTACT_PATH);
    for (const [family, name] of [["edu", "EDU"], ["pro", "PRO"]] as [SubscriptionFamily, string][]) {
      const monthly = PLAN_MONTHLY_CREDITS[planFor(family, "mensal")];
      expect(planos).toContain(`## ${name} — ${fmt(monthly)} créditos por mês`);
      expect(planos).toContain(`até ${maxDecks(monthly)} apresentações por mês, de ${MIN_DECK_LABEL}`);
      expect(planos).toContain(`| Mensal | ${PLAN_PRICES[planFor(family, "mensal")]} | — | — |`);
      for (const [label, cycle] of [["Trimestral", "trimestral"], ["Anual", "anual"]] as const) {
        const plan = planFor(family, cycle);
        expect(planos).toContain(`| ${label} | ${PLAN_PRICES[plan]} | R$ ${monthlyEquivalent(plan)}/mês | ${cycleDiscountPct(plan)}% |`);
      }
      expect(custo).toContain(`| ${name} | ${fmt(monthly)} por mês | até ${maxDecks(monthly)} por mês | até ${Math.floor(monthly / TYPICAL_DECK_CREDITS)} por mês |`);
    }
  });

  it("nenhum artigo cita valores da tabela antiga nem o bônus de ativação como vigente", () => {
    const stale = /\bMAX\b|ilimitad|1\.700|8\.500|147,00|375,00|1\.164|3\.200|16\.000|49,90\/mês|127,90|397,90|147,90|377,90|1\.175|dez vezes|bônus de ativação (do|de \d|vale)/;
    const hits = articles.filter((a) => stale.test(a.content)).map((a) => `${a.slug}: ${a.content.match(stale)?.[0]}`);
    expect(hits).toEqual([]);
  });
});
