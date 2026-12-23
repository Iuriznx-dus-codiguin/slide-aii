import { CircleCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CreateCta } from "@/components/landing/CreateCta";
import { Reveal } from "@/components/landing/Reveal";
import { Screen } from "@/components/landing/Screen";
import { APP_SCREENS } from "@/components/landing/screens";
import { cn } from "@/lib/utils";

const steps = [
  {
    title: "Escreva o tema",
    desc: "Só o título já basta. Se quiser, escolha tipo, idioma e número de slides.",
    screen: APP_SCREENS.passoTema,
    alt: "Formulário do SlideAI com o tema Sistema Solar, número de slides, tipo e idioma",
  },
  {
    title: "Confira o custo e gere",
    desc: "O total aparece antes de pagar, e a criação leva cerca de um minuto.",
    screen: APP_SCREENS.passoGerando,
    alt: "Tela de criação com as etapas da apresentação: roteiro, visual, conteúdo e diagramas",
  },
  {
    title: "Ajuste e apresente",
    desc: "Edite no celular ou no computador e apresente por link, PowerPoint ou PDF.",
    screen: APP_SCREENS.passoEditor,
    /** No recorte baixo do celular, o que interessa é o slide, não a barra. */
    crop: "max-md:object-[50%_78%]",
    alt: "Editor do SlideAI no celular com um gráfico do diâmetro dos planetas",
  },
];

export const HowItWorks = () => (
  <section id="how" className="pb-12 sm:pb-20 lg:pb-28">
    <div className="container mx-auto px-5 sm:px-6">
      <Reveal className="max-w-2xl">
        <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">Do tema ao slide pronto em <span className="mark">três passos</span></h2>
      </Reveal>

      <ol className="mt-6 grid md:mt-10 md:grid-cols-3 md:gap-6 lg:mt-14 lg:gap-10">
        {steps.map((step, i) => (
          <li key={step.title}>
            {/* Celular: linha do tempo, com os três passos quase em uma tela. A partir de md: colunas. */}
            <Reveal index={i} className="max-md:grid max-md:grid-cols-[2.5rem_minmax(0,1fr)] max-md:gap-x-4">
              <div aria-hidden className="flex items-center gap-2 max-md:row-span-2 max-md:flex-col max-md:pb-2 md:mb-5 md:gap-4">
                <span className="step-badge flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary font-display text-lg md:h-12 md:w-12 md:rounded-2xl md:text-xl font-extrabold text-primary-foreground">{i + 1}</span>
                <span className={cn("step-line flex-1 rounded-full bg-primary/15 max-md:w-1 md:h-1", i === steps.length - 1 && "max-md:hidden")} />
                {i === steps.length - 1 && <CircleCheck className="step-badge hidden h-8 w-8 shrink-0 md:block text-primary" strokeWidth={2.25} />}
              </div>
              <div className="group overflow-hidden rounded-2xl bg-secondary px-4 pt-4 max-md:order-last max-md:mb-7 max-md:mt-3 md:rounded-3xl md:px-5 md:pt-5 lg:px-8 lg:pt-8">
                <Screen
                  screen={step.screen}
                  alt={step.alt}
                  imgClassName={step.crop}
                  sizes="(min-width: 1280px) 330px, (min-width: 768px) 28vw, 80vw"
                  className="rise aspect-[390/200] rounded-t-xl md:rounded-t-2xl bg-card shadow-md md:aspect-[390/440]"
                />
              </div>
              <div className="max-md:pt-1.5 md:mt-6">
                <h3 className="font-display text-xl font-bold sm:text-2xl">{step.title}</h3>
                <p className="mt-1 text-base leading-relaxed text-muted-foreground md:mt-2">{step.desc}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>

      <div className="flex flex-col md:mt-12 gap-3 sm:flex-row sm:items-center">
        <CreateCta location="como_funciona" size="xl" className="px-7">Criar minha apresentação</CreateCta>
        <Button asChild variant="ghost" size="xl" className="px-6 text-[hsl(var(--primary-deep))]">
          <Link to="/ajuda/como-gerar-apresentacao">Ver o guia completo</Link>
        </Button>
      </div>
    </div>
  </section>
);
