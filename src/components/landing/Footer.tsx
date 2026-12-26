import { Link } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { ENTERPRISE_CONTACT_PATH } from "@/lib/cakto";
import { LEGAL, supplierLines } from "@/lib/legal";

// Links para os guias de modelo mais buscados: ajudam visitantes e buscadores
// a chegar às páginas de cada template a partir de qualquer página.
const POPULAR_TEMPLATES = [
  { to: "/templates/tcc-defesa", label: "Apresentação de TCC" },
  { to: "/templates/pitch-startup", label: "Pitch deck" },
  { to: "/templates/aula-historia", label: "Slides para aula" },
  { to: "/templates/negocios-plano", label: "Plano de negócios" },
  { to: "/templates/vendas-saas", label: "Apresentação comercial" },
];

export const Footer = () => {
  const supplier = supplierLines();
  return (
    <footer className="border-t border-border bg-card/50">
      <div className="container mx-auto px-5 sm:px-6 py-10 sm:py-12">
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-8">
          <div className="col-span-2 sm:col-span-4 lg:col-span-2">
            <div className="mb-4">
              <BrandLogo size={36} />
            </div>
            <p className="text-muted-foreground max-w-sm leading-relaxed">
              Apresentações criadas com inteligência artificial, prontas para editar, apresentar e baixar.
            </p>
            <a
              href={`mailto:${LEGAL.supportEmail}`}
              className="mt-4 inline-block text-sm text-muted-foreground hover:text-foreground transition-colors [@media(pointer:coarse)]:mt-1 [@media(pointer:coarse)]:inline-flex [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:items-center"
            >
              {LEGAL.supportEmail}
            </a>
          </div>

          <div>
            <h2 className="font-display font-bold mb-4 text-base">Produto</h2>
            <ul className="space-y-2.5 text-sm text-muted-foreground [@media(pointer:coarse)]:space-y-0 [@media(pointer:coarse)]:[&_a]:inline-flex [@media(pointer:coarse)]:[&_a]:min-h-11 [@media(pointer:coarse)]:[&_a]:items-center">
              <li><a href="/#features" className="hover:text-foreground transition-colors">Recursos</a></li>
              <li><a href="/#pricing" className="hover:text-foreground transition-colors">Preços</a></li>
              <li><Link to="/gerar" className="hover:text-foreground transition-colors">Criar apresentação</Link></li>
              <li><Link to="/templates" className="hover:text-foreground transition-colors">Templates</Link></li>
              <li><Link to="/slides-com-ia" className="hover:text-foreground transition-colors">Slides com IA</Link></li>
              <li><Link to="/powerpoint-com-ia" className="hover:text-foreground transition-colors">PowerPoint com IA</Link></li>
              <li><Link to={ENTERPRISE_CONTACT_PATH} className="hover:text-foreground transition-colors">Escolas e empresas</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-display font-bold mb-4 text-base">Modelos</h2>
            <ul className="space-y-2.5 text-sm text-muted-foreground [@media(pointer:coarse)]:space-y-0 [@media(pointer:coarse)]:[&_a]:inline-flex [@media(pointer:coarse)]:[&_a]:min-h-11 [@media(pointer:coarse)]:[&_a]:items-center">
              {POPULAR_TEMPLATES.map((t) => (
                <li key={t.to}><Link to={t.to} className="hover:text-foreground transition-colors">{t.label}</Link></li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="font-display font-bold mb-4 text-base">Empresa</h2>
            <ul className="space-y-2.5 text-sm text-muted-foreground [@media(pointer:coarse)]:space-y-0 [@media(pointer:coarse)]:[&_a]:inline-flex [@media(pointer:coarse)]:[&_a]:min-h-11 [@media(pointer:coarse)]:[&_a]:items-center">
              <li><Link to="/sobre" className="hover:text-foreground transition-colors">Sobre</Link></li>
              <li><Link to="/ajuda" className="hover:text-foreground transition-colors">Central de Ajuda</Link></li>
              <li><Link to="/guias" className="hover:text-foreground transition-colors">Guias</Link></li>
              <li><Link to="/contato" className="hover:text-foreground transition-colors">Contato</Link></li>
            </ul>
          </div>

          <div>
            <h2 className="font-display font-bold mb-4 text-base">Legal</h2>
            <ul className="space-y-2.5 text-sm text-muted-foreground [@media(pointer:coarse)]:space-y-0 [@media(pointer:coarse)]:[&_a]:inline-flex [@media(pointer:coarse)]:[&_a]:min-h-11 [@media(pointer:coarse)]:[&_a]:items-center">
              <li><Link to="/termos" className="hover:text-foreground transition-colors">Termos de Uso</Link></li>
              <li><Link to="/privacidade" className="hover:text-foreground transition-colors">Política de Privacidade</Link></li>
              <li><Link to="/privacidade#cookies" className="hover:text-foreground transition-colors">Cookies</Link></li>
              <li><Link to="/termos#arrependimento" className="hover:text-foreground transition-colors">Reembolso e arrependimento</Link></li>
              <li><Link to="/privacidade#direitos" className="hover:text-foreground transition-colors">Seus direitos (LGPD)</Link></li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground text-center md:text-left">
            © {new Date().getFullYear()} {LEGAL.brand}. Todos os direitos reservados.
            {supplier.length > 0 && <span className="block text-xs mt-1">{supplier.join(" · ")}</span>}
          </p>
          <p className="text-sm text-muted-foreground">
            Feito com 💜 no Brasil
          </p>
        </div>
      </div>
    </footer>
  );
};
