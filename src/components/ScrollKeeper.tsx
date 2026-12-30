import { useEffect, useLayoutEffect, useRef } from "react";
import { createPath, useLocation, useNavigationType } from "react-router-dom";

/**
 * Ao voltar ou avançar para outra página, abre direto onde a pessoa estava.
 *
 * O navegador também devolve a posição, mas com a rolagem suave do site
 * (index.css): a página abria no topo e levava mais de um segundo rolando até
 * lá. E, se ainda havia uma rolagem em curso ao voltar (o foco no campo de
 * busca da Ajuda inicia uma), ele não devolvia posição nenhuma. Entre seções
 * da mesma página nada muda: a rolagem continua por conta do navegador.
 */
export const ScrollKeeper = () => {
  const location = useLocation();
  const navigation = useNavigationType();
  const { pathname } = location;
  // Só a chave não basta: a primeira entrada e as abertas por um link de seção ("/#pricing") não têm uma própria.
  const entry = `${location.key} ${createPath(location)}`;
  const current = useRef({ entry, pathname });
  const positions = useRef(new Map<string, number>());
  // Última posição vista: quando o efeito abaixo roda, a página anterior já saiu da tela.
  const y = useRef(0);

  useEffect(() => {
    const update = () => { y.current = window.scrollY; };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useLayoutEffect(() => {
    const previous = current.current;
    if (previous.entry === entry) return;
    current.current = { entry, pathname };
    positions.current.set(previous.entry, y.current);
    if (navigation !== "POP" || previous.pathname === pathname) return;
    const saved = positions.current.get(entry);
    if (saved === undefined) return;
    // Repete nos dois quadros seguintes: o navegador ainda soma o que restava de
    // uma animação em curso, e algumas seções só acertam a altura ao montar.
    const restore = () => window.scrollTo({ top: saved, behavior: "instant" });
    restore();
    let frame = requestAnimationFrame(() => {
      restore();
      frame = requestAnimationFrame(restore);
    });
    return () => cancelAnimationFrame(frame);
  }, [entry, pathname, navigation]);

  return null;
};
