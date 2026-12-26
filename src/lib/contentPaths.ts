// Endereços das páginas de conteúdo (src/lib/contentPages.ts), sem nenhuma
// importação: os scripts de Node (sitemap em scripts/help-center.ts e
// pré-renderização em scripts/prerender-routes.ts) leem daqui, porque não
// resolvem o atalho "@/". src/test/contentPages.test.ts confere que esta lista
// e as páginas são as mesmas.

/** Data da última revisão do conteúdo (dateModified e lastmod do sitemap). */
export const CONTENT_PAGES_UPDATED = "2026-12-26";

export const CONTENT_PATHS = [
  "/slides-com-ia",
  "/powerpoint-com-ia",
  "/guias",
  "/guias/como-fazer-uma-apresentacao",
  "/guias/quantos-slides-deve-ter-uma-apresentacao",
  "/guias/prompts-para-criar-apresentacao-com-ia",
] as const;
