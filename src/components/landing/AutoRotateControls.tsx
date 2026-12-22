import type { CSSProperties } from "react";
import { Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AutoRotate } from "@/components/landing/useAutoRotate";

interface ProgressProps {
  auto: AutoRotate;
  ms: number;
  onDone: () => void;
  className?: string;
}

/**
 * Tempo restante da aba ativa. A animação do CSS é o próprio relógio: pausar a
 * barra pausa a troca, e as duas nunca saem de sincronia.
 */
export const AutoProgress = ({ auto, ms, onDone, className }: ProgressProps) =>
  auto.enabled ? (
    <span
      aria-hidden
      data-testid="auto-progress"
      className={cn("auto-progress", className)}
      style={{ "--auto-ms": `${ms}ms`, animationPlayState: auto.running ? "running" : "paused" } as CSSProperties}
      onAnimationEnd={onDone}
    />
  ) : null;

/** Pausa da troca automática (WCAG 2.2.2). */
export const AutoToggle = ({ auto, what, className }: { auto: AutoRotate; what: string; className?: string }) =>
  auto.available ? (
    <button
      type="button"
      onClick={auto.toggle}
      aria-label={`${auto.enabled ? "Pausar" : "Retomar"} troca automática ${what}`}
      className={cn("press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-foreground/70 shadow-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", className)}
    >
      {auto.enabled ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
    </button>
  ) : null;
