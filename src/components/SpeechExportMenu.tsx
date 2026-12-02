// Exportação do roteiro de falas: escolha de quem (todos ou um apresentador)
// e do formato. Usado no menu Exportar (submenu) e no painel de falas.
import { useState } from "react";
import { Download, FileText, FileType2, Images, Loader2, Printer, FileCode2, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSpeechExport, type SpeechExportSource } from "@/hooks/useSpeechExport";
import type { ScriptFormat } from "@/lib/exportScript";

const FORMATS: { id: ScriptFormat; label: string; hint: string; icon: typeof FileText; needsDeck?: boolean }[] = [
  { id: "pdf", label: "PDF", hint: "Pronto para ler e imprimir", icon: FileText },
  { id: "pdf-slides", label: "PDF com os slides", hint: "Imagem de cada slide + fala", icon: Images, needsDeck: true },
  { id: "docx", label: "Word (.docx)", hint: "Para editar e revisar", icon: FileType2 },
  { id: "md", label: "Markdown (.md)", hint: "Notion, Obsidian, GitHub", icon: FileCode2 },
  { id: "txt", label: "Texto (.txt)", hint: "Teleprompter e celular", icon: ScrollText },
  { id: "print", label: "Imprimir", hint: "Abre a caixa de impressão", icon: Printer },
];

/** Itens do menu: quem + formatos. Fica dentro de um DropdownMenuContent/SubContent. */
export function SpeechExportItems({ presentersNames, canIncludeSlides, disabled, onExport }: {
  presentersNames: string[];
  canIncludeSlides: boolean;
  disabled?: boolean;
  onExport: (format: ScriptFormat, presenter?: string) => void;
}) {
  const [who, setWho] = useState("__all__");
  const names = [...new Set(presentersNames.map((n) => (n ?? "").trim()).filter(Boolean))];
  return (
    <>
      {names.length > 1 && (
        <>
          <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Falas de</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={who} onValueChange={setWho}>
            <DropdownMenuRadioItem value="__all__" onSelect={(e) => e.preventDefault()}>Todos os apresentadores</DropdownMenuRadioItem>
            {names.map((n) => (
              <DropdownMenuRadioItem key={n} value={n} onSelect={(e) => e.preventDefault()}>Só {n}</DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
          <DropdownMenuSeparator />
        </>
      )}
      <DropdownMenuLabel className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">Formato</DropdownMenuLabel>
      {FORMATS.filter((f) => !f.needsDeck || canIncludeSlides).map((f) => (
        <DropdownMenuItem key={f.id} disabled={disabled} onSelect={() => onExport(f.id, who === "__all__" ? undefined : who)} className="gap-2 items-start">
          <f.icon className="h-4 w-4 mt-0.5 shrink-0" aria-hidden />
          <span className="flex flex-col">
            <span>{f.label}</span>
            <span className="text-[11px] text-muted-foreground">{f.hint}</span>
          </span>
        </DropdownMenuItem>
      ))}
    </>
  );
}

/** Botão "Exportar" do painel de falas. */
export function SpeechExportMenu({ getSource, presentersNames, canIncludeSlides, className }: {
  getSource: () => SpeechExportSource | Promise<SpeechExportSource>;
  presentersNames: string[];
  canIncludeSlides: boolean;
  className?: string;
}) {
  const { busy, exportScript } = useSpeechExport(getSource);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="ghost" className={className ?? "h-7 gap-1 px-2 text-[11px]"} disabled={busy} aria-label="Exportar roteiro de falas" title="Exportar roteiro de falas">
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          <span>Exportar</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <SpeechExportItems presentersNames={presentersNames} canIncludeSlides={canIncludeSlides} disabled={busy} onExport={exportScript} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
