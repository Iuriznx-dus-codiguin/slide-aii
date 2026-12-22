import type { MouseEvent, ReactNode } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useCreateFlow } from "@/components/landing/createFlow";

interface Props extends Pick<ButtonProps, "variant" | "size" | "className"> {
  to?: string;
  /** Nome do lugar da página (analytics). */
  location: string;
  /** Brilho que atravessa o botão: só na chamada principal. */
  shine?: boolean;
  arrow?: boolean;
  children: ReactNode;
}

/** Chamada para criar: link de verdade (abre em nova aba com Ctrl/Cmd) com carregamento no clique. */
export const CreateCta = ({ to = "/gerar", location, shine, arrow = true, children, className, ...button }: Props) => {
  const { busy, go } = useCreateFlow(location);

  const onClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!busy) void go(to);
  };

  return (
    <Button asChild {...button} className={cn("group", shine && "cta-shine", className)}>
      <Link to={to} onClick={onClick} aria-busy={busy || undefined}>
        {children}
        {busy
          ? <Loader2 className="animate-spin" aria-hidden />
          : arrow && <ArrowRight className="transition-transform group-hover:translate-x-1" aria-hidden />}
      </Link>
    </Button>
  );
};
