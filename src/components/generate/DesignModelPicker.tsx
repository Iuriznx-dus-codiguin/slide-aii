// Escolha do modelo de design na geração: o visual atual do SlideAI (Original)
// ou um visual próprio para cada tipo de apresentação (Estúdio). Os dois têm o
// mesmo conteúdo e o mesmo custo; a escolha vai no pedido como `designModel`.
import { lazy, Suspense, useDeferredValue } from "react";
import { Check } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { identityForType, type DesignModel, type IdentityId } from "../../../supabase/functions/_shared/designModel.ts";

// A prévia é só ilustração: se não carregar, a escolha continua funcionando.
const DesignPreview = lazy(() => import("./DesignPreview").catch(() => ({ default: () => null }) as unknown as typeof import("./DesignPreview")));

const STUDIO_LOOK: Record<IdentityId, string> = {
  academico: "Página de livro: letra serifada, margem numerada e fios finos.",
  escolar: "Sol, colinas e cartões coloridos, com letra arredondada.",
  corporativo: "Blocos sólidos, números grandes e páginas numeradas.",
  marketing: "Cartaz: blocos de cor e palavras gigantes.",
  criativo: "Ateliê: título em itálico, desenho de um traço só e fotos coladas.",
  cientifico: "Papel quadriculado, réguas e medidas em destaque.",
  pitch: "Letra larga e uma rota luminosa que avança a cada slide.",
};

const MODELS: { id: DesignModel; name: string; tag: string; about: (identity: IdentityId) => string }[] = [
  { id: "original", name: "Original", tag: "Padrão", about: () => "O visual do SlideAI: brilho suave no fundo e cartões translúcidos." },
  { id: "studio", name: "Estúdio", tag: "Novo", about: (identity) => STUDIO_LOOK[identity] },
];

interface Props {
  value: DesignModel;
  onChange: (model: DesignModel) => void;
  type: string;
  title: string;
  themeId: string;
}

export function DesignModelPicker({ value, onChange, type, title, themeId }: Props) {
  // A digitação do título não espera pelas prévias.
  const shownTitle = useDeferredValue(title);
  const identity = identityForType(type);
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-medium leading-none">Modelo de design</legend>
      <div className="grid grid-cols-2 gap-3">
        {MODELS.map(({ id, name, tag, about }) => (
          <label
            key={id}
            className={`relative flex min-w-0 cursor-pointer flex-col gap-2.5 rounded-xl border-2 p-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background sm:p-2.5 ${
              value === id ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/40"
            }`}
          >
            <input
              type="radio" name="design-model" value={id} checked={value === id} onChange={() => onChange(id)}
              className="sr-only" aria-labelledby={`design-${id}-name`} aria-describedby={`design-${id}-about`}
            />
            <div aria-hidden className="pointer-events-none select-none">
              <Suspense fallback={<Skeleton className="aspect-video w-full rounded-md" />}>
                <DesignPreview model={id} type={type} title={shownTitle} themeId={themeId} />
              </Suspense>
            </div>
            <div className="px-0.5 pb-0.5">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span id={`design-${id}-name`} className="text-sm font-semibold">{name}</span>
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${id === "studio" ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}>{tag}</span>
                {value === id && <Check aria-hidden className="ml-auto h-4 w-4 text-primary" />}
              </div>
              <p id={`design-${id}-about`} className="mt-1 text-xs text-muted-foreground">{about(identity)}</p>
            </div>
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Muda a aparência da apresentação inteira, sem mudar o custo em créditos. As prévias são exemplos.</p>
    </fieldset>
  );
}
