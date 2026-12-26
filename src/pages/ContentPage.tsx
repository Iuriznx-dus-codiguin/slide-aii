// Página de conteúdo para busca (/slides-com-ia, /powerpoint-com-ia e
// /guias/<slug>): o texto vem de src/lib/contentPages.ts. Pública e
// pré-renderizada no build (scripts/prerender.ts).
import { Link, useLocation } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import "@/components/landing/landing.css";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { ThemeForm } from "@/components/landing/ThemeForm";
import { Seo } from "@/components/Seo";
import { RichText } from "@/components/content/RichText";
import { plainText } from "@/lib/richText";
import { CONTENT_PAGES_UPDATED, contentPageFor, type ContentBlock } from "@/lib/contentPages";
import { LOGO_URL, ORGANIZATION_ID, SITE_NAME, SOFTWARE_ID, absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { PLAN_PRICES } from "@/lib/cakto";
import NotFound from "./NotFound";

const Block = ({ block }: { block: ContentBlock }) => {
  switch (block.type) {
    case "p":
      return <p className="leading-relaxed"><RichText text={block.text} /></p>;
    case "ul":
      return (
        <ul className="list-disc space-y-2 pl-5 leading-relaxed">
          {block.items.map((item) => <li key={item}><RichText text={item} /></li>)}
        </ul>
      );
    case "ol":
      return (
        <ol className="list-decimal space-y-2 pl-5 leading-relaxed">
          {block.items.map((item) => <li key={item}><RichText text={item} /></li>)}
        </ol>
      );
    case "pre":
      return <pre className="overflow-x-auto whitespace-pre-wrap rounded-2xl border border-border bg-muted/50 p-4 font-mono text-sm text-foreground">{block.text}</pre>;
    case "table":
      return (
        // Focável pelo teclado para rolar a tabela no celular.
        <div className="overflow-x-auto rounded-xl border border-border" tabIndex={0} role="region" aria-label={`Tabela: ${block.head.filter(Boolean).join(", ")}`}>
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-left">
              <tr>{block.head.map((h, i) => <th key={i} scope="col" className="px-3 py-2 font-semibold text-foreground align-bottom">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {block.rows.map((row, i) => (
                <tr key={i} className="align-top">
                  {row.map((cell, j) => j === 0
                    ? <th key={j} scope="row" className="px-3 py-2 text-left font-medium text-foreground">{cell}</th>
                    : <td key={j} className="px-3 py-2"><RichText text={cell} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
};

const ContentPage = () => {
  const { pathname } = useLocation();
  const page = contentPageFor(pathname);
  if (!page) return <NotFound />;

  const isGuide = page.kind === "guide";
  const crumbs = isGuide ? [{ name: "Guias", path: "/guias" }, { name: page.name, path: page.path }] : [{ name: page.name, path: page.path }];
  const faqJsonLd = page.faq.length
    ? [{
        "@context": "https://schema.org",
        "@type": "FAQPage",
        mainEntity: page.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: plainText(f.a) } })),
      }]
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Seo
        title={page.seoTitle}
        description={page.metaDescription}
        path={page.path}
        type={isGuide ? "article" : "website"}
        modifiedTime={isGuide ? CONTENT_PAGES_UPDATED : undefined}
        jsonLd={[
          isGuide
            ? {
                "@context": "https://schema.org",
                "@type": "Article",
                headline: page.h1,
                description: page.metaDescription,
                inLanguage: "pt-BR",
                mainEntityOfPage: absoluteUrl(page.path),
                image: absoluteUrl("/og-image.png"),
                dateModified: CONTENT_PAGES_UPDATED,
                author: { "@type": "Organization", "@id": ORGANIZATION_ID, name: SITE_NAME },
                publisher: { "@type": "Organization", "@id": ORGANIZATION_ID, name: SITE_NAME, logo: { "@type": "ImageObject", url: LOGO_URL } },
              }
            : {
                "@context": "https://schema.org",
                "@type": "WebPage",
                name: page.h1,
                description: page.metaDescription,
                url: absoluteUrl(page.path),
                inLanguage: "pt-BR",
                dateModified: CONTENT_PAGES_UPDATED,
                about: { "@id": SOFTWARE_ID },
                publisher: { "@id": ORGANIZATION_ID },
              },
          { "@context": "https://schema.org", ...breadcrumbJsonLd(crumbs) },
          ...faqJsonLd,
        ]}
      />
      <Navbar />
      <main className="flex-1 pt-24 pb-16">
        <div className="container mx-auto px-4 sm:px-6 max-w-3xl">
          <nav aria-label="Trilha de navegação" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground mb-6">
            <Link to="/" className="hover:text-foreground">Início</Link>
            {crumbs.map((c, i) => (
              <span key={c.path} className="flex items-center gap-1">
                <ChevronRight className="h-3 w-3" aria-hidden />
                {i === crumbs.length - 1
                  ? <span className="text-foreground" aria-current="page">{c.name}</span>
                  : <Link to={c.path} className="hover:text-foreground">{c.name}</Link>}
              </span>
            ))}
          </nav>

          <header>
            <div className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4 uppercase tracking-wider">
              {isGuide ? "Guia" : "SlideAI"}
            </div>
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-balance">{page.h1}</h1>
            <div className="mt-5 space-y-3 text-base sm:text-lg text-muted-foreground leading-relaxed">
              {page.lead.map((p) => <p key={p}><RichText text={p} /></p>)}
            </div>
            {isGuide && (
              <p className="mt-4 text-xs text-muted-foreground">
                Atualizado em <time dateTime={CONTENT_PAGES_UPDATED}>{new Date(`${CONTENT_PAGES_UPDATED}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</time> · Equipe SlideAI
              </p>
            )}
          </header>

          {page.sections.length > 3 && (
            <nav aria-label="Nesta página" className="mt-8 rounded-2xl border border-border bg-card p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">Nesta página</p>
              <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
                {page.sections.map((s) => (
                  <li key={s.id}><a href={`#${s.id}`} className="text-muted-foreground hover:text-foreground [@media(pointer:coarse)]:inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center">{s.title}</a></li>
                ))}
              </ol>
            </nav>
          )}

          <div className="mt-10 space-y-12 text-muted-foreground">
            {page.sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-titulo`} className="scroll-mt-24 space-y-4">
                <h2 id={`${s.id}-titulo`} className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-foreground">{s.title}</h2>
                {s.blocks.map((b, i) => <Block key={i} block={b} />)}
              </section>
            ))}
          </div>

          {page.faq.length > 0 && (
            <section className="mt-14" aria-labelledby="perguntas">
              <h2 id="perguntas" className="font-display text-2xl sm:text-3xl font-bold tracking-tight">Perguntas frequentes</h2>
              <div className="mt-5 space-y-4">
                {page.faq.map((f) => (
                  <div key={f.q} className="rounded-2xl border border-border bg-card p-5">
                    <h3 className="font-display font-semibold text-base">{f.q}</h3>
                    <p className="mt-2 text-muted-foreground leading-relaxed"><RichText text={f.a} /></p>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="mt-14" aria-labelledby="veja-tambem">
            <h2 id="veja-tambem" className="font-display text-2xl font-bold tracking-tight">Veja também</h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {page.related.map((r) => (
                <li key={r.to}>
                  <Link to={r.to} className="flex h-full items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 font-medium hover:border-primary/40 hover:text-primary transition-colors">
                    {r.label}
                    <ChevronRight className="h-4 w-4 shrink-0" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Mesmo campo do tema da home (estilos da landing, sob .landing-page). */}
        <div className="landing-page mt-16">
          {/* Sem a classe container: sob .landing-page ela vira 80rem e o bloco ficaria mais largo que o texto. */}
          <section className="mx-auto w-full max-w-3xl px-4 sm:px-6">
            <div className="rounded-[2rem] bg-primary px-5 py-8 text-primary-foreground sm:px-10 sm:py-10">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold">Crie a sua apresentação com IA</h2>
              <p className="mt-2 text-white/90">Escreva o tema e veja o custo antes de gerar. A partir de <span className="whitespace-nowrap">{PLAN_PRICES.single}</span>, sem assinatura.</p>
              <div className="mt-5">
                <ThemeForm location={`conteudo${page.path.replace(/\//g, "-")}`} label="Sobre o que é a sua apresentação?" />
              </div>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ContentPage;
