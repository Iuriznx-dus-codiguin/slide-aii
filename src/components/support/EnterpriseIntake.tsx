// Formulário do plano Enterprise dentro do chat: uma pergunta por vez, com
// respostas prontas, e depois o contato. Quem guarda o que já foi respondido e
// envia é a página de suporte; as perguntas vêm de support-chat/intake.ts.
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Check, Loader2, Undo2 } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  INTAKE_QUESTIONS, contactErrors, formatPhone, type ContactErrors, type ContactInput, type IntakeQuestion,
} from "../../../supabase/functions/support-chat/intake";
import type { EnterpriseLead } from "../../../supabase/functions/support-chat/lead";

export type IntakeKey = IntakeQuestion["key"];

interface IntakeProps {
  /** O que já se sabe: respostas desta tela e o que foi dito na conversa. */
  lead: EnterpriseLead;
  busy: boolean;
  onAnswer: (key: IntakeKey, value: string) => void;
  /** Reabre uma pergunta já respondida. */
  onReopen: (key: IntakeKey) => void;
  onRetry: () => void;
}

export const EnterpriseIntake = ({ lead, busy, onAnswer, onReopen, onRetry }: IntakeProps) => {
  const index = INTAKE_QUESTIONS.findIndex((q) => !lead[q.key]);
  const current = index < 0 ? null : INTAKE_QUESTIONS[index];
  const reducedMotion = useReducedMotion();
  const previous = INTAKE_QUESTIONS.slice(0, index < 0 ? undefined : index).filter((q) => lead[q.key]).pop();
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const group = useRef<HTMLDivElement>(null);
  const shown = useRef(current?.key);

  // O botão tocado some com a pergunta: o foco segue para a próxima. Na abertura não rouba o foco.
  useEffect(() => {
    if (shown.current === current?.key) return;
    shown.current = current?.key;
    setTyping(false);
    setText("");
    group.current?.focus({ preventScroll: true });
  }, [current?.key]);

  const submitText = (e: FormEvent) => {
    e.preventDefault();
    if (current && text.trim() && !busy) onAnswer(current.key, text.trim());
  };

  return (
    <section aria-label="Prepare sua proposta" className="mx-auto w-full max-w-xl rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-wider text-primary">Plano Enterprise</p>
      <h2 className="mt-2 font-display text-2xl font-bold">Vamos conhecer sua instituição</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">São cinco perguntas rápidas e seus dados de contato. Depois, você acompanha o atendimento pelo chat.</p>
      <div className="my-6 flex gap-2" aria-label={`Etapa ${Math.min(index < 0 ? 6 : index + 1, 6)} de 6`}>
        {Array.from({ length: 6 }, (_, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-500", i <= (index < 0 ? 5 : index) ? "bg-primary" : "bg-muted")} />)}
      </div>
      {current && (
        <motion.div key={current.key} initial={reducedMotion ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }} ref={group} tabIndex={-1} role="group" aria-labelledby="intake-question" className="flex flex-col gap-4 focus:outline-none">
          <div>
            <p className="text-xs text-muted-foreground">Pergunta {index + 1} de {INTAKE_QUESTIONS.length}</p>
            <p id="intake-question" className="mt-1 text-sm font-semibold">{current.question}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {current.options.map((option) => (
              <Button key={option} type="button" variant="outline" className="min-h-12 h-auto w-full justify-between whitespace-normal rounded-xl px-4 py-3 text-left" disabled={busy} onClick={() => onAnswer(current.key, option)}>{option}<Check aria-hidden className="h-4 w-4 shrink-0 text-primary" /></Button>
            ))}
            {current.other && (
              <Button type="button" variant={typing ? "secondary" : "outline"} className="h-11 rounded-full px-4" disabled={busy} aria-expanded={typing} onClick={() => setTyping((v) => !v)}>Outro</Button>
            )}
          </div>
          {typing && current.other && (
            <form onSubmit={submitText} className="flex max-w-md gap-2">
              <Input autoFocus value={text} onChange={(e) => setText(e.target.value)} maxLength={120} aria-label={current.other} placeholder={current.other} className="h-11" />
              <Button type="submit" className="h-11" disabled={busy || !text.trim()}>Responder</Button>
            </form>
          )}
          {previous && (
            <Button type="button" variant="ghost" size="sm" className="-ml-2 w-fit text-muted-foreground" disabled={busy} onClick={() => onReopen(previous.key)}>
              <Undo2 className="h-4 w-4" /> Corrigir a resposta anterior
            </Button>
          )}
        </motion.div>
      )}

      {/* Tudo respondido e ainda aqui: o envio falhou. */}
      {!current && !busy && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <p role="alert">Suas respostas ainda não foram enviadas.</p>
          <Button type="button" size="sm" onClick={onRetry}>Enviar respostas</Button>
        </div>
      )}
    </section>
  );
};

interface ContactProps {
  lead: EnterpriseLead;
  /** E-mail da conta, como sugestão. */
  email: string;
  busy: boolean;
  onSubmit: (contact: ContactInput) => void;
}

export const EnterpriseContactForm = ({ lead, email, busy, onSubmit }: ContactProps) => {
  const [value, setValue] = useState<Required<ContactInput>>({
    contact_name: lead.contact_name ?? "", organization: lead.organization ?? "", phone: "", email,
  });
  const [errors, setErrors] = useState<ContactErrors>({});
  const form = useRef<HTMLFormElement>(null);
  const set = (patch: Partial<ContactInput>) => setValue((v) => ({ ...v, ...patch }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const found = contactErrors(value);
    setErrors(found);
    const first = found.phone ? "phone" : found.email ? "email" : null;
    if (first) form.current?.querySelector<HTMLInputElement>(`[name="${first}"]`)?.focus();
    else onSubmit(value);
  };

  const field = (name: keyof ContactInput, label: string, props: React.ComponentProps<typeof Input>) => {
    const error = name === "phone" || name === "email" ? errors[name] : undefined;
    return (
      <div className={cn("min-w-0 space-y-1.5", (name === "phone" || name === "email") && "col-span-2 sm:col-span-1")}>
        <Label htmlFor={`contact-${name}`}>{label}</Label>
        <Input id={`contact-${name}`} name={name} value={value[name]} onChange={(e) => { set({ [name]: e.target.value }); if (error) setErrors((x) => ({ ...x, [name]: undefined })); }}
          className="h-11" aria-invalid={!!error} aria-describedby={error ? `contact-${name}-error` : undefined} {...props} />
        {error && <p id={`contact-${name}-error`} className="text-xs font-medium text-destructive">{error}</p>}
      </div>
    );
  };

  return (
    <form ref={form} noValidate onSubmit={submit} aria-label="Seu contato" className="mx-auto w-full max-w-xl space-y-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-primary">Etapa 6 de 6</p>
        <h2 className="mt-2 font-display text-2xl font-bold">Como podemos falar com você?</h2>
        <p className="mt-2 text-sm text-muted-foreground">Ao enviar, o chat será aberto com o resumo do seu pedido. Um atendente entrará em contato em breve: por aqui se você estiver online ou pelo contato cadastrado.</p>
      </div>
      <div className="grid grid-cols-2 gap-x-3 gap-y-3 sm:gap-4">
        {field("phone", "Telefone com DDD", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "(11) 98765-4321", maxLength: 25, onBlur: () => set({ phone: formatPhone(value.phone) }) })}
        {field("email", "E-mail", { type: "email", autoComplete: "email", maxLength: 200 })}
        {field("contact_name", "Nome (opcional)", { autoComplete: "name", maxLength: 120 })}
        {field("organization", "Instituição (opcional)", { autoComplete: "organization", maxLength: 200 })}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-56 text-xs text-muted-foreground">
          Usamos estes dados só para responder ao seu pedido. Veja a <Link to="/privacidade" className="underline underline-offset-2">Política de Privacidade</Link>.
        </p>
        <Button type="submit" className="h-11" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Enviar contato</Button>
      </div>
    </form>
  );
};
