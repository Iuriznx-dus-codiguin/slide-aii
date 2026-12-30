// Escolha do modelo de design na geração: o visual atual do SlideAI (Original)
// ou um visual próprio para cada tipo de apresentação (Estúdio). Os dois têm o
// mesmo conteúdo e o mesmo custo; a escolha vai no pedido como `designModel`.
import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { DesignModel } from "../../../supabase/functions/_shared/designModel.ts";

// O mesmo slide sem conteúdo (título, texto, imagem e três cartões) desenhado
// de dois jeitos: só o estilo muda. Não depende do tipo, do título nem do tema.
const ORIGINAL_ART = (
  <>
    <defs>
      <radialGradient id="design-original-a"><stop stopColor="#8B5CF6" stopOpacity=".34" /><stop offset="1" stopColor="#8B5CF6" stopOpacity="0" /></radialGradient>
      <radialGradient id="design-original-b"><stop stopColor="#38BDF8" stopOpacity=".3" /><stop offset="1" stopColor="#38BDF8" stopOpacity="0" /></radialGradient>
      <linearGradient id="design-original-c" x2="1" y2="1"><stop stopColor="#C4B5FD" /><stop offset="1" stopColor="#7C5CF0" /></linearGradient>
    </defs>
    <path fill="#FBFAFF" d="M0 0h320v180H0z" />
    <circle cx="20" cy="10" r="130" fill="url(#design-original-a)" />
    <circle cx="300" cy="176" r="130" fill="url(#design-original-b)" />
    <rect x="22" y="24" width="18" height="3" rx="1.5" fill="#6D4AEB" />
    <rect x="22" y="35" width="118" height="10" rx="5" fill="#4C2FB8" />
    <rect x="22" y="51" width="84" height="10" rx="5" fill="#4C2FB8" />
    <g fill="#A7A1C4">
      <rect x="22" y="73" width="126" height="4" rx="2" />
      <rect x="22" y="82" width="104" height="4" rx="2" />
    </g>
    <rect x="182" y="22" width="116" height="76" rx="10" fill="url(#design-original-c)" />
    <circle cx="270" cy="43" r="8" fill="#fff" fillOpacity=".75" />
    <path d="M194 88l25-32 17 21 13-15 21 26z" fill="#fff" fillOpacity=".55" strokeLinejoin="round" />
    {[22, 117, 212].map((x) => (
      <g key={x}>
        <rect x={x} y="112" width="86" height="48" rx="8" fill="#fff" fillOpacity=".72" stroke="#6D4AEB" strokeOpacity=".22" />
        <circle cx={x + 14} cy="126" r="5" fill="#8B6CF2" />
        <rect x={x + 9} y="138" width="46" height="4" rx="2" fill="#5B4A9E" />
        <rect x={x + 9} y="147" width="62" height="3" rx="1.5" fill="#B9B4D0" />
      </g>
    ))}
  </>
);

const STUDIO_ART = (
  <>
    <path fill="#17265C" d="M0 0h170v112H0z" />
    <path fill="#fff" d="M16 20h134v20H16zM16 47h98v20H16z" />
    <path fill="#8FA2E8" d="M16 82h112v5H16zM16 93h84v5H16z" />
    <path fill="#FFCB2E" d="M170 0h150v112H170z" />
    <circle cx="268" cy="38" r="25" fill="#F04E3E" />
    <path fill="#0F7A6B" d="M170 112l46-66 46 66z" />
    <path fill="#17265C" d="M226 112l42-46 52 46z" />
    <path fill="#F04E3E" d="M0 112h107v68H0z" />
    <path fill="#0F7A6B" d="M107 112h106v68H107z" />
    <path fill="#FFF3D6" d="M213 112h107v68H213z" />
    <g fill="#fff">
      <circle cx="24" cy="131" r="9" />
      <path d="M121 122h18v18h-18zM15 149h62v7H15zM15 162h78v4H15zM121 149h62v7h-62zM121 162h78v4h-78z" />
    </g>
    <path fill="#17265C" d="M237 121l10 19h-20zM227 149h62v7h-62zM227 162h78v4h-78z" />
  </>
);

const MODELS: { id: DesignModel; name: string; tag: string; art: ReactNode }[] = [
  { id: "original", name: "Original", tag: "(padrão)", art: ORIGINAL_ART },
  { id: "studio", name: "Estúdio", tag: "(novo)", art: STUDIO_ART },
];

interface Props {
  value: DesignModel;
  onChange: (model: DesignModel) => void;
}

export function DesignModelPicker({ value, onChange }: Props) {
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-medium leading-none">Modelo de design</legend>
      <div className="grid grid-cols-2 gap-3">
        {MODELS.map(({ id, name, tag, art }) => (
          <label
            key={id}
            className={`relative flex min-w-0 cursor-pointer flex-col gap-2 rounded-xl border-2 p-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring has-[:focus-visible]:ring-offset-2 has-[:focus-visible]:ring-offset-background sm:p-2.5 ${
              value === id ? "border-primary bg-primary/5" : "border-border hover:border-muted-foreground/40"
            }`}
          >
            <input type="radio" name="design-model" value={id} checked={value === id} onChange={() => onChange(id)} className="sr-only" />
            <svg aria-hidden viewBox="0 0 320 180" className="block w-full rounded-md ring-1 ring-foreground/10">{art}</svg>
            <span className="flex min-h-5 items-center gap-2 px-0.5 text-sm">
              <span><span className="font-semibold">{name}</span> <span className="text-muted-foreground">{tag}</span></span>
              {value === id && <Check aria-hidden className="ml-auto h-4 w-4 shrink-0 text-primary" />}
            </span>
          </label>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Muda a aparência da apresentação inteira, sem mudar o custo em créditos.</p>
    </fieldset>
  );
}
