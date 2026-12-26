import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTENT_PAGES, GUIDES_HUB } from "@/lib/contentPages";
import { CONTENT_PATHS } from "@/lib/contentPaths";
import { TEMPLATES } from "@/lib/templates";
import { TEMPLATE_GUIDES } from "@/lib/templateGuides";
import { BRAND_ALTERNATE_NAMES, organizationJsonLd, websiteJsonLd } from "@/lib/seo";
import { plainText } from "@/lib/richText";
import { loadArticles } from "../../scripts/help-center.ts";
import { INDEXNOW_KEY, buildPayload, sitemapUrls } from "../../scripts/indexnow.ts";

// Páginas de conteúdo para busca (/slides-com-ia, /powerpoint-com-ia, /guias).
// Mesmas regras dos guias de template: limites de exibição no Google, conteúdo
// próprio suficiente e nenhum link quebrado.
const textOf = (p: (typeof CONTENT_PAGES)[number]) =>
  [
    p.h1, ...p.lead,
    ...p.sections.flatMap((s) => [s.title, ...s.blocks.flatMap((b) => {
      if (b.type === "p" || b.type === "pre") return [b.text];
      if (b.type === "table") return [...b.head, ...b.rows.flat()];
      return b.items;
    })]),
    ...p.faq.flatMap((f) => [f.q, f.a]),
  ].map(plainText).join(" ");

const articleSlugs = new Set(loadArticles().map((a) => a.slug));
const knownRoutes = new Set<string>([
  "/", "/templates", "/ajuda", "/sobre", "/contato", "/termos", "/privacidade",
  ...CONTENT_PATHS,
  ...TEMPLATES.map((t) => `/templates/${t.id}`),
  ...[...articleSlugs].map((s) => `/ajuda/${s}`),
]);

describe("páginas de conteúdo", () => {
  it("a lista de endereços dos scripts é a mesma das páginas", () => {
    expect([...CONTENT_PATHS].sort()).toEqual([...CONTENT_PAGES.map((p) => p.path), GUIDES_HUB.path].sort());
  });

  it("título até 60 caracteres e descrição entre 120 e 160, sem repetir outras páginas", () => {
    for (const p of [...CONTENT_PAGES, GUIDES_HUB]) {
      expect(p.seoTitle.length, p.seoTitle).toBeLessThanOrEqual(60);
      expect(p.metaDescription.length, p.metaDescription).toBeGreaterThanOrEqual(120);
      expect(p.metaDescription.length, p.metaDescription).toBeLessThanOrEqual(160);
    }
    const titles = [...CONTENT_PAGES, GUIDES_HUB].map((p) => p.seoTitle).concat(TEMPLATE_GUIDES.map((g) => g.seoTitle));
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([]);
  });

  it("cada página tem conteúdo próprio suficiente e FAQ", () => {
    const short = CONTENT_PAGES.map((p) => [p.path, textOf(p).split(/\s+/).length] as const).filter(([, n]) => n < 700);
    expect(short).toEqual([]);
    for (const p of CONTENT_PAGES) expect(p.faq.length, p.path).toBeGreaterThanOrEqual(3);
  });

  it("todos os links internos apontam para páginas que existem", () => {
    const broken: string[] = [];
    for (const p of CONTENT_PAGES) {
      const texts = [textOf(p), ...p.sections.flatMap((s) => s.blocks.flatMap((b) => ("text" in b ? [b.text] : "items" in b ? b.items : b.rows.flat()))), ...p.lead, ...p.faq.map((f) => f.a)];
      for (const t of texts) {
        for (const m of t.matchAll(/\]\((\/[^)#\s]*)/g)) if (!knownRoutes.has(m[1])) broken.push(`${p.path} → ${m[1]}`);
      }
      for (const r of p.related) if (!knownRoutes.has(r.to)) broken.push(`${p.path} → ${r.to}`);
    }
    expect([...new Set(broken)]).toEqual([]);
  });

  it("não promete plano gratuito para gerar", () => {
    for (const p of CONTENT_PAGES) {
      const text = textOf(p);
      expect(text, p.path).not.toMatch(/plano gr[aá]tis|gerar de gra[cç]a|100% gr[aá]tis|ilimitad/i);
    }
  });
});

describe("marca nos dados estruturados", () => {
  it("Organization e WebSite levam os nomes alternativos da marca", () => {
    expect(BRAND_ALTERNATE_NAMES).toContain("SlideAI Brasil");
    expect(organizationJsonLd().alternateName).toEqual(BRAND_ALTERNATE_NAMES);
    expect(websiteJsonLd().alternateName).toEqual(BRAND_ALTERNATE_NAMES);
  });
});

describe("IndexNow", () => {
  it("o arquivo da chave está em public/ e o envio usa as URLs do sitemap", () => {
    const keyFile = `public/${INDEXNOW_KEY}.txt`;
    expect(existsSync(keyFile)).toBe(true);
    expect(readFileSync(keyFile, "utf8").trim()).toBe(INDEXNOW_KEY);
    const urls = sitemapUrls(readFileSync("public/sitemap.xml", "utf8"));
    for (const path of CONTENT_PATHS) expect(urls).toContain(`https://slideai.com.br${path}`);
    expect(buildPayload(urls)).toMatchObject({ host: "slideai.com.br", keyLocation: `https://slideai.com.br/${INDEXNOW_KEY}.txt` });
  });
});
