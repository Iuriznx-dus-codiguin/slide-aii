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
    <ul className="container mx-auto grid grid-cols-2 px-5 sm:px-6 lg:grid-cols-4">
      {LANDING_FACTS.map((fact, i) => (
        <li key={fact.label} className={`flex flex-col gap-1 py-6 pr-4 sm:py-8 lg:flex-row lg:items-center lg:gap-4 ${i > 1 ? "border-t border-border lg:border-t-0" : ""} ${i % 2 ? "border-l border-border pl-5" : ""} ${i === 2 ? "lg:border-l lg:pl-5" : ""} ${i === 0 ? "" : "lg:pl-8"}`}>
          <span className="flex items-baseline gap-1.5 font-display text-4xl font-extrabold text-[hsl(var(--primary-deep))] sm:text-5xl">
            {"prefix" in fact && <span className="text-base font-bold text-muted-foreground">{fact.prefix}</span>}
            <Counter value={fact.value} />
          </span>
          <span className="text-[15px] leading-snug text-muted-foreground lg:max-w-[11rem]">{fact.label}</span>
        </li>
      ))}
    </ul>
  </section>
);
