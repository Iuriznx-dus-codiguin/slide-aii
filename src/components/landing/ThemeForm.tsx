import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCreateFlow } from "@/components/landing/createFlow";

interface Props {
  location: string;
  label: string;
  /** Sobre fundo violeta: rótulo claro e botão escuro. */
  onBrand?: boolean;
}

/**
 * O primeiro passo do produto já na home: o tema digitado chega preenchido em
 * /gerar?tema=… (passando pelo login, se preciso). Vazio também funciona: o
 * gerador pede o título.
 */
export const ThemeForm = ({ location, label, onBrand = false }: Props) => {
  const id = useId();
  const [theme, setTheme] = useState("");
  const { busy, go } = useCreateFlow(location);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const value = theme.trim();
    void go(value ? `/gerar?tema=${encodeURIComponent(value)}` : "/gerar");
  };

  return (
    <form onSubmit={submit} className="w-full">
      <label htmlFor={id} className={cn("mb-2 block text-sm font-semibold", onBrand ? "text-primary-foreground" : "text-foreground")}>
        {label}
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-0 sm:rounded-2xl sm:border-2 sm:border-primary/25 sm:bg-background sm:p-1.5 sm:shadow-md sm:transition-[border-color,box-shadow] sm:focus-within:border-primary sm:focus-within:shadow-glow">
        <input
          id={id}
          name="tema"
          type="text"
          value={theme}
          onChange={(e) => setTheme(e.target.value)}
          maxLength={150}
          autoComplete="off"
          enterKeyHint="go"
          placeholder="Ex.: Sistema Solar para o 6º ano"
          className="h-14 w-full min-w-0 rounded-2xl border-2 border-primary/25 bg-background px-4 text-base text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-primary sm:h-12 sm:flex-1 sm:rounded-xl sm:border-0"
        />
        <Button
          type="submit"
          size="xl"
          variant="default"
          aria-busy={busy || undefined}
          className={cn("cta-shine group h-14 px-6 sm:h-12 sm:rounded-xl", onBrand && "bg-foreground text-background hover:bg-foreground/90 sm:bg-primary sm:text-primary-foreground sm:hover:bg-primary/90")}
        >
          Criar apresentação
          {busy
            ? <Loader2 className="animate-spin" aria-hidden />
            : <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />}
        </Button>
      </div>
    </form>
  );
};
