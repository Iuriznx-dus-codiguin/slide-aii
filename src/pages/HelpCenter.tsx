import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Search, ArrowLeft, BookOpen, LifeBuoy, ChevronRight, HelpCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BrandLogo } from "@/components/BrandLogo";
import { Seo } from "@/components/Seo";
import { FEATURED_HELP_SLUGS, HELP_CATEGORY_META, HELP_CATEGORY_ORDER, helpCategoryLabel } from "@/lib/helpCategories";
import { FileText, ShieldCheck, Scale } from "lucide-react";
import { usePrerenderData } from "@/lib/prerender";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { HELP_INDEX } from "@/lib/helpIndex.generated";

/**
 * Lista inicial sem o texto dos artigos (índice gerado dos .md): a página já
 * mostra os títulos e os links, e o banco completa os resumos em seguida. O
 * renderizador da Lovable para robôs copia a página cedo, e sem isto a cópia
 * saía sem nenhum link para os artigos.
 */
const INDEX_ARTICLES = HELP_INDEX.map((a) => ({
  id: a.slug, slug: a.slug, title: a.title, category: a.category, content_md: "", keywords: a.keywords, updated_at: null,
}));

interface Article {
  id: string;
  slug: string;
  title: string;
  category: string | null;
  content_md: string;
  keywords: string[] | null;
  updated_at?: string | null;
}

/**
 * Dados embutidos no HTML pré-renderizado da Central (scripts/prerender.ts):
 * a lista de artigos com o começo do texto (para os resumos dos cards).
 */
export interface HelpCenterSeed {
  articles: Article[];
}

const HelpCenter = () => {
  const { pathname } = useLocation();
  // Primeira visita vinda do HTML pré-renderizado: a lista já aparece pronta e
  // a versão publicada (com o texto completo, para a busca) chega em seguida.
  const seed = usePrerenderData<HelpCenterSeed>("helpCenter", pathname);
  const [articles, setArticles] = useState<Article[]>(seed?.articles ?? INDEX_ARTICLES);
  // Com o índice a lista já aparece; o esqueleto só aparece numa nova tentativa.
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [isTouch] = useState(() => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches);
  const [category, setCategory] = useState<string>("all");


  // Falha de conexão (banco fora do ar, rede) sem lista pré-renderizada.
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoadError(false);
    (async () => {
      const { data, error } = await supabase
        .from("help_articles")
        .select("id, slug, title, category, content_md, keywords, updated_at")
        .eq("is_published", true)
        .order("category", { ascending: true })
        .order("title", { ascending: true });
      if (cancelled) return;
      // Falha de rede: mantém a lista pré-renderizada, se houver.
      setArticles((prev) => (data as Article[] | null) ?? prev);
      setLoadError(!!error && !data);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [reloadKey]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    articles.forEach((a) => a.category && set.add(a.category));
    const rank = (c: string) => { const i = HELP_CATEGORY_ORDER.indexOf(c); return i < 0 ? 99 : i; };
    return Array.from(set).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }, [articles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (category !== "all" && a.category !== category) return false;
      if (!q) return true;
      const hay = `${a.title} ${a.content_md} ${(a.keywords ?? []).join(" ")}`.toLowerCase();
      return hay.includes(q);
    });
  }, [articles, search, category]);

  const grouped = useMemo(() => {
    const map = new Map<string, Article[]>();
    filtered.forEach((a) => {
      const key = a.category ?? "Outros";
      map.set(key, [...(map.get(key) ?? []), a]);
    });
    const rank = (c: string) => { const i = HELP_CATEGORY_ORDER.indexOf(c); return i < 0 ? 99 : i; };
    return Array.from(map.entries()).sort(([a], [b]) => rank(a) - rank(b));
  }, [filtered]);

  // Destaques escolhidos; se algum não estiver publicado, completa com os primeiros.
  const featured = useMemo(() => {
    const picked = FEATURED_HELP_SLUGS.map((s) => articles.find((a) => a.slug === s)).filter(Boolean) as Article[];
    const rest = articles.filter((a) => !picked.includes(a));
    return [...picked, ...rest].slice(0, 6);
  }, [articles]);

  return (
    <div className="min-h-screen bg-background">
      <Seo
        title="Central de Ajuda do SlideAI: Tutoriais e Guias"
        description="Tutoriais, guias e respostas sobre como criar slides com IA no SlideAI: geração, edição, exportação em PowerPoint e PDF, créditos, planos e conta."
        path="/ajuda"
        jsonLd={[
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Central de Ajuda do SlideAI",
            url: absoluteUrl("/ajuda"),
            inLanguage: "pt-BR",
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: articles.length,
              itemListElement: articles.map((a, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: a.title,
                url: absoluteUrl(`/ajuda/${a.slug}`),
              })),
            },
          },
          { "@context": "https://schema.org", ...breadcrumbJsonLd([{ name: "Central de Ajuda", path: "/ajuda" }]) },
        ]}
      />
      <header className="border-b border-border sticky top-0 bg-background/80 backdrop-blur z-30">
        <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <BrandLogo size={34} />
          </Link>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to="/dashboard"><ArrowLeft className="h-4 w-4" /> Dashboard</Link>
            </Button>
          </div>
        </div>
      </header>

      {/* Hero de busca */}
      <section className="border-b border-border bg-gradient-to-b from-primary/5 to-transparent">
        <div className="container mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary mb-4">
            <BookOpen className="h-3.5 w-3.5" /> Central de Ajuda
          </div>
          <h1 className="font-display text-4xl md:text-5xl font-bold tracking-tight mb-4">
            Como podemos ajudar?
          </h1>
          <p className="text-muted-foreground mb-8">
            Guias, tutoriais e respostas para você aproveitar o SlideAI ao máximo.
          </p>
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" aria-hidden />
            <Input
              // No toque, o foco automático abria o teclado e cobria metade da página.
              autoFocus={!isTouch}
              type="search"
              enterKeyHint="search"
              aria-label="Buscar na Central de Ajuda"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Busque por 'como gerar', 'pagamento', 'exportar PDF'…"
              className="pl-12 h-14 text-base rounded-xl shadow-sm"
            />
          </div>
        </div>
      </section>

      <main className="container mx-auto px-4 sm:px-6 py-8 sm:py-10 max-w-6xl">
        {/* Filtros por categoria */}
        {!loading && categories.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-8">
            <button
              type="button"
              onClick={() => setCategory("all")}
              aria-pressed={category === "all"}
              className={`px-3 py-1.5 [@media(pointer:coarse)]:min-h-11 rounded-full text-sm border transition-colors ${
                category === "all" ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-primary/50"
              }`}
            >Todos ({articles.length})</button>
            {categories.map((c) => {
              const count = articles.filter((a) => a.category === c).length;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  aria-pressed={category === c}
                  className={`px-3 py-1.5 [@media(pointer:coarse)]:min-h-11 rounded-full text-sm border transition-colors ${
                    category === c ? "bg-primary text-primary-foreground border-primary" : "bg-card border-border hover:border-primary/50"
                  }`}
                >{helpCategoryLabel(c)} ({count})</button>
              );
            })}
          </div>
        )}

        {/* Destaques quando sem busca/filtro */}
        {!loading && !search && category === "all" && featured.length > 0 && (
          <section className="mb-12">
            <h2 className="font-display text-xl font-bold mb-4">Populares</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {featured.map((a) => (
                <Link key={a.id} to={`/ajuda/${a.slug}`}>
                  <Card className="h-full hover:border-primary/50 hover:shadow-md transition-all group">
                    <CardContent className="p-5">
                      <div className="flex items-start justify-between mb-2">
                        <HelpCircle className="h-5 w-5 text-primary" />
                        {a.category && <Badge variant="secondary" className="text-[10px]">{helpCategoryLabel(a.category)}</Badge>}
                      </div>
                      <h3 className="font-semibold group-hover:text-primary transition-colors">{a.title}</h3>
                      <p className="text-xs text-muted-foreground mt-2 line-clamp-2 min-h-8">
                        {stripMd(a.content_md).slice(0, 140)}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Loader */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
          </div>
        )}

        {/* Lista agrupada */}
        {!loading && loadError && articles.length === 0 && (
          <div className="text-center py-16" role="alert">
            <LifeBuoy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Não foi possível carregar os artigos agora. Verifique a sua conexão.</p>
            <Button variant="outline" onClick={() => { setLoading(true); setReloadKey((k) => k + 1); }}>Tentar novamente</Button>
          </div>
        )}

        {!loading && !(loadError && articles.length === 0) && filtered.length === 0 && (
          <div className="text-center py-16">
            <LifeBuoy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-2">Nenhum artigo encontrado para "{search}".</p>
            <p className="text-sm text-muted-foreground">
              Tente outros termos ou <Link to="/suporte/nova" className="text-primary underline">fale com o suporte</Link>.
            </p>
          </div>
        )}

        {!loading && grouped.map(([cat, items]) => (
          <section key={cat} className="mb-10">
            <h2 className="font-display font-bold mb-3 text-muted-foreground uppercase tracking-wider text-xs">
              {helpCategoryLabel(cat)}
            </h2>
            {HELP_CATEGORY_META[cat] && <p className="-mt-2 mb-3 text-xs text-muted-foreground">{HELP_CATEGORY_META[cat].description}</p>}
            <div className="border border-border rounded-xl overflow-hidden bg-card divide-y divide-border">
              {items.map((a) => (
                <Link key={a.id} to={`/ajuda/${a.slug}`} className="flex items-center gap-3 px-5 py-4 hover:bg-muted/50 transition-colors group">
                  <BookOpen className="h-4 w-4 text-primary flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium group-hover:text-primary transition-colors">{a.title}</div>
                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5 min-h-4">
                      {stripMd(a.content_md).slice(0, 160)}
                    </p>
                  </div>
                  <ChevronRight className="h-4 w-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                </Link>
              ))}
            </div>
          </section>
        ))}

        {/* Documentos legais */}
        <section className="mt-12">
          <h2 className="font-display text-xl font-bold mb-4">Documentos e políticas</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { to: "/termos", icon: Scale, title: "Termos de Uso", desc: "Créditos, planos, cancelamento, uso justo e responsabilidades." },
              { to: "/privacidade", icon: ShieldCheck, title: "Política de Privacidade", desc: "Dados tratados, bases legais, retenção e seus direitos (LGPD)." },
              { to: "/termos#arrependimento", icon: FileText, title: "Reembolso e arrependimento", desc: "7 dias para desistir, com reembolso integral." },
            ].map((d) => (
              <Link key={d.to} to={d.to}>
                <Card className="h-full hover:border-primary/50 hover:shadow-md transition-all group">
                  <CardContent className="p-5">
                    <d.icon className="h-5 w-5 text-primary mb-2" />
                    <h3 className="font-semibold group-hover:text-primary transition-colors">{d.title}</h3>
                    <p className="text-xs text-muted-foreground mt-2">{d.desc}</p>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        </section>

        {/* CTA de suporte */}
        <section className="mt-12 rounded-2xl border border-border bg-gradient-to-br from-primary/5 to-transparent p-6 sm:p-8 text-center">
          <LifeBuoy className="h-8 w-8 text-primary mx-auto mb-3" />
          <h3 className="font-display text-xl font-bold mb-2">Não encontrou o que procurava?</h3>
          <p className="text-sm text-muted-foreground mb-4">Nosso assistente inteligente pode diagnosticar seu problema em segundos.</p>
          <Button asChild variant="hero"><Link to="/suporte/nova">Falar com o suporte</Link></Button>
        </section>
      </main>
    </div>
  );
};

function stripMd(md: string): string {
  return md.replace(/[#*_`>-]/g, "").replace(/\s+/g, " ").trim();
}

export default HelpCenter;
