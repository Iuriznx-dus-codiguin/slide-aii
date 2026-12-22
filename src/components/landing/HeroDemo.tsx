import { Check, Loader2, Pause, Play } from "lucide-react";
import { Screen } from "@/components/landing/Screen";
import { DEMO_SLIDES, DEMO_SLIDE_MS, HERO_EXAMPLES, type HeroDemoState } from "@/components/landing/useHeroDemo";
import { cn } from "@/lib/utils";

const STAGE_SIZES = "(min-width: 1280px) 560px, (min-width: 1024px) 45vw, 92vw";

/** A parte visível da demonstração do topo; o andamento vem de useHeroDemo. */
export const HeroDemo = ({ demo }: { demo: HeroDemoState }) => {
  const { example, typed, typing, built, ready, stage, slide, auto, running, warm } = demo;
  const current = HERO_EXAMPLES[example];
  // O próximo exemplo já baixa enquanto este passa: a troca é uma passagem, não um piscar.
  const mounted = (e: number) => e === stage.example || e === example || (warm && e === (example + 1) % HERO_EXAMPLES.length);

  return (
    <div role="group" aria-label="Demonstração com apresentações de exemplo">
      <div className="flex items-center gap-2">
        {HERO_EXAMPLES.map((e, i) => (
          <button
            key={e.tab}
            type="button"
            aria-pressed={i === example}
            onClick={() => demo.pick(i)}
            className={cn(
              "press relative h-11 flex-1 overflow-hidden rounded-xl px-3 text-[15px] font-semibold transition-colors duration-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white",
              i === example ? "bg-white text-[hsl(var(--primary-deep))]" : "bg-[hsl(250_80%_20%/0.28)] text-white hover:bg-[hsl(250_80%_20%/0.42)]",
            )}
          >
            {e.tab}
            {i === example && running && (
              <span
                aria-hidden
                className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-primary transition-transform ease-linear"
                style={{ transform: `scaleX(${ready ? (slide + 1) / DEMO_SLIDES : 0})`, transitionDuration: `${ready ? DEMO_SLIDE_MS : 0}ms` }}
              />
            )}
          </button>
        ))}
        {!demo.reduced && (
          <button
            type="button"
            onClick={demo.toggle}
            aria-label={auto ? "Pausar demonstração" : "Reproduzir demonstração"}
            className="press inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[hsl(250_80%_20%/0.28)] text-white transition-colors hover:bg-[hsl(250_80%_20%/0.42)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {auto ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
          </button>
        )}
      </div>

      <div className="mt-3 rounded-3xl bg-card p-3 text-card-foreground shadow-lg sm:p-4">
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

        <div className="relative mt-3 aspect-video overflow-hidden rounded-2xl bg-muted">
          {HERO_EXAMPLES.map((e, ei) => mounted(ei) && e.slides.map((s, i) => {
            const on = ei === stage.example && i === stage.slide;
            return (on || warm) && (
              <div key={s.src} aria-hidden={!on} className={cn("absolute inset-0 transition-[opacity,transform] duration-700 ease-out", on ? "scale-100 opacity-100" : "scale-[1.03] opacity-0")}>
                <Screen screen={s} alt={on ? s.alt : ""} sizes={STAGE_SIZES} eager={i === 0 && ei === 0} className="h-full w-full" />
              </div>
            );
          }))}
          {/* Enquanto a IA "trabalha", o slide anterior fica embaixo de um véu claro. */}
          <div aria-hidden className={cn("absolute inset-0 bg-secondary/90 transition-opacity duration-500", built === 0 ? "screen-skeleton opacity-100" : "opacity-0")} />
        </div>

        <div className="mt-3 grid grid-cols-4 gap-2 sm:gap-3">
          {current.slides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              disabled={i >= built}
              onClick={() => demo.show(i)}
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
      <p className="mt-3 text-[13px] leading-relaxed text-white">
        Demonstração acelerada, com apresentações de exemplo. Na prática, leva cerca de um minuto.
      </p>
    </div>
  );
};
