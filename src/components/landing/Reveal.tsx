import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

interface Props {
  children: ReactNode;
  className?: string;
  /** Posição na cascata: cada item entra um pouco depois do anterior. */
  index?: number;
}

/**
 * Revelação suave ao rolar. O conteúdo nasce visível (HTML pré-renderizado,
 * buscadores, sem JavaScript) e só o que está abaixo da dobra é escondido
 * depois da montagem, para então entrar. As regras ficam em landing.css.
 */
export const Reveal = ({ children, className, index = 0 }: Props) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.dataset.reveal = "hidden";
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      el.dataset.reveal = "shown";
      observer.disconnect();
    }, { rootMargin: "0px 0px -8% 0px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className={className} style={{ "--reveal-index": index } as CSSProperties}>
      {children}
    </div>
  );
};
