import { ChartColumn, Download, Link2, MessageSquareText, Mic, PencilLine } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Screen } from "@/components/landing/Screen";
import { APP_SCREENS, EXAMPLE_SLIDES } from "@/components/landing/screens";
import { SPEECHES_CREDITS } from "@/lib/cakto";
import { cn } from "@/lib/utils";

const ITEMS = [
  {
    icon: PencilLine, title: "Edite sem recomeçar",
    text: "Texto, imagem, layout e ordem dos slides em um editor só, que salva sozinho.",
    screen: APP_SCREENS.editorCelular, alt: "Editor do SlideAI no celular com o painel de texto do slide aberto", frame: "aspect-[390/400]",
  },
  {
    icon: MessageSquareText, title: "Peça mudanças à IA",
    text: "Escreva o que quer mudar. São até 10 pedidos por apresentação, sem gastar créditos.",
    screen: APP_SCREENS.assistente, alt: "Conversa com o assistente: o pedido para transformar os tópicos em linha do tempo e a resposta", frame: "aspect-[640/350]",
  },
  {
    icon: Mic, title: "Uma fala para cada pessoa",
    text: `A IA escreve o que cada um diz, para até 8 apresentadores (+${SPEECHES_CREDITS} créditos).`,
    screen: APP_SCREENS.falas, alt: "Painel de falas com o texto da apresentadora Ana para o slide do diâmetro dos planetas", frame: "aspect-[768/700]",
  },
  {
    icon: ChartColumn, title: "Gráficos e diagramas",
    text: "Seus dados viram barras, linhas e áreas; suas ideias, funil, fluxo ou linha do tempo.",
    screen: EXAMPLE_SLIDES.resultados[1], alt: EXAMPLE_SLIDES.resultados[1].alt, frame: "aspect-video",
  },
  {
    icon: Download, title: "Baixe em PowerPoint ou PDF",
    text: "O texto continua editável no PowerPoint. Exportar não gasta créditos.",
    screen: APP_SCREENS.exportar, alt: "Menu Exportar com PDF, PowerPoint editável, PowerPoint em imagens, PNG e roteiro de falas", frame: "aspect-[1040/780]",
  },
  {
    icon: Link2, title: "Compartilhe por link",
    text: "Envie por WhatsApp ou QR Code e acompanhe as visualizações.",
    screen: APP_SCREENS.compartilhar, alt: "Menu Compartilhar com copiar link, WhatsApp e QR Code", frame: "aspect-[1040/780]",
  },
];

/** Recursos no celular: os seis à vista de uma vez, e a tela de cada um a um toque. */
export const FeatureList = ({ className }: { className?: string }) => (
  <Accordion type="single" collapsible defaultValue={ITEMS[0].title} className={cn("space-y-2.5", className)}>
    {ITEMS.map((f) => (
      <AccordionItem key={f.title} value={f.title} className="overflow-hidden rounded-2xl border border-border bg-card data-[state=open]:border-primary/30 data-[state=open]:bg-[hsl(252_100%_98%)]">
        <AccordionTrigger className="min-h-16 gap-3 px-4 py-2.5 text-left font-display text-[17px] font-bold leading-snug hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&>svg]:h-5 [&>svg]:w-5 [&>svg]:text-primary">
          <span className="flex flex-1 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><f.icon className="h-5 w-5" aria-hidden /></span>
            {f.title}
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-4 pb-4 text-base leading-relaxed text-foreground/75">
          <p>{f.text}</p>
          <Screen screen={f.screen} alt={f.alt} sizes="84vw" className={cn("mt-3 rounded-xl ring-1 ring-black/5", f.frame)} />
        </AccordionContent>
      </AccordionItem>
    ))}
  </Accordion>
);
