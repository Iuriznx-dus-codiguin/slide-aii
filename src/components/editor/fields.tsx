// Campos do painel do editor para listas: linhas que se movem e se removem,
// textos com um item por linha e a escolha de ícone.
import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { SCENE_ICONS, type SceneIconName } from "../../../supabase/functions/_shared/sceneIcons.ts";

type RenderRow<T> = (item: T, set: (patch: Partial<T>) => void, name: string, index: number) => ReactNode;

interface RowListProps<T> {
  label: string;
  /** Nome de uma linha nos botões: "cartão" → "Remover cartão 2". */
  unit: string;
  items: T[];
  max: number;
  /** Quantas linhas cabem antes de o botão de adicionar sumir (padrão: `max`). */
  room?: number;
  onChange: (items: T[]) => void;
  create: (n: number) => T;
  /** Campo principal, na mesma linha dos botões. */
  main: RenderRow<T>;
  children?: RenderRow<T>;
}

export function RowList<T extends object>({ label, unit, items, max, room = max, onChange, create, main, children }: RowListProps<T>) {
  const move = (i: number, by: -1 | 1) => {
    const next = [...items];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    onChange(next);
  };
  return (
    <div className="space-y-2" role="group" aria-label={label}>
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium leading-none">{label} ({items.length}/{max})</span>
        <Button size="sm" variant="ghost" className="h-7 px-2" disabled={items.length >= room} aria-label={`Adicionar ${unit}`}
          onClick={() => onChange([...items, create(items.length + 1)])}>
          <Plus className="h-3.5 w-3.5" /> {unit[0].toUpperCase() + unit.slice(1)}
        </Button>
      </div>
      {items.map((item, i) => {
        const name = `${unit} ${i + 1}`;
        const set = (patch: Partial<T>) => onChange(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));
        return (
          <div key={i} className="rounded-lg border border-border p-2 space-y-1.5">
            <div className="flex items-center gap-1">
              {main(item, set, name, i)}
              <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Subir ${name}`} onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp className="h-3 w-3" /></Button>
              <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" aria-label={`Descer ${name}`} onClick={() => move(i, 1)} disabled={i === items.length - 1}><ArrowDown className="h-3 w-3" /></Button>
              <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0 hover:text-destructive" aria-label={`Remover ${name}`} onClick={() => onChange(items.filter((_, k) => k !== i))}><Trash2 className="h-3 w-3" /></Button>
            </div>
            {children?.(item, set, name, i)}
          </div>
        );
      })}
    </div>
  );
}

/**
 * O texto em digitação fica como foi digitado enquanto valer o mesmo que o valor
 * salvo: limpar a cada tecla impedia abrir uma linha nova ou digitar "2,".
 */
function useDraft<T>(value: T, read: (text: string) => T, write: (value: T) => string) {
  const [draft, setDraft] = useState<string | null>(null);
  const saved = write(value);
  return [draft !== null && write(read(draft)) === saved ? draft : saved, setDraft] as const;
}

const readLines = (text: string) => text.split("\n").filter((l) => l.trim());
const writeLines = (lines: string[]) => lines.join("\n");

/** Lista de textos, um por linha. */
export function LinesField({ id, label, rows = 5, value, onChange }: { id: string; label: string; rows?: number; value: string[]; onChange: (lines: string[]) => void }) {
  const [shown, setDraft] = useDraft(value, readLines, writeLines);
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Textarea id={id} value={shown} rows={rows} onChange={(e) => { setDraft(e.target.value); onChange(readLines(e.target.value)); }} />
    </div>
  );
}

/** Número como se escreve aqui: vírgula decimal, ponto de milhar ("1.840", "4,25"). */
function readNumber(text: string): number {
  const s = text.trim();
  const plain = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : /^-?\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, "") : s;
  return Number(plain) || 0;
}
const writeNumber = (n: number) => String(n).replace(".", ",");

export function NumberInput({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  const [shown, setDraft] = useDraft(value, readNumber, writeNumber);
  return (
    <Input className="h-8 w-[4.5rem] shrink-0 px-2 text-base" inputMode="decimal" aria-label={label} value={shown}
      onChange={(e) => { setDraft(e.target.value); onChange(readNumber(e.target.value)); }} />
  );
}

/** Campo de texto com rótulo. */
export function TextField({ id, label, value, onChange, rows, placeholder }: {
  id: string; label: string; value: string | undefined | null; onChange: (value: string) => void; /** Várias linhas. */ rows?: number; placeholder?: string;
}) {
  const props = { id, value: value ?? "", placeholder, onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      {rows ? <Textarea {...props} rows={rows} /> : <Input {...props} />}
    </div>
  );
}

const NONE = "__none__";

export function IconSelect({ label, value, onChange }: { label: string; value?: SceneIconName; onChange: (icon?: SceneIconName) => void }) {
  return (
    <Select value={value ?? NONE} onValueChange={(v) => onChange(v === NONE ? undefined : (v as SceneIconName))}>
      <SelectTrigger className="h-8 text-xs" aria-label={label}><SelectValue placeholder="Ícone" /></SelectTrigger>
      <SelectContent>
        <SelectItem value={NONE}>Sem ícone</SelectItem>
        {SCENE_ICONS.map((ic) => <SelectItem key={ic} value={ic}>{ic}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
