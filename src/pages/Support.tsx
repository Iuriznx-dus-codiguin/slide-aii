import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BookOpen, Building2, CheckCircle2, Clock3, LifeBuoy, Menu, MessageSquarePlus, PanelLeftClose } from "lucide-react";
import type { ChatStatus, UIMessage } from "ai";
import { BrandLogo } from "@/components/BrandLogo";
import { Conversation, ConversationContent, ConversationEmptyState, ConversationScrollButton } from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import { PromptInput, PromptInputFooter, PromptInputSubmit, PromptInputTextarea, type PromptInputMessage } from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";
import { EnterpriseContactForm, EnterpriseIntake, type IntakeKey } from "@/components/support/EnterpriseIntake";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { ENTERPRISE_CONTACT_PATH } from "@/lib/cakto";
import { supabase } from "@/integrations/supabase/client";
import { getSessionId } from "@/lib/errorCapture";
import { toast } from "sonner";
import { pendingQuestions, intakeSummary, type ContactInput } from "../../supabase/functions/support-chat/intake";
import { sanitizeLead, type EnterpriseLead } from "../../supabase/functions/support-chat/lead";

type Channel = "support" | "enterprise";
type Thread = { channel: Channel; id: string; ticket_id: string | null; subject: string | null; state: string; updated_at: string; enterprise_lead?: unknown };
type StoredMessage = { id: string; role: "user" | "assistant" | "system"; content: string; created_at: string };

const WELCOME: Record<Channel, string> = {
  support: "Olá! Sou o suporte inteligente do SlideAI. Posso orientar sobre geração, edição, animações, imagens, exportação, planos, pagamentos, conta e portfólio. Como posso ajudar?",
  enterprise: "Olá! Este é o atendimento corporativo do SlideAI, para escolas, instituições e equipes.\n\nPara preparar a sua proposta, preciso de cinco respostas rápidas. Se tiver alguma dúvida, escreva aqui embaixo a qualquer momento.",
};
const welcomeMessage = (channel: Channel = "support", id = `welcome-${channel}`): UIMessage => ({
  id,
  role: "assistant",
  parts: [{ type: "text", text: WELCOME[channel] }],
});

const toUIMessage = (message: StoredMessage): UIMessage => ({
  id: message.id,
  role: message.role === "system" ? "assistant" : message.role,
  parts: [{ type: "text", text: message.content }],
});

/** Endereço do atendimento corporativo: /suporte/corporativo (ENTERPRISE_CONTACT_PATH). */
const ENTERPRISE_SLUG = ENTERPRISE_CONTACT_PATH.split("/").pop();

export default function Support() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const navigate = useNavigate();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<UIMessage[]>([welcomeMessage()]);
  const [status, setStatus] = useState<ChatStatus>("ready");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const enterprise = conversationId === ENTERPRISE_SLUG;
  const isNew = !conversationId || conversationId === "nova" || enterprise;
  const thread = threads.find((t) => t.id === conversationId);
  const channel: Channel = isNew ? (enterprise ? "enterprise" : "support") : thread?.channel ?? "support";
  const corporate = channel === "enterprise";
  const { user } = useAuth();

  // Formulário corporativo: o que está salvo no pedido e as respostas desta tela
  // (null = pergunta reaberta para corrigir).
  const [answers, setAnswers] = useState<Partial<Record<IntakeKey, string | null>>>({});
  const savedLead: EnterpriseLead = isNew ? {} : sanitizeLead(thread?.enterprise_lead);
  const lead = { ...savedLead, ...answers } as EnterpriseLead;
  const openRequest = corporate && (isNew || thread?.state === "diagnosing" || thread?.state === "escalated");
  const showIntake = openRequest && pendingQuestions(savedLead).length > 0;
  const showContact = openRequest && !showIntake && !savedLead.contact_channel;
  const onboarding = showIntake || showContact;

  /** Conversa recém-criada pelo formulário: o próximo passo é o contato, não a caixa de texto. */
  const fromForm = useRef(false);
  const focusComposer = useCallback(() => window.setTimeout(() => textareaRef.current?.focus(), 80), []);

  const loadThreads = useCallback(async () => {
    const { data, error } = await supabase.from("support_conversations")
      .select("id,ticket_id,subject,state,updated_at,channel,enterprise_lead").order("updated_at", { ascending: false });
    if (error) return toast.error("Não foi possível carregar os atendimentos.");
    setThreads((data as Thread[]) ?? []);
  }, []);

  useEffect(() => {
    document.title = corporate ? "Atendimento corporativo — SlideAI" : "Suporte — SlideAI";
  }, [corporate]);

  useEffect(() => { void loadThreads(); }, [loadThreads]);

  useEffect(() => {
    setAnswers({}); // as respostas enviadas já estão no pedido
    if (isNew) {
      setMessages([welcomeMessage(enterprise ? "enterprise" : "support")]);
      setStatus("ready");
      // No formulário corporativo as respostas são de tocar: o teclado do celular cobriria as opções.
      if (!enterprise) focusComposer();
      return;
    }
    setStatus("submitted");
    supabase.from("support_messages").select("id,role,content,created_at")
      .eq("conversation_id", conversationId).order("created_at", { ascending: true })
      .then(({ data, error }) => {
        if (error) {
          toast.error("Atendimento não encontrado.");
          navigate("/suporte/nova", { replace: true });
        } else {
          const restored = ((data as StoredMessage[]) ?? []).filter((m) => m.role !== "system").map(toUIMessage);
          setMessages(restored.length ? restored : [welcomeMessage("support", `welcome-${conversationId}`)]);
        }
        setStatus("ready");
        if (!fromForm.current) focusComposer();
        fromForm.current = false;
      });
  }, [conversationId, enterprise, focusComposer, isNew, navigate]);

  const send = async ({ text }: PromptInputMessage) => {
    const value = text.trim();
    if (!value || status === "submitted") return;
    const optimistic: UIMessage = { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: value }] };
    setMessages((current) => [...current, optimistic]);
    setStatus("submitted");
    try {
      const { data, error } = await supabase.functions.invoke("support-chat", {
        body: {
          message: value, conversation_id: isNew ? null : conversationId, channel,
          ...(showIntake && Object.values(answers).some(Boolean) ? { answers } : {}),
        },
        headers: { "x-slideai-session": getSessionId() },
      });
      if (error || data?.error) throw error ?? new Error(data.error);
      setMessages((current) => [...current, {
        id: crypto.randomUUID(), role: "assistant", parts: [{ type: "text", text: data.reply }],
      }]);
      await loadThreads();
      if (isNew && data.conversation_id) navigate(`/suporte/${data.conversation_id}`, { replace: true });
    } catch {
      setStatus("error");
      // A caixa é limpa no envio: devolve o texto e tira a mensagem otimista
      // (antes o aviso dizia "preservada", mas o texto tinha sumido).
      setMessages((current) => current.filter((m) => m.id !== optimistic.id));
      if (textareaRef.current && !textareaRef.current.value) textareaRef.current.value = value;
      toast.error("Não foi possível enviar. Sua mensagem voltou para a caixa de texto para tentar novamente.");
      focusComposer();
      return;
    }
    setStatus("ready");
    focusComposer();
  };

  /** Envia as respostas ou o contato. Não passa pela IA: a resposta é imediata e sempre a mesma. */
  const sendForm = async (payload: { action: "enterprise_intake"; answers: EnterpriseLead } | { action: "enterprise_contact"; contact: ContactInput }) => {
    if (status === "submitted") return;
    setStatus("submitted");
    try {
      const { data, error } = await supabase.functions.invoke("support-chat", {
        body: { ...payload, conversation_id: isNew ? null : conversationId, channel },
        headers: { "x-slideai-session": getSessionId() },
      });
      if (error || data?.error) throw error ?? new Error(data.error);
      await loadThreads();
      if (isNew) {
        fromForm.current = true;
        navigate(`/suporte/${data.conversation_id}`, { replace: true });
        return; // a conversa salva traz as respostas e a mensagem seguinte
      }
      setMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "user", parts: [{ type: "text", text: data.user_message }] },
        { id: crypto.randomUUID(), role: "assistant", parts: [{ type: "text", text: data.reply }] },
      ]);
      setAnswers({});
      setStatus("ready");
    } catch {
      setStatus("error");
      toast.error("Não foi possível enviar. Verifique a conexão e tente novamente.");
    }
  };

  const answer = (key: IntakeKey, value: string) => {
    const next = { ...answers, [key]: value };
    setAnswers(next);
    const complete = { ...savedLead, ...next } as EnterpriseLead;
    if (!pendingQuestions(complete).length) void sendForm({ action: "enterprise_intake", answers: complete });
  };

  const threadList = (
    <div className="flex h-full flex-col bg-muted/30">
      <div className="space-y-2 border-b border-border p-4">
        <Button className="w-full" onClick={() => navigate("/suporte/nova")}>
          <MessageSquarePlus className="h-4 w-4" /> Novo atendimento
        </Button>
        <Button variant="outline" className="w-full" onClick={() => navigate(ENTERPRISE_CONTACT_PATH)}>
          <Building2 className="h-4 w-4" /> Escolas e empresas
        </Button>
      </div>
      <div className="flex-1 overflow-y-auto p-2">
        {threads.length === 0 ? (
          <p className="px-3 py-8 text-center text-xs text-muted-foreground">Seus atendimentos aparecerão aqui.</p>
        ) : threads.map((item) => (
          <button key={item.id} onClick={() => navigate(`/suporte/${item.id}`)}
            className={`mb-1 w-full rounded-md px-3 py-3 text-left transition-colors ${conversationId === item.id ? "bg-background shadow-sm" : "hover:bg-background/70"}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold">{item.subject || "Atendimento"}</span>
              {item.state === "resolved" || item.state === "closed" ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <Clock3 className="h-3.5 w-3.5 text-primary" />}
            </div>
            <div className="mt-1 flex items-center justify-between text-[11px] text-muted-foreground">
              <span>{item.ticket_id ?? "Suporte"}{item.channel === "enterprise" ? " · Corporativo" : ""}</span>
              <span>{new Date(item.updated_at).toLocaleDateString("pt-BR")}</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  return (
    // 100dvh: com 100vh o campo de mensagem (no rodapé) ficava atrás da barra do navegador no celular.
    <div className="flex h-screen supports-[height:100dvh]:h-[100dvh] flex-col bg-background">
      <header className="flex h-16 items-center justify-between gap-2 border-b border-border px-3 sm:px-4 md:px-6">
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <Link to="/dashboard" aria-label="Voltar ao dashboard" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ArrowLeft className="h-5 w-5 text-muted-foreground" /></Link>
          <BrandLogo size={34} wordmarkClassName="hidden min-[400px]:inline" />
          <Badge variant="secondary" className="hidden sm:inline-flex">{corporate ? "Atendimento corporativo" : "Suporte"}</Badge>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {/* No celular só o ícone: o texto empurrava o cabeçalho para fora da tela em 320px. */}
          <Button asChild variant="ghost" size="sm"><Link to="/ajuda" aria-label="Central de Ajuda"><BookOpen /> <span className="hidden sm:inline">Central de Ajuda</span></Link></Button>
          <Sheet>
            <SheetTrigger asChild><Button variant="outline" size="icon" className="md:hidden" aria-label="Seus atendimentos"><Menu /></Button></SheetTrigger>
            <SheetContent side="left" className="p-0 pt-12">
              <SheetTitle className="sr-only">Seus atendimentos</SheetTitle>
              {threadList}
            </SheetContent>
          </Sheet>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {sidebarOpen && <aside className="hidden w-72 shrink-0 border-r border-border md:block">{threadList}</aside>}
        <main className="relative flex min-w-0 flex-1 flex-col">
          <div className="flex h-14 items-center justify-between border-b border-border px-4 md:px-6">
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold">{isNew ? (corporate ? "Plano Enterprise: fale conosco" : "Novo atendimento") : thread?.subject || "Atendimento"}</h1>
              <p className="truncate text-[11px] text-muted-foreground">
                {corporate
                  ? thread?.state === "escalated" ? "Com a nossa equipe. Resposta em até 1 dia útil." : "Proposta com volume, preço e condições para a sua instituição"
                  : "Histórico sincronizado com sua conta"}
              </p>
            </div>
            <Button variant="ghost" size="icon" className="hidden md:inline-flex" onClick={() => setSidebarOpen((value) => !value)} title="Alternar histórico" aria-label={sidebarOpen ? "Ocultar histórico" : "Mostrar histórico"}>
              <PanelLeftClose className={`h-4 w-4 ${sidebarOpen ? "" : "rotate-180"}`} />
            </Button>
          </div>

          <Conversation className="min-h-0">
            <ConversationContent className="mx-auto w-full max-w-3xl gap-5 px-4 py-8 md:px-8">
              {!onboarding && corporate && savedLead.contact_channel && (
                <section aria-label="Resumo do pedido" className="rounded-2xl border border-primary/20 bg-primary/5 p-5">
                  <h2 className="font-semibold">Resumo do seu pedido Enterprise</h2>
                  <div className="mt-3 text-sm"><MessageResponse>{intakeSummary(savedLead)}</MessageResponse></div>
                  <p className="mt-4 text-sm leading-relaxed">Um atendente entrará em contato em breve. Se você ainda estiver online, o atendimento será por este chat; caso contrário, usaremos a forma de contato cadastrada.</p>
                </section>
              )}
              {!onboarding && (messages.length === 0 ? <ConversationEmptyState title="Novo atendimento" description="Descreva sua dúvida para começar." icon={<LifeBuoy className="h-8 w-8" />} /> : messages.map((message) => (
                <Message from={message.role} key={message.id}>
                  <MessageContent className={message.role === "user" ? "bg-primary text-primary-foreground" : undefined}>
                    {message.parts.map((part, index) => part.type === "text" ? <MessageResponse key={index}>{part.text}</MessageResponse> : null)}
                  </MessageContent>
                </Message>
              )))}
              {showIntake && (
                <EnterpriseIntake lead={lead} busy={status === "submitted"} onAnswer={answer}
                  onReopen={(key) => setAnswers((a) => ({ ...a, [key]: null }))}
                  onRetry={() => void sendForm({ action: "enterprise_intake", answers: lead })} />
              )}
              {status === "submitted" && <Message from="assistant"><MessageContent><Shimmer>{corporate ? "Um instante..." : "Pensando e consultando a central de ajuda..."}</Shimmer></MessageContent></Message>}
              {showContact && (
                <EnterpriseContactForm key={conversationId} lead={savedLead} email={user?.email ?? ""} busy={status === "submitted"}
                  onSubmit={(contact) => void sendForm({ action: "enterprise_contact", contact })} />
              )}
            </ConversationContent>
            <ConversationScrollButton />
          </Conversation>

          {!onboarding && <div className="border-t border-border bg-background p-3 md:p-4">
            <PromptInput onSubmit={send} className="mx-auto max-w-3xl">
              <PromptInputTextarea ref={textareaRef} aria-label="Mensagem para o suporte" placeholder={corporate ? "Tem alguma dúvida? Escreva aqui..." : "Descreva sua dúvida sobre o SlideAI..."} disabled={status === "submitted"} />
              <PromptInputFooter className="justify-end">
                <PromptInputSubmit status={status} disabled={status === "submitted"} />
              </PromptInputFooter>
            </PromptInput>
            <p className="mx-auto mt-2 max-w-3xl text-center text-[10px] text-muted-foreground">Não envie senhas, tokens ou dados completos de pagamento.</p>
          </div>}
        </main>
      </div>
    </div>
  );
}