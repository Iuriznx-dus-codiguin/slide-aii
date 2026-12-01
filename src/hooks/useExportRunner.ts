// Execução de um export com um único toast de progresso: "Gerando PDF — 3/10
// slides", botão Cancelar, sucesso, cancelamento ou erro (registrado no
// catálogo de erros quando o formato tem código).
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { isExportCancelled, type ExportProgress } from "@/lib/exportFiles";

export interface ExportJob {
  /** "Gerando PDF" — vira "Gerando PDF — 3/10 slides" durante o progresso. */
  label: string;
  success: string;
  /** Código do catálogo de erros (UI-003 PDF, UI-004 PPTX). */
  errorCode?: string;
  errorMessage: string;
  /** Formato, para o registro do erro. */
  kind: string;
  run: (ctx: { signal: AbortSignal; onProgress: ExportProgress }) => Promise<void>;
}

export function useExportRunner() {
  const [busy, setBusy] = useState(false);
  const running = useRef(false);

  const runExport = useCallback(async (job: ExportJob) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    const controller = new AbortController();
    let id: string | number = "";
    const cancel = {
      label: "Cancelar",
      onClick: (event: { preventDefault: () => void }) => {
        // Sem preventDefault o Sonner fecha o toast no clique e o aviso de
        // cancelamento não aparece.
        event.preventDefault();
        controller.abort();
        toast.loading("Cancelando…", { id, action: undefined, duration: Infinity });
      },
    };
    id = toast.loading(`${job.label}…`, { action: cancel, duration: Infinity });
    const onProgress: ExportProgress = (done, total) => {
      if (controller.signal.aborted || total <= 1) return;
      toast.loading(`${job.label} — ${Math.min(done, total)}/${total} slides`, { id, action: cancel, duration: Infinity });
    };
    try {
      await job.run({ signal: controller.signal, onProgress });
      toast.success(job.success, { id, action: undefined, duration: 4000 });
    } catch (e) {
      if (isExportCancelled(e)) {
        toast.message("Exportação cancelada", { id, action: undefined, duration: 3000 });
      } else {
        console.error(e);
        const message = e instanceof Error && e.message ? e.message : job.errorMessage;
        toast.error(message, { id, action: undefined, duration: 6000 });
        void import("@/lib/errorCapture")
          .then(({ captureError }) => captureError(e, { code: job.errorCode, context: { action: "export", kind: job.kind, message } }))
          .catch(() => undefined);
      }
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);

  return { busy, runExport };
}
