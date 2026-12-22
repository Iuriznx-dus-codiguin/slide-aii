import { Screen } from "@/components/landing/Screen";
import type { SlideScreen } from "@/components/landing/screens";
import { cn } from "@/lib/utils";

/**
 * Leque de slides: o último fica na frente, os outros abrem para a esquerda e
 * para a direita quando o bloco entra na tela (landing.css). Decorativo.
 */
export const SlideFan = ({ slides, className }: { slides: [SlideScreen, SlideScreen, SlideScreen]; className?: string }) => (
  <div aria-hidden className={cn("fan relative mx-auto aspect-[2/1] w-full max-w-[34rem]", className)}>
    {slides.map((s) => (
      <div key={s.src} className="absolute inset-x-[19%] top-[12%]">
        <Screen screen={s} alt="" sizes="(min-width: 1024px) 330px, 56vw" className="aspect-video rounded-xl shadow-lg ring-1 ring-black/5 sm:rounded-2xl" />
      </div>
    ))}
  </div>
);
