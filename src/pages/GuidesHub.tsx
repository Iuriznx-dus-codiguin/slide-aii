// Página de guias (/guias): lista os guias e as páginas das palavras-chave
// principais. Pública e pré-renderizada no build.
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen } from "lucide-react";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { Seo } from "@/components/Seo";
import { GUIDES_HUB, GUIDE_PAGES, LANDING_PAGES } from "@/lib/contentPages";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";

const GuidesHub = () => {
  const all = [...GUIDE_PAGES, ...LANDING_PAGES];
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Seo
        title={GUIDES_HUB.seoTitle}
        description={GUIDES_HUB.metaDescription}
        path={GUIDES_HUB.path}
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: GUIDES_HUB.h1,
            url: absoluteUrl(GUIDES_HUB.path),
            inLanguage: "pt-BR",
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: all.length,
              itemListElement: all.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.name, url: absoluteUrl(p.path) })),
            },
          },
          { "@context": "https://schema.org", ...breadcrumbJsonLd([{ name: "Guias", path: GUIDES_HUB.path }]) },
        ]}
      />
      <Navbar />
      <main className="flex-1 pt-24 pb-20">
        <div className="container mx-auto px-4 sm:px-6 max-w-4xl">
          <div className="inline-block px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-4 uppercase tracking-wider">Guias</div>
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight">{GUIDES_HUB.h1}</h1>
          <p className="mt-4 text-lg text-muted-foreground max-w-2xl">{GUIDES_HUB.lead}</p>

          <section className="mt-10" aria-labelledby="guias">
            <h2 id="guias" className="font-display text-2xl font-bold tracking-tight">Guias de apresentação</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {GUIDE_PAGES.map((g) => (
                <li key={g.path}>
                  <Link to={g.path} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 hover:border-primary/40 hover:shadow-elegant transition-all">
                    <BookOpen className="h-5 w-5 text-primary" aria-hidden />
                    <span className="mt-3 font-display text-lg font-bold group-hover:text-primary transition-colors">{g.h1}</span>
                    <span className="mt-2 text-sm text-muted-foreground leading-relaxed">{g.summary}</span>
                    <span className="mt-auto pt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">Ler o guia <ArrowRight className="h-4 w-4" aria-hidden /></span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-12" aria-labelledby="com-ia">
            <h2 id="com-ia" className="font-display text-2xl font-bold tracking-tight">Apresentações com IA</h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2">
              {LANDING_PAGES.map((p) => (
                <li key={p.path}>
                  <Link to={p.path} className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 hover:border-primary/40 transition-all">
                    <span className="font-display text-lg font-bold group-hover:text-primary transition-colors">{p.name}</span>
                    <span className="mt-2 text-sm text-muted-foreground leading-relaxed">{p.summary}</span>
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/templates" className="group flex h-full flex-col rounded-2xl border border-border bg-card p-5 hover:border-primary/40 transition-all">
                  <span className="font-display text-lg font-bold group-hover:text-primary transition-colors">Modelos de apresentação</span>
                  <span className="mt-2 text-sm text-muted-foreground leading-relaxed">Estruturas slide a slide para TCC, pitch, aula, relatório e mais, prontas para gerar com IA.</span>
                </Link>
              </li>
            </ul>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default GuidesHub;
