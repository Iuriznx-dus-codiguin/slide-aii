import { useEffect, useRef, useState } from "react";
import { LANDING_FACTS } from "@/components/landing/facts";

const DURATION_MS = 900;

/** Conta de 0 ao valor quando entra na tela. O HTML da página já traz o valor final. */
const Counter = ({ value }: { value: number }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(value);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        setShown(Math.round(value * (1 - (1 - t) ** 3)));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }, { threshold: 0.6 });
    observer.observe(el);
    return () => { observer.disconnect(); cancelAnimationFrame(frame); };
  }, [value]);

  return (
    // Largura fixa em dígitos: o número não empurra o texto enquanto conta.
    <span ref={ref} className="inline-block" style={{ minWidth: `${String(value).length}ch` }}>
      {shown}
    </span>
  );
};

export const Facts = () => (
  <section aria-label="O SlideAI em números" className="border-b border-border">
    {/* No celular, uma linha só: número e uma palavra. */}
    <ul className="container mx-auto grid grid-cols-4 divide-x divide-border px-2 sm:px-6">
      {LANDING_FACTS.map((fact) => (
        <li key={fact.label} className="flex flex-col items-center gap-0.5 px-1 py-4 sm:py-6 lg:flex-row lg:gap-4 lg:px-6 lg:py-8">
          <span className="flex items-baseline gap-1 font-display text-[1.75rem] font-extrabold leading-tight text-[hsl(var(--primary-deep))] sm:text-4xl lg:gap-1.5 lg:text-5xl">
            {"prefix" in fact && <span className="text-[13px] font-bold text-muted-foreground lg:text-base">{fact.prefix}</span>}
            <Counter value={fact.value} />
          </span>
          <span className="text-sm text-muted-foreground lg:hidden">{fact.short}</span>
          <span className="hidden text-[15px] leading-snug text-muted-foreground lg:block lg:max-w-[11rem]">{fact.label}</span>
        </li>
      ))}
    </ul>
  </section>
);
