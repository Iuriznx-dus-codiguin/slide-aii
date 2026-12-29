import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCreateFlow } from "@/components/landing/createFlow";

interface Props {
  location: string;
  label: string;
  /** Tema mostrado como exemplo no campo vazio; no topo, acompanha a demonstração. */
  example?: string;
  /** Topo da home: campo e botão na mesma linha a partir de telas médias. */
  wide?: boolean;
  /** Avisa o que foi escrito, a cada mudança. */
  onTheme?: (value: string) => void;
}

const DEFAULT_EXAMPLE = "Sistema Solar para o 6º ano";

/**
 * O primeiro passo do produto já na home, e a chamada principal da página: o
 * tema digitado chega preenchido em /gerar?tema=… (passando pelo login, se
 * preciso). Vazio também funciona: o gerador pede o título.
 */
export const ThemeForm = ({ location, label, example = DEFAULT_EXAMPLE, wide, onTheme }: Props) => {
  const id = useId();
  const [theme, setTheme] = useState("");
  const [focused, setFocused] = useState(false);
  const { busy, go } = useCreateFlow(location);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const value = theme.trim();
    void go(value ? `/gerar?tema=${encodeURIComponent(value)}` : "/gerar");
  };

  return (
    <form onSubmit={submit} className={cn("theme-box relative w-full rounded-[1.75rem] border-2 border-primary/40 bg-card p-4 text-left text-card-foreground", wide ? "theme-box-wide sm:flex sm:flex-wrap sm:items-center sm:gap-x-3" : "sm:p-5")}>
      <label htmlFor={id} className={cn("block font-display text-lg font-bold leading-snug sm:text-xl", wide && "max-sm:text-[clamp(0.875rem,4.5vw,1.125rem)] sm:w-full sm:px-1")}>
        {label}
      </label>
      <input
        id={id}
        name="tema"
        type="text"
        value={theme}
        onChange={(e) => { setTheme(e.target.value); onTheme?.(e.target.value); }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        maxLength={150}
        autoComplete="off"
        enterKeyHint="go"
        // Com o cursor no campo, o exemplo para de mudar.
        placeholder={`Ex.: ${focused ? DEFAULT_EXAMPLE : example}`}
        className={cn("mt-3 h-[3.75rem] w-full min-w-0 rounded-2xl border-2 border-transparent bg-secondary px-4 text-lg font-medium text-foreground outline-none transition-colors placeholder:font-normal placeholder:text-muted-foreground focus:border-primary focus:bg-background sm:h-16 sm:px-5 sm:text-xl", wide && "max-sm:h-14 sm:w-auto sm:flex-1")}
      />
      <div className={cn("mt-3 flex flex-col gap-3 sm:flex-row-reverse sm:items-center sm:justify-between", wide && "max-sm:mt-2.5")}>
        <Button type="submit" size="xl" aria-busy={busy || undefined} className={cn("cta-shine group h-[3.75rem] w-full shrink-0 px-6 text-lg sm:w-auto [&_svg]:size-5", wide && "max-sm:h-14 sm:h-16 sm:px-7")}>
          Criar apresentação
          {busy
            ? <Loader2 className="animate-spin" aria-hidden />
            : <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />}
        </Button>
        {!wide && <p className="text-[15px] text-muted-foreground">Só o título já basta para começar.</p>}
      </div>
    </form>
  );
};
