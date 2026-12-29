// Prévia de um modelo de design no formulário: três slides de exemplo feitos
// pelo mesmo renderizador do editor. Carregada à parte (DesignModelPicker),
// para o formulário abrir sem esperar por ela.
import { memo, useMemo } from "react";
import { SlideRenderer, type SlideData } from "@/components/SlideRenderer";
import { autoFontForContext } from "@/lib/slugify";
import type { CardItem } from "../../../supabase/functions/_shared/deckFields.ts";
import { designMark, identityForType, type DesignModel, type IdentityId } from "../../../supabase/functions/_shared/designModel.ts";
import { studioPalette } from "../../../supabase/functions/_shared/typeIdentity.ts";

interface Sample { title: string; cards: CardItem[]; idea: string }
const SAMPLES: Record<IdentityId, Sample> = {
  academico: { title: "Hábitos de leitura na graduação", cards: [{ label: "Pergunta", icon: "Search" }, { label: "Método", icon: "FileText" }, { label: "Resultado", icon: "BookOpen" }], idea: "O que leva alguém a ler por escolha?" },
  escolar: { title: "Por que o céu é azul?", cards: [{ label: "Luz do Sol", icon: "Sun" }, { label: "Ar", icon: "Wind" }, { label: "Olhos", icon: "Eye" }], idea: "A luz azul se espalha mais no ar" },
  corporativo: { title: "Resultados do trimestre", cards: [{ label: "Cenário", icon: "Compass" }, { label: "Entregas", icon: "Package" }, { label: "Decisões", icon: "Flag" }], idea: "Três decisões para o próximo ciclo" },
  marketing: { title: "Verão na rua", cards: [{ label: "Ideia", icon: "Lightbulb" }, { label: "Canais", icon: "Megaphone" }, { label: "Convite", icon: "Heart" }], idea: "Roupa leve para viver a cidade" },
  criativo: { title: "Cidades que desenhei", cards: [{ label: "Olhar", icon: "Eye" }, { label: "Rabiscar", icon: "Scroll" }, { label: "Pintar", icon: "Palette" }], idea: "Todo desenho começa numa esquina" },
  cientifico: { title: "Luz e crescimento do feijão", cards: [{ label: "Hipótese", icon: "Lightbulb" }, { label: "Medida", icon: "FlaskConical" }, { label: "Conclusão", icon: "Check" }], idea: "Mais luz faz o broto crescer mais?" },
  pitch: { title: "Rota Verde", cards: [{ label: "Problema", icon: "Truck" }, { label: "Solução", icon: "Leaf" }, { label: "Pedido", icon: "Handshake" }], idea: "Entregas de bicicleta no mesmo dia" },
};

/** Slides de exemplo do tipo, com o título digitado (ou um exemplo) na capa. */
function sampleSlides(model: DesignModel, type: string, title: string): SlideData[] {
  const sample = SAMPLES[identityForType(type)];
  const design = { ...designMark(model, type, type), seed: 0 };
  const slide = (position: number, slide_type: string, layout_template: string, content: object) =>
    ({ position, slide_type, layout_template, content: { ...content, design } }) as SlideData;
  return [
    slide(0, "title_slide", "title-only", { headline: title.trim() || sample.title }),
    slide(1, "content", "cards", { headline: "Em três partes", cards: sample.cards }),
    slide(2, "content", "statement", { headline: sample.idea }),
  ];
}

export interface DesignPreviewProps { model: DesignModel; type: string; title: string; themeId: string }

const DesignPreview = memo(function DesignPreview({ model, type, title, themeId }: DesignPreviewProps) {
  const slides = useMemo(() => sampleSlides(model, type, title), [model, type, title]);
  const identity = identityForType(type);
  // Em "de acordo com o tema" as cores saem do assunto; aqui, uma paleta do tipo.
  const palette = useMemo(() => (themeId === "auto" ? studioPalette(identity, undefined, 0) : undefined), [identity, themeId]);
  return (
    <div className="grid gap-1.5 sm:grid-cols-2">
      {slides.map((slide, i) => (
        <div key={i} className={`relative aspect-video overflow-hidden rounded-md ${i ? "hidden sm:block" : "sm:col-span-2"}`}>
          <SlideRenderer slide={slide} themeId={themeId} fontId={autoFontForContext(type, themeId, "", model)} dynamicTheme={palette} index={i} noAnimate />
          {/* Contorno: slide branco sobre cartão branco. */}
          <div className="absolute inset-0 rounded-md ring-1 ring-inset ring-foreground/10" />
        </div>
      ))}
    </div>
  );
});

export default DesignPreview;
