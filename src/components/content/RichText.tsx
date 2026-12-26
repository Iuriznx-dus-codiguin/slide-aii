// Texto com marcação mínima das páginas de conteúdo (src/lib/contentPages.ts):
// [rótulo](/caminho) vira link (interno com <Link>, externo em nova aba) e
// **texto** vira negrito. Sem HTML: o texto é sempre escapado pelo React.
import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { RICH_TOKEN } from "@/lib/richText";

const linkClass = "text-primary underline underline-offset-2 hover:no-underline";

function renderRichText(text: string): ReactNode {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(RICH_TOKEN)) {
    const at = m.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    if (m[1] && m[2]) {
      const [label, href] = [m[1], m[2]];
      out.push(
        href.startsWith("/")
          ? <Link key={at} to={href} className={linkClass}>{label}</Link>
          : <a key={at} href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>{label}</a>,
      );
    } else if (m[3]) {
      out.push(<strong key={at} className="font-semibold text-foreground">{m[3]}</strong>);
    }
    last = at + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}

export const RichText = ({ text }: { text: string }) => <>{renderRichText(text)}</>;
