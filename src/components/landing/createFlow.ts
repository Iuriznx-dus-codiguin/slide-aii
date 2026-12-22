import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { trackEvent } from "@/lib/analytics";

/** Espera máxima pelo código da próxima tela: passou disso, navega assim mesmo. */
const PRELOAD_TIMEOUT_MS = 2500;

const hasSession = () => {
  try {
    return Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k));
  } catch {
    return false;
  }
};

/** Baixa a próxima tela do fluxo: o gerador, ou o login para quem ainda não entrou. */
const preloadNext = () => (hasSession() ? import("@/pages/Generate") : import("@/pages/Auth"));

/**
 * Abre o gerador mostrando o carregamento no próprio botão enquanto a tela é
 * baixada, em vez de trocar a página por um indicador vazio. O destino é o
 * mesmo link de sempre: login, cadastro e pagamento continuam no fluxo deles.
 */
export const useCreateFlow = (location: string) => {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const go = useCallback(async (to: string) => {
    setBusy(true);
    // Só o lugar do clique: o tema digitado nunca vai para o analytics.
    trackEvent("landing_cta_click", { location });
    await Promise.race([
      preloadNext().catch(() => undefined),
      new Promise((resolve) => setTimeout(resolve, PRELOAD_TIMEOUT_MS)),
    ]);
    if (mounted.current) navigate(to);
  }, [navigate, location]);

  return { busy, go };
};
