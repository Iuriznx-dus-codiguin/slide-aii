import { Link } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A partir daqui o cabeçalho fica sólido e mais baixo. */
const SCROLLED_AT = 24;
/** No celular, a chamada para criar entra no cabeçalho quando a do topo já saiu da tela. */
const CTA_AT = 520;

/**
 * Cabeçalho adaptável: transparente e alto no topo, sólido e compacto ao
 * rolar. É compartilhado com /templates, /sobre, /contato e as páginas
 * legais, então os estilos ficam aqui, e não em landing.css.
 */
export const Navbar = () => {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [showCta, setShowCta] = useState(false);

  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > SCROLLED_AT);
      setShowCta(window.scrollY > CTA_AT);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  // Esc fecha o menu do celular.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Âncoras com "/" na frente: a Navbar também aparece em /templates, /sobre e
  // nas páginas legais, onde "#how" sozinho apontava para uma seção inexistente.
  const links = [
    { href: "/#how", label: "Como funciona", to: null },
    { href: "/#features", label: "Recursos", to: null },
    { href: "/templates", label: "Templates", to: "/templates" },
    { href: "/#pricing", label: "Preços", to: null },
    { href: "/ajuda", label: "Ajuda", to: "/ajuda" },
  ];
  const desktopLink = "inline-flex h-11 items-center rounded-lg px-3 text-[15px] font-medium text-foreground/75 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  const mobileLink = "-mx-2 flex min-h-12 items-center rounded-lg px-2 text-base font-medium text-foreground/80 hover:bg-secondary hover:text-foreground";
  // Escondido também para o teclado e leitores de tela (visibility), não só para o olho.
  const swap = (shown: boolean) => cn(
    "col-start-1 row-start-1 transition-[opacity,transform,visibility] duration-200 motion-reduce:transition-none",
    shown ? "visible translate-y-0 opacity-100" : "invisible translate-y-1 opacity-0",
  );

  return (
    <header
      className={cn(
        "fixed left-0 right-0 top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300",
        scrolled || open ? "border-border bg-background/95 shadow-sm backdrop-blur-md" : "border-transparent bg-transparent",
      )}
    >
      <nav className={cn("container mx-auto flex items-center justify-between px-5 transition-[height] duration-300 motion-reduce:transition-none sm:px-6", scrolled ? "h-14 lg:h-16" : "h-16 lg:h-20")}>
        <Link to="/" className="flex min-h-11 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label="SlideAI, página inicial">
          <BrandLogo size={36} />
        </Link>

        <div className="hidden items-center gap-2 lg:flex">
          {links.map((l) => (
            l.to
              ? <Link key={l.href} to={l.to} className={desktopLink}>{l.label}</Link>
              : <a key={l.href} href={l.href} className={desktopLink}>{l.label}</a>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <Button asChild variant="ghost" className="h-11 px-4 text-[15px]"><Link to="/auth">Entrar</Link></Button>
          <Button asChild className="h-11 px-5 text-[15px]"><Link to="/gerar">Criar apresentação</Link></Button>
        </div>

        <div className="flex items-center gap-1 lg:hidden">
          <div className="grid justify-items-end">
            <Button asChild variant="ghost" className={cn("h-11 px-4 text-[15px]", swap(!showCta))}><Link to="/auth">Entrar</Link></Button>
            <Button asChild className={cn("h-11 px-4 text-[15px]", swap(showCta))}><Link to="/gerar">Criar</Link></Button>
          </div>
          <Button variant="ghost" size="icon" className="h-11 w-11" onClick={() => setOpen(!open)} aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} aria-controls="landing-mobile-menu">
            {open ? <X className="!size-6" /> : <Menu className="!size-6" />}
          </Button>
        </div>
      </nav>

      {open && (
        <div id="landing-mobile-menu" className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-border bg-background lg:hidden">
          <div className="container mx-auto flex flex-col gap-1 px-5 py-4 sm:px-6">
            {links.map((l) => (
              l.to
                ? <Link key={l.href} to={l.to} onClick={() => setOpen(false)} className={mobileLink}>{l.label}</Link>
                : <a key={l.href} href={l.href} onClick={() => setOpen(false)} className={mobileLink}>{l.label}</a>
            ))}
            <div className="flex flex-col gap-2 pt-3">
              <Button asChild size="lg" className="w-full"><Link to="/gerar" onClick={() => setOpen(false)}>Criar apresentação</Link></Button>
              <Button asChild variant="outline" size="lg" className="w-full"><Link to="/auth" onClick={() => setOpen(false)}>Entrar</Link></Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};
