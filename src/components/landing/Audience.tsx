import { useState } from "react";
import { BookOpenCheck, Mic, PencilRuler, Presentation, ScrollText, Sparkles } from "lucide-react";
import { CreateCta } from "@/components/landing/CreateCta";
import { Reveal } from "@/components/landing/Reveal";
import { EXAMPLE_SLIDES, type SlideScreen } from "@/components/landing/screens";
import { Segmented } from "@/components/landing/Segmented";
import { SlideFan } from "@/components/landing/SlideFan";
import { cn } from "@/lib/utils";

const AUDIENCES = [
  {
    id: "estudantes",
    tint: "bg-[hsl(252_100%_96%)]",
    tab: "Eu estudo",
    title: "Para quem estuda",
    lead: "Trabalho, seminário ou TCC: chegue no dia com os slides e o que falar.",
    points: [
      { icon: Sparkles, title: "Comece só com o tema", text: "A IA organiza as ideias e escreve cada slide." },
      { icon: Mic, title: "Divida com o grupo", text: "Cada pessoa recebe a própria fala, em até 8 apresentadores." },
      { icon: ScrollText, title: "Ensaie antes", text: "Baixe o roteiro das falas em PDF ou Word." },
    ],
    cta: "Criar meu trabalho",
    slides: [EXAMPLE_SLIDES.luz[1], EXAMPLE_SLIDES.defesaTcc[3], EXAMPLE_SLIDES.defesaTcc[0]] as [SlideScreen, SlideScreen, SlideScreen],
  },
  {
    id: "professores",
    tint: "bg-[hsl(42_100%_93%)]",
    tab: "Eu ensino",
    title: "Para quem ensina",
    lead: "Diga o assunto e a turma. Você ajusta em vez de diagramar.",
    points: [
      { icon: BookOpenCheck, title: "Do jeito da turma", text: "Informe a série e escolha quanto texto vai em cada slide." },
      { icon: PencilRuler, title: "Mude pedindo", text: "Diga ao assistente de IA: “transforme em linha do tempo”." },
      { icon: Presentation, title: "Leve para a sala", text: "Abra no navegador, baixe em PowerPoint ou envie o QR Code." },
    ],
    cta: "Criar minha aula",
    slides: [EXAMPLE_SLIDES.sistemaSolar[2], EXAMPLE_SLIDES.sistemaSolar[3], EXAMPLE_SLIDES.sistemaSolar[0]] as [SlideScreen, SlideScreen, SlideScreen],
  },
];

/**
 * Reconhecimento rápido: a pessoa se acha em um dos lados e já vê o que ganha.
 * Em telas menores, um lado por vez; no computador, os dois juntos.
 */
export const Audience = () => {
  const [side, setSide] = useState(AUDIENCES[0].id);
  return (
  <section id="para-quem" className="py-12 sm:py-20 lg:py-28">
    <div className="container mx-auto px-5 sm:px-6">
      <Reveal className="max-w-3xl">
        <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">
          Feito para a <span className="mark">sala de aula</span>, dos dois lados
        </h2>
      </Reveal>

      <Segmented label="Você estuda ou ensina?" options={AUDIENCES.map((a) => ({ id: a.id, label: a.tab }))} value={side} onChange={setSide} className="mt-5 lg:hidden" />

      <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5 lg:mt-12 lg:grid-cols-2 lg:gap-6">
        {AUDIENCES.map((a, i) => (
          <Reveal key={a.id} index={i} className={cn("h-full", side === a.id ? "side-in" : "max-lg:hidden")}>
            <article className={cn("lift fan-card flex h-full flex-col overflow-hidden rounded-3xl p-5 sm:p-8 lg:p-10", a.tint)}>
              <SlideFan slides={a.slides} className="max-sm:max-w-[17rem]" />
              <h3 className="mt-4 font-display sm:mt-6 text-2xl font-bold sm:text-3xl">{a.title}</h3>
              <p className="mt-2 text-base leading-relaxed text-foreground/75 sm:text-[17px]">{a.lead}</p>
              <ul className="mb-6 mt-5 space-y-4 sm:mb-7 sm:mt-6 sm:space-y-5">
                {a.points.map((p) => (
                  <li key={p.title} className="flex gap-3.5 sm:gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-primary shadow-sm">
                      <p.icon className="h-5 w-5" aria-hidden />
                    </span>
                    <div>
                      <p className="font-display text-[17px] font-bold leading-snug">{p.title}</p>
                      <p className="mt-0.5 text-[15px] leading-relaxed text-foreground/75">{p.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <CreateCta location={a.id} size="xl" className="mt-auto w-full px-7 sm:w-auto sm:self-start">{a.cta}</CreateCta>
            </article>
          </Reveal>
        ))}
      </div>
    </div>
  </section>
  );
};
