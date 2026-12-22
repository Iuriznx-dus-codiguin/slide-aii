import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import type { ScreenSource } from "@/components/landing/screens";

interface Props {
  screen: ScreenSource;
  alt: string;
  /** Largura ocupada na página, para o navegador baixar o arquivo certo. */
  sizes: string;
  /** Imagem da primeira tela: baixa já e com prioridade, sem fade. */
  eager?: boolean;
  /** Moldura (proporção, cantos, sombra). */
  className?: string;
  imgClassName?: string;
}

/**
 * Tela do produto com skeleton enquanto baixa e fade quando chega. O fade só
 * liga depois que o React monta e a imagem ainda está baixando: no HTML
 * pré-renderizado (sem JavaScript) ela aparece normalmente.
 */
export const Screen = ({ screen, alt, sizes, eager = false, className, imgClassName }: Props) => {
  const ref = useRef<HTMLImageElement>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!eager && ref.current && !ref.current.complete) setLoading(true);
  }, [eager]);

  return (
    <div className={cn("relative overflow-hidden bg-muted", loading && "screen-skeleton", className)}>
      <img
        ref={ref}
        // loading e sizes antes de src: o React aplica os atributos nesta ordem
        // e, sobre o HTML pré-renderizado, o Chrome baixaria tudo ao ver o src.
        loading={eager ? "eager" : "lazy"}
        sizes={sizes}
        srcSet={screen.srcSet}
        src={screen.src}
        width={screen.width}
        height={screen.height}
        alt={alt}
        decoding="async"
        {...(eager ? { fetchpriority: "high" } : {})}
        onLoad={() => setLoading(false)}
        onError={() => setLoading(false)}
        className={cn("block h-full w-full object-cover object-top transition-opacity duration-500", loading ? "opacity-0" : "opacity-100", imgClassName)}
      />
    </div>
  );
};
