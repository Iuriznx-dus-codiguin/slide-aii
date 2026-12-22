import { Link } from "react-router-dom";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { FAQ_GROUPS } from "@/components/landing/faqContent";

export const FAQ = () => (
  <section id="faq" className="py-16 sm:py-20 lg:py-28">
    <div className="container mx-auto grid gap-10 px-5 sm:px-6 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-16">
      <div className="lg:sticky lg:top-28 lg:self-start">
        <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">Perguntas frequentes</h2>
        <p className="mt-4 max-w-md text-lg leading-relaxed text-muted-foreground">Não achou a sua? A Central de Ajuda tem guias passo a passo e o contato do suporte.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild variant="outline" size="lg" className="px-5"><Link to="/ajuda">Central de Ajuda</Link></Button>
          <Button asChild variant="ghost" size="lg" className="px-5"><Link to="/contato">Falar com a equipe</Link></Button>
        </div>
      </div>

      <Accordion type="single" collapsible className="faq space-y-10">
        {FAQ_GROUPS.map((group) => (
          <div key={group.title}>
            <h3 className="font-display text-lg font-bold text-[hsl(var(--primary-deep))]">{group.title}</h3>
            <div className="mt-2">
              {group.items.map((f) => (
                <AccordionItem key={f.q} value={f.q} className="border-border">
                  <AccordionTrigger className="min-h-14 gap-4 rounded-lg py-4 text-left text-[17px] font-semibold leading-snug hover:text-[hsl(var(--primary-deep))] hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&>svg]:h-5 [&>svg]:w-5 [&>svg]:text-primary">
                    {f.q}
                  </AccordionTrigger>
                  {/* forceMount: as respostas ficam no HTML (fechadas por landing.css) para buscadores e leitores sem JavaScript. */}
                  <AccordionContent forceMount className="max-w-[42rem] pb-6 pr-6 text-base leading-relaxed text-muted-foreground">
                    {f.a}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </div>
          </div>
        ))}
      </Accordion>
    </div>
  </section>
);
