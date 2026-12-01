import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Plus, Sparkles, Eye, Trash2, ExternalLink, Search, LogOut, Loader2, FileText, Pencil, Globe, Lock, HelpCircle, UserRound, SearchX, CloudOff, Zap, Clock } from "lucide-react";
import { ExportMenu } from "@/components/ExportMenu";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { SlideRenderer } from "@/components/SlideRenderer";
import { AccountPanel } from "@/components/AccountPanel";
import { BrandLogo } from "@/components/BrandLogo";
import { useHostingStatus } from "@/hooks/useHostingStatus";
import { deckHosting, fmtDay, HOSTING_GRACE_DAYS, offlineReasonText, RESTORE_URL } from "@/lib/hosting";

interface Pres {
  id: string; title: string; slug: string; slides_count: number; view_count: number;
  created_at: string; theme: string; font_style: string;
  is_published: boolean;
  dynamic_theme?: any;
  include_speeches?: boolean | null;
  presenters_names?: unknown;
  hosting_expires_at?: string | null;
  offline_since?: string | null;
  cover?: { slide_type: string; layout_template: string; content: any } | null;
}

/**
 * Capa do card: o slide de 1920×1080 reduzido para a largura REAL do card.
 * A escala fixa (0,21) cortava a capa no celular e deixava uma faixa preta em
 * telas largas.
 */
const CoverThumb = ({ children }: { children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.21);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / 1920);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className="absolute inset-0 pointer-events-none">
      <div className="origin-top-left" style={{ width: 1920, height: 1080, transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const [list, setList] = useState<Pres[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [stats, setStats] = useState({ total: 0, views: 0 });
  const { status: hostingStatus, loading: hostingLoading } = useHostingStatus();
  // Enquanto a situação carrega, nada aparece como bloqueado.
  const ownerActive = hostingLoading || !hostingStatus || hostingStatus.active;

  useEffect(() => { document.title = "Dashboard — SlideAI"; }, []);

  const load = async () => {
    if (!user) return;
    const { data } = await supabase.from("presentations")
      .select("id,title,slug,slides_count,view_count,created_at,theme,font_style,is_published,dynamic_theme,include_speeches,presenters_names,hosting_expires_at,offline_since")
      .eq("user_id", user.id).is("deleted_at", null).order("created_at", { ascending: false });
    const items = (data as any[]) ?? [];

    // Capas (slide da posição 0) de todas as apresentações numa consulta só —
    // antes era uma consulta por apresentação (N+1).
    const covers = new Map<string, Pres["cover"]>();
    if (items.length) {
      const { data: rows } = await supabase.from("slides")
        .select("presentation_id,slide_type,layout_template,content")
        .in("presentation_id", items.map((p) => p.id))
        .eq("position", 0);
      for (const r of (rows as any[]) ?? []) {
        covers.set(r.presentation_id, { slide_type: r.slide_type, layout_template: r.layout_template, content: r.content });
      }
    }
    const withCovers = items.map((p) => ({ ...p, cover: covers.get(p.id) ?? null }));

    setList(withCovers as Pres[]);
    setStats({ total: withCovers.length, views: withCovers.reduce((s, p) => s + (p.view_count || 0), 0) });
    setLoading(false);
  };

  useEffect(() => { load(); }, [user]);

  // Confirmação no estilo do app (AlertDialog), no lugar do confirm() nativo.
  const [toDelete, setToDelete] = useState<Pres | null>(null);
  const handleDelete = (id: string) => setToDelete(list.find((p) => p.id === id) ?? null);

  const confirmDelete = async () => {
    if (!toDelete) return;
    const id = toDelete.id;
    setToDelete(null);
    const { error } = await supabase.from("presentations").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    if (error) { toast.error("Não foi possível mover para a lixeira. Tente de novo."); return; }
    toast.success("Movido para a lixeira");
    load();
  };

  const togglePublished = async (presentation: Pres) => {
    const { error } = await supabase.from("presentations").update({ is_published: !presentation.is_published }).eq("id", presentation.id);
    if (error) return toast.error("Não foi possível alterar a publicação.");
    setList((current) => current.map((item) => item.id === presentation.id ? { ...item, is_published: !item.is_published } : item));
    toast.success(presentation.is_published ? "Apresentação removida das áreas públicas" : "Apresentação publicada");
  };

  const filtered = list.filter((p) => p.title.toLowerCase().includes(search.toLowerCase()));
  const hostingOf = (p: Pres) => deckHosting(p, ownerActive);
  const offlineDecks = list.filter((p) => !hostingOf(p).online);
  const nextPurge = offlineDecks
    .map((p) => hostingOf(p).purgeAt)
    .filter((d): d is Date => !!d)
    .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border sticky top-0 bg-background/80 backdrop-blur z-30">
        <div className="container mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-2">
          <Link to="/" className="shrink-0" aria-label="SlideAI, página inicial">
            <BrandLogo size={32} wordmarkClassName="hidden min-[360px]:inline" />
          </Link>
          {/* No celular, só os ícones (com nome acessível): os textos não cabiam e cobriam o logo.
              Configurações agora fica dentro do Perfil (/settings redireciona). */}
          <nav aria-label="Conta" className="flex items-center gap-1 sm:gap-2">
            <Button asChild variant="ghost" size="sm" className="px-3 sm:px-3.5">
              <Link to="/ajuda" aria-label="Ajuda"><HelpCircle className="h-4 w-4 sm:hidden" /><span className="hidden sm:inline">Ajuda</span></Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="px-3 sm:px-3.5">
              <Link to="/perfil" aria-label="Perfil"><UserRound className="h-4 w-4 sm:hidden" /><span className="hidden sm:inline">Perfil</span></Link>
            </Button>
            <Button variant="ghost" size="sm" className="px-3 sm:px-3.5" aria-label="Sair" onClick={async () => { await signOut(); navigate("/"); }}>
              <LogOut className="h-4 w-4" /><span className="hidden sm:inline">Sair</span>
            </Button>
          </nav>
        </div>
      </header>

      <main className="container mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="mb-8"><AccountPanel /></div>

        {offlineDecks.length > 0 && (
          <div role="alert" className="mb-8 rounded-2xl border border-destructive/30 bg-destructive/5 p-5 flex flex-col md:flex-row md:items-center gap-4">
            <CloudOff className="h-6 w-6 text-destructive shrink-0" />
            <div className="flex-1">
              <p className="font-semibold">
                {offlineDecks.length === 1 ? "1 apresentação está fora do ar" : `${offlineDecks.length} apresentações estão fora do ar`}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                Isso aconteceu porque {offlineReasonText(hostingStatus?.reason)}. Os links públicos não abrem e você não consegue editar nem exportar.
                {nextPurge
                  ? <> Reative um plano ou compre créditos até <strong className="text-foreground">{fmtDay(nextPurge)}</strong> para restaurar tudo; depois disso, elas são excluídas de vez.</>
                  : <> Reative um plano ou compre créditos em até {HOSTING_GRACE_DAYS} dias para restaurar tudo.</>}
              </p>
            </div>
            <Button asChild variant="hero"><a href={RESTORE_URL}><Zap className="h-4 w-4" /> Restaurar</a></Button>
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl md:text-4xl font-bold">Minhas apresentações</h1>
            <p className="text-muted-foreground mt-1">{stats.total} apresentações · {stats.views} visualizações totais</p>
          </div>
          {/* Empilha no celular: o campo de 256px + o botão passavam da largura da tela. */}
          <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
            <div className="relative sm:flex-1 md:flex-none">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden />
              <Input type="search" enterKeyHint="search" aria-label="Buscar apresentações" placeholder="Buscar..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 w-full md:w-64" />
            </div>
            <Button variant="hero" onClick={() => navigate("/gerar")}>
              <Plus className="h-4 w-4" /> Nova apresentação
            </Button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-primary" aria-label="Carregando apresentações" /></div>
        ) : filtered.length === 0 && list.length > 0 ? (
          // Busca sem resultado é diferente de conta vazia (antes dizia "Nenhuma apresentação ainda").
          <div className="text-center py-16 border-2 border-dashed border-border rounded-3xl px-4">
            <div className="inline-flex h-14 w-14 rounded-2xl bg-muted items-center justify-center mb-4">
              <SearchX className="h-7 w-7 text-muted-foreground" />
            </div>
            <h2 className="font-display text-xl font-bold mb-2">Nada encontrado</h2>
            <p className="text-muted-foreground mb-6 break-words">Nenhuma apresentação corresponde a “{search}”.</p>
            <Button variant="outline" onClick={() => setSearch("")}>Limpar busca</Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20 border-2 border-dashed border-border rounded-3xl">
            <div className="inline-flex h-16 w-16 rounded-2xl bg-primary/10 items-center justify-center mb-4">
              <FileText className="h-8 w-8 text-primary" />
            </div>
            <h2 className="font-display text-xl font-bold mb-2">Nenhuma apresentação ainda</h2>
            <p className="text-muted-foreground mb-6">Crie sua primeira apresentação com IA em cerca de um minuto.</p>
            <Button variant="hero" onClick={() => navigate("/gerar")}>
              <Sparkles className="h-4 w-4" /> Criar primeira apresentação
            </Button>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((p, i) => {
              // Tema dinâmico vive em presentations.dynamic_theme; o do slide é
              // só fallback de decks antigos (antes as capas saíam com o tema padrão).
              const dyn = p.dynamic_theme ?? p.cover?.content?.dynamic_theme ?? null;
              const hosting = hostingOf(p);
              if (!hosting.online) {
                return (
                  <motion.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                    className="bg-card border border-dashed border-border rounded-2xl overflow-hidden">
                    <div className="aspect-video relative bg-muted flex flex-col items-center justify-center gap-2 text-muted-foreground">
                      <CloudOff className="h-10 w-10" />
                      <span className="text-sm font-medium">Fora do ar</span>
                    </div>
                    <div className="p-4">
                      <h2 className="font-semibold truncate text-base text-muted-foreground">{p.title}</h2>
                      <p className="mt-2 text-xs text-red-700">
                        {hosting.purgeAt ? `Excluída em ${fmtDay(hosting.purgeAt)} se não for restaurada` : "Restaure para não perder"}
                      </p>
                      <div className="flex gap-1.5 mt-3">
                        <Button asChild variant="outline" size="sm" className="flex-1">
                          <a href={RESTORE_URL}><Zap className="h-3 w-3" /> Restaurar</a>
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => handleDelete(p.id)} className="text-destructive hover:text-destructive" aria-label={`Excluir ${p.title}`}>
                          <Trash2 className="h-4 w-4" />
                          <span className="sr-only">Excluir apresentação</span>
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                );
              }
              return (
                <motion.div key={p.id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}
                  className="group bg-card border border-border rounded-2xl overflow-hidden hover:border-primary/30 hover:shadow-elegant transition-all">
                  <Link to={`/slides/${p.slug}`} aria-label={`Abrir ${p.title}`} className="block aspect-video relative overflow-hidden bg-black">
                    {p.cover ? (
                      <CoverThumb>
                        <SlideRenderer
                          slide={p.cover as any}
                          themeId={p.theme}
                          fontId={p.font_style || "modern-sans"}
                          dynamicTheme={dyn}
                          noAnimate
                        />
                      </CoverThumb>
                    ) : (
                      <div className="absolute inset-0 bg-gradient-card">
                        <div className="absolute inset-0 bg-gradient-primary opacity-20" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Sparkles className="h-12 w-12 text-primary opacity-40" />
                        </div>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  </Link>
                  <div className="p-4">
                    <h2 className="font-semibold truncate text-base">{p.title}</h2>
                    {hosting.expiresAt && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground" title="Créditos avulsos mantêm a apresentação no ar por 3 meses; um plano ativo mantém tudo no ar.">
                        <Clock className="h-3 w-3" /> No ar até {fmtDay(hosting.expiresAt)}
                      </p>
                    )}
                    <div className="flex items-center justify-between mt-2 text-xs text-muted-foreground">
                      <span>{p.slides_count} slides</span>
                      <div className="flex items-center gap-3"><span className="flex items-center gap-1">{p.is_published ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}{p.is_published ? "Pública" : "Privada"}</span><span className="flex items-center gap-1"><Eye className="h-3 w-3" /> {p.view_count}</span></div>
                    </div>
                    <div className="flex gap-1.5 mt-3">
                      <Button asChild variant="outline" size="sm" className="flex-1">
                        <Link to={`/slides/${p.slug}`} aria-label={`Ver ${p.title}`}><ExternalLink className="h-3 w-3" /> Ver</Link>
                      </Button>
                      <Button asChild variant="ghost" size="sm" title="Editar">
                        <Link to={`/editor/${p.slug}`} aria-label={`Editar ${p.title}`}>
                          <Pencil className="h-4 w-4" />
                        </Link>
                      </Button>
                      <ExportMenu
                        presentationId={p.id} title={p.title} themeId={p.theme} fontId={p.font_style} slug={p.slug}
                        includeSpeeches={!!p.include_speeches} presentersNames={Array.isArray(p.presenters_names) ? (p.presenters_names as string[]) : []}
                        variant="ghost" size="icon" label={`Exportar ${p.title}`}
                      />
                      <Button variant="ghost" size="sm" onClick={() => togglePublished(p)} title={p.is_published ? "Tornar privada" : "Publicar"} aria-label={p.is_published ? `Tornar ${p.title} privada` : `Publicar ${p.title}`}>
                        {p.is_published ? <Lock className="h-4 w-4" /> : <Globe className="h-4 w-4" />}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(p.id)}
                        className="text-destructive hover:text-destructive"
                        aria-label={`Excluir ${p.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                        <span className="sr-only">Excluir apresentação</span>
                      </Button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </main>

      <AlertDialog open={!!toDelete} onOpenChange={(open) => { if (!open) setToDelete(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Mover para a lixeira?</AlertDialogTitle>
            <AlertDialogDescription>
              {toDelete ? <><strong className="font-semibold text-foreground">“{toDelete.title}”</strong> sai do seu painel, e o link compartilhado deixa de funcionar.</> : null}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className={`${buttonVariants({ variant: "destructive" })} bg-red-600 text-white hover:bg-red-700`} onClick={() => void confirmDelete()}>
              Mover para a lixeira
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default Dashboard;
