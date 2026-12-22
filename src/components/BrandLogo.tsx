// Logotipo unificado do SlideAI. Usa /logo-120.webp (servido do public/), o
// /logo.png reduzido para o tamanho exibido (até 40 px em telas 3x), com
// wordmark opcional. Substitui o antigo par "quadradinho gradiente + Sparkles".
interface Props {
  size?: number;
  showWordmark?: boolean;
  className?: string;
  /** Classes do nome escrito (ex.: esconder em telas muito estreitas). */
  wordmarkClassName?: string;
}

export const BrandLogo = ({ size = 36, showWordmark = true, className = "", wordmarkClassName = "" }: Props) => {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <img
        src="/logo-120.webp"
        // Com o nome escrito ao lado, a imagem é decorativa (antes o leitor de tela lia "SlideAI SlideAI").
        alt={showWordmark ? "" : "SlideAI"}
        width={size}
        height={size}
        className="rounded-xl object-contain"
        style={{ width: size, height: size }}
        loading="eager"
        decoding="async"
      />
      {showWordmark && (
        <span className={`font-display text-xl font-bold tracking-tight ${wordmarkClassName}`}>SlideAI</span>
      )}
    </span>
  );
};
