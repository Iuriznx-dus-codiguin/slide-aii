import { useEffect, useRef, type CSSProperties } from "react";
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
 * Tempo restante da aba ativa. O relógio não depende de eventos de animação
 * do navegador; pausa e retoma junto da barra sem perder o tempo restante.
 */
export const AutoProgress = ({ auto, ms, onDone, className }: ProgressProps) => {
  const remaining = useRef(ms);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!auto.enabled) { remaining.current = ms; return; }
    if (!auto.running) return;
    const started = performance.now();
    const timer = setTimeout(() => done.current(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (performance.now() - started));
    };
  }, [auto.enabled, auto.running, ms]);

  return auto.enabled ? (
    <span
      aria-hidden
      data-testid="auto-progress"
      className={cn("auto-progress", className)}
      style={{ "--auto-ms": `${ms}ms`, animationPlayState: auto.running ? "running" : "paused" } as CSSProperties}
    />
  ) : null;
};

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
