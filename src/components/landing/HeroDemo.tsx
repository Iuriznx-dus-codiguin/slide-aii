import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2, Pause, Play } from "lucide-react";
import { Screen } from "@/components/landing/Screen";
import { EXAMPLE_SLIDES } from "@/components/landing/screens";
import { usePrefersReducedMotion } from "@/hooks/usePrefersReducedMotion";
import { cn } from "@/lib/utils";

const EXAMPLES = [
  { tab: "Aula", theme: "Sistema Solar", slides: EXAMPLE_SLIDES.sistemaSolar },
  { tab: "Negócio", theme: "Plano de negócios de uma cafeteria", slides: EXAMPLE_SLIDES.cafeDoBairro },
  { tab: "TCC", theme: "Hábitos de estudo no ensino superior", slides: EXAMPLE_SLIDES.defesaTcc },
];
const SLIDES = 4;
const TYPING_MS = 26;
const THUMB_MS = 260;
const SLIDE_MS = 3000;
/** Espera depois do carregamento para começar: a primeira pintura vem antes. */
const START_MS = 2600;

const STAGE_SIZES = "(min-width: 1280px) 600px, (min-width: 1024px) 48vw, 92vw";

/**
 * Demonstração do topo: o tema é digitado, os slides entram um a um e a
 * apresentação passa sozinha. Nasce pronta (SSR e primeira pintura), para
 * quando a pessoa interage e tem botão de pausa. Com "reduzir movimento",
 * nada anda sozinho.
 */
export const HeroDemo = () => {
  const reduced = usePrefersReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [example, setExample] = useState(0);
  const [typed, setTyped] = useState(EXAMPLES[0].theme);
  const [built, setBuilt] = useState(SLIDES);
  const [slide, setSlide] = useState(0);
  const [auto, setAuto] = useState(false);
  const [visible, setVisible] = useState(true);
  /** Os outros slides só baixam depois que a página carregou. */
  const [warm, setWarm] = useState(false);

  const current = EXAMPLES[example];
  const typing = typed.length < current.theme.length;
  const ready = !typing && built === SLIDES;

  const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
  useEffect(() => clear, []);

  const play = useCallback((next: number, animated: boolean) => {
    clear();
    const { theme } = EXAMPLES[next];
    setExample(next);
    setSlide(0);
    if (!animated) { setTyped(theme); setBuilt(SLIDES); return; }
    setTyped("");
    setBuilt(0);
    for (let i = 1; i <= theme.length; i++) {
      timers.current.push(setTimeout(() => setTyped(theme.slice(0, i)), i * TYPING_MS));
    }
    for (let i = 1; i <= SLIDES; i++) {
      timers.current.push(setTimeout(() => setBuilt(i), theme.length * TYPING_MS + 350 + i * THUMB_MS));
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const start = () => {
      timer = setTimeout(() => {
        setWarm(true);
        if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) setAuto(true);
      }, START_MS);
    };
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => { clearTimeout(timer); window.removeEventListener("load", start); };
  }, []);

  // Fora da tela, a demonstração espera.
  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!auto || !ready || !visible || reduced) return;
    const timer = setTimeout(() => {
      if (slide < SLIDES - 1) setSlide(slide + 1);
      else play((example + 1) % EXAMPLES.length, true);
    }, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [auto, ready, visible, reduced, slide, example, play]);

  return (
    <div ref={root} role="group" aria-label="Demonstração com apresentações de exemplo">
      <div className="rounded-3xl bg-card p-3 text-card-foreground shadow-lg sm:p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-secondary px-3.5 py-2.5 sm:px-4 sm:py-3">
          <p className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-muted-foreground">Tema</span>
            <span className="sr-only">{current.theme}</span>
            <span aria-hidden className="block h-6 truncate text-[15px] font-semibold leading-6">
              {typed}
              {typing && <span className="demo-caret" />}
            </span>
          </p>
          <span className={cn("inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors", ready ? "bg-success/15 text-[hsl(152_80%_24%)]" : "bg-primary/10 text-[hsl(var(--primary-deep))]")}>
            {ready ? <Check className="h-3.5 w-3.5" strokeWidth={3} aria-hidden /> : <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
            {ready ? "Pronta" : "Criando"}
          </span>
        </div>

        <div className={cn("relative mt-3 aspect-video overflow-hidden rounded-2xl bg-muted", built === 0 && "screen-skeleton")}>
          {current.slides.map((s, i) => (
            (i === slide || warm) && (
              <div key={s.src} aria-hidden={i !== slide} className={cn("absolute inset-0 transition-[opacity,transform] duration-500 ease-out", i === slide && built > 0 ? "scale-100 opacity-100" : "scale-[1.02] opacity-0")}>
                <Screen screen={s} alt={i === slide ? s.alt : ""} sizes={STAGE_SIZES} eager={i === 0 && example === 0} className="h-full w-full" />
              </div>
            )
          ))}
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
          {current.slides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              disabled={i >= built}
              onClick={() => { setAuto(false); setSlide(i); }}
              aria-label={`Slide ${i + 1}: ${s.alt}`}
              aria-current={i === slide || undefined}
              className="press group flex min-h-11 items-center focus-visible:outline-none"
            >
              <span
                className={cn(
                  "relative block aspect-video w-full overflow-hidden rounded-lg bg-muted outline outline-2 outline-offset-2 transition-[outline-color] group-focus-visible:outline-ring sm:rounded-xl",
                  i === slide && i < built ? "outline-primary" : "outline-transparent group-hover:outline-primary/30",
                  i >= built && "screen-skeleton",
                )}
              >
                {i < built && <img loading="lazy" src={s.src} alt="" width={480} height={270} decoding="async" className={cn("h-full w-full object-cover", warm && "demo-pop")} />}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        {EXAMPLES.map((e, i) => (
          <button
            key={e.tab}
            type="button"
            aria-pressed={i === example}
            onClick={() => { setAuto(false); setWarm(true); play(i, !reduced); }}
            className={cn(
              "press h-11 flex-1 rounded-xl px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:flex-none sm:px-5",
              i === example ? "bg-white text-[hsl(var(--primary-deep))]" : "bg-[hsl(250_80%_20%/0.28)] text-white hover:bg-[hsl(250_80%_20%/0.42)]",
            )}
          >
            {e.tab}
          </button>
        ))}
        {!reduced && (
          <button
            type="button"
            onClick={() => { setWarm(true); setAuto((v) => !v); }}
            aria-label={auto ? "Pausar demonstração" : "Reproduzir demonstração"}
            className="press ml-auto inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[hsl(250_80%_20%/0.28)] text-white transition-colors hover:bg-[hsl(250_80%_20%/0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {auto ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-white">
        Demonstração acelerada, com apresentações de exemplo. Na prática, leva cerca de um minuto.
      </p>
    </div>
  );
};
