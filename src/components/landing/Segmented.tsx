import { cn } from "@/lib/utils";

interface Props<T extends string> {
  label: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
}

/**
 * Seletor de telas menores: mostra um grupo por vez no lugar de empilhar todos.
 * No computador os grupos aparecem juntos e quem usa esconde o seletor.
 */
export const Segmented = <T extends string>({ label, options, value, onChange, className }: Props<T>) => (
  <div role="group" aria-label={label} className={cn("flex rounded-2xl bg-secondary p-1.5", className)}>
    {options.map((o) => (
      <button
        key={o.id}
        type="button"
        aria-pressed={value === o.id}
        onClick={() => onChange(o.id)}
        className={cn(
          "press h-11 min-w-0 flex-auto whitespace-nowrap rounded-xl px-2 text-[15px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          value === o.id ? "bg-card text-[hsl(var(--primary-deep))] shadow-sm" : "text-foreground/75",
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
);
