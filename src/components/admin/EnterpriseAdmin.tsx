// Painel do plano Enterprise: pedidos que chegaram pelo "Fale conosco" e os
// contratos. Quem ativa, ajusta e encerra a cota é o banco
// (admin_save_enterprise_contract / admin_end_enterprise_contract), que confere
// se a conta é da equipe; esta tela só envia os dados.
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Building2, FilePlus2, Loader2, MessageSquare, Pencil } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { PLAN_MONTHLY_CREDITS, estimatedDecks } from "@/lib/cakto";
import { LEAD_LABELS, sanitizeLead, type EnterpriseLead } from "../../../supabase/functions/support-chat/enterprise";

export interface EnterpriseConversation {
  id: string; ticket_id: string | null; state: string; subject: string | null; created_at: string; enterprise_lead: unknown;
}
interface Contract {
  id: string; user_id: string; email: string | null; organization: string; monthly_credits: number;
  credits_monthly: number | null; starts_at: string; ends_at: string; status: string; notes: string | null; created_at: string;
}
interface Draft { email: string; organization: string; monthly: string; endsAt: string; notes: string }

const EMPTY: Draft = { email: "", organization: "", monthly: "", endsAt: "", notes: "" };
const fmt = (n: number) => n.toLocaleString("pt-BR");
const day = (iso: string) => new Date(iso).toLocaleDateString("pt-BR");
/** Data local no formato do <input type="date">. */
const toInputDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const STATUS: Record<string, string> = { active: "Vigente", expired: "Vencido", ended: "Encerrado" };
const LEAD_STATE: Record<string, string> = {
  escalated: "Aguardando a equipe", awaiting_user: "Aguardando o cliente", resolved: "Encerrado", closed: "Encerrado",
};

export const EnterpriseAdmin = ({ leads, onOpen }: { leads: EnterpriseConversation[]; onOpen: (id: string) => void }) => {
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<{ value: Draft; editing: boolean } | null>(null);
  const [saving, setSaving] = useState(false);
  const [ending, setEnding] = useState<Contract | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_enterprise_contracts");
    if (error) toast.error("Não foi possível carregar os contratos.");
    setContracts((data as Contract[] | null) ?? []);
    setLoading(false);
  }, []);
  useEffect(() => { void load(); }, [load]);

  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, value: { ...d.value, ...patch } });
  const monthly = Number((draft?.value.monthly ?? "").replace(/\D/g, ""));

  const startFromLead = (lead: EnterpriseLead) => {
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    const email = lead.contact_channel?.match(/[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+/)?.[0] ?? "";
    setDraft({
      editing: false,
      value: { ...EMPTY, email, organization: lead.organization ?? "", endsAt: toInputDate(nextYear) },
    });
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft || saving) return;
    setSaving(true);
    const { data, error } = await supabase.rpc("admin_save_enterprise_contract", {
      _email: draft.value.email.trim(),
      _organization: draft.value.organization.trim(),
      _monthly_credits: monthly,
      // Vale até o fim do dia escolhido, no horário de quem está preenchendo.
      _ends_at: new Date(`${draft.value.endsAt}T23:59:59`).toISOString(),
      _notes: draft.value.notes.trim(),
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    const replaced = (data as { replaced_subscription?: string | null } | null)?.replaced_subscription;
    toast.success(draft.editing ? "Contrato atualizado." : `Contrato ativo: ${fmt(monthly)} créditos liberados.`);
    if (replaced) {
      toast.warning("A conta tinha uma assinatura ativa. Cancele-a na Cakto para ela não renovar.", { duration: 15_000 });
    }
    setDraft(null);
    void load();
  };

  const end = async (contract: Contract) => {
    setEnding(null);
    const { error } = await supabase.rpc("admin_end_enterprise_contract", { _contract_id: contract.id });
    if (error) { toast.error(error.message); return; }
    toast.success("Contrato encerrado.");
    void load();
  };

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="font-display text-lg font-bold">Pedidos</h2>
        {leads.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Os pedidos do "Fale conosco" aparecem aqui, com o resumo da conversa.</p>}
        {leads.map((c) => {
          const lead = sanitizeLead(c.enterprise_lead);
          const fields = (Object.keys(LEAD_LABELS) as (keyof EnterpriseLead)[]).filter((k) => k !== "organization" && lead[k]);
          return (
            <article key={c.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-medium">{lead.organization ?? c.subject ?? "Novo contato"}</h3>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <Badge variant={c.state === "escalated" ? "default" : "outline"}>{LEAD_STATE[c.state] ?? "Em conversa com a IA"}</Badge>
                    {c.ticket_id} · {new Date(c.created_at).toLocaleString("pt-BR")}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => onOpen(c.id)}><MessageSquare className="h-4 w-4" /> Responder</Button>
                  <Button size="sm" onClick={() => startFromLead(lead)}><FilePlus2 className="h-4 w-4" /> Criar contrato</Button>
                </div>
              </div>
              {fields.length > 0 && (
                <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  {fields.map((k) => (
                    <div key={k}><dt className="text-xs text-muted-foreground">{LEAD_LABELS[k]}</dt><dd className="break-words">{lead[k]}</dd></div>
                  ))}
                </dl>
              )}
            </article>
          );
        })}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-lg font-bold">Contratos</h2>
          <Button size="sm" onClick={() => startFromLead({})}><Building2 className="h-4 w-4" /> Novo contrato</Button>
        </div>
        {loading ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : contracts.length === 0
          ? <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhum contrato ainda.</p>
          : contracts.map((c) => (
            <article key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
              <div className="min-w-0">
                <h3 className="flex flex-wrap items-center gap-2 font-medium">
                  {c.organization}<Badge variant={c.status === "active" ? "default" : "outline"}>{STATUS[c.status] ?? c.status}</Badge>
                </h3>
                <p className="break-words text-sm text-muted-foreground">{c.email}</p>
                <p className="mt-1 text-sm">
                  {fmt(c.monthly_credits)} créditos por mês · {day(c.starts_at)} a {day(c.ends_at)}
                  {c.status === "active" && c.credits_monthly !== null && <> · restam {fmt(c.credits_monthly)} neste ciclo</>}
                </p>
                {c.notes && <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{c.notes}</p>}
              </div>
              {c.status !== "ended" && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => setDraft({
                    editing: true,
                    value: { email: c.email ?? "", organization: c.organization, monthly: String(c.monthly_credits), endsAt: toInputDate(new Date(c.ends_at)), notes: c.notes ?? "" },
                  })}><Pencil className="h-4 w-4" /> Ajustar</Button>
                  <Button size="sm" variant="ghost" onClick={() => setEnding(c)}>Encerrar</Button>
                </div>
              )}
            </article>
          ))}
      </section>

      <Dialog open={!!draft} onOpenChange={(open) => { if (!open) setDraft(null); }}>
        <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{draft?.editing ? "Ajustar contrato" : "Novo contrato Enterprise"}</DialogTitle>
            <DialogDescription>
              {draft?.editing
                ? "A diferença de cota entra no ciclo atual. O extrato da conta registra a mudança."
                : "Os créditos do primeiro mês são liberados ao salvar e renovam todo mês até o fim da vigência."}
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <form onSubmit={save} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="ent-email">E-mail da conta no SlideAI</Label>
                <Input id="ent-email" type="email" required readOnly={draft.editing} value={draft.value.email} onChange={(e) => set({ email: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ent-org">Instituição</Label>
                <Input id="ent-org" required maxLength={200} value={draft.value.organization} onChange={(e) => set({ organization: e.target.value })} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ent-credits">Créditos por mês</Label>
                  <Input id="ent-credits" inputMode="numeric" required value={draft.value.monthly} onChange={(e) => set({ monthly: e.target.value.replace(/\D/g, "") })}
                    aria-describedby="ent-credits-hint" />
                  <p id="ent-credits-hint" className="text-xs text-muted-foreground">
                    {monthly > 0 ? `≈ ${fmt(estimatedDecks(monthly))} apresentações por mês` : `Referência: o PRO tem ${fmt(PLAN_MONTHLY_CREDITS.mensal)}`}
                  </p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ent-end">Vigência até</Label>
                  <Input id="ent-end" type="date" required min={toInputDate(new Date())} value={draft.value.endsAt} onChange={(e) => set({ endsAt: e.target.value })} />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ent-notes">Observações internas</Label>
                <Textarea id="ent-notes" rows={3} maxLength={2000} value={draft.value.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Valor acordado, número da proposta, contato financeiro" />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setDraft(null)}>Cancelar</Button>
                <Button type="submit" disabled={saving || monthly < 100}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}{draft.editing ? "Salvar ajuste" : "Ativar contrato"}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!ending} onOpenChange={(open) => { if (!open) setEnding(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Encerrar o contrato agora?</AlertDialogTitle>
            <AlertDialogDescription>
              {ending && <>A conta de <strong className="text-foreground">{ending.organization}</strong> perde a cota mensal na hora, e as apresentações saem do ar, com 30 dias para restaurar. Os créditos permanentes continuam.</>}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Manter contrato</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (ending) void end(ending); }}>Encerrar contrato</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};
