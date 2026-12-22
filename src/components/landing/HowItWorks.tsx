import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CreateCta } from "@/components/landing/CreateCta";
import { Reveal } from "@/components/landing/Reveal";
import { Screen } from "@/components/landing/Screen";
import { APP_SCREENS } from "@/components/landing/screens";

const steps = [
  {
    title: "Escreva o tema",
    desc: "Só o título já basta. Se quiser, descreva o público e o objetivo e escolha o tipo, o idioma e o número de slides.",
    screen: APP_SCREENS.passoTema,
    alt: "Formulário do SlideAI com o tema Sistema Solar, número de slides, tipo e idioma",
  },
  {
    title: "Confira o custo e gere",
    desc: "O total em créditos aparece antes de pagar. A criação leva cerca de um minuto e, se falhar por um problema nosso, os créditos voltam.",
    screen: APP_SCREENS.passoGerando,
    alt: "Tela de criação com as etapas da apresentação: roteiro, visual, conteúdo e diagramas",
  },
  {
    title: "Ajuste e apresente",
    desc: "Troque textos e imagens, peça mudanças ao assistente de IA e apresente por link, em PowerPoint ou em PDF.",
    screen: APP_SCREENS.passoEditor,
    alt: "Editor do SlideAI no celular com um gráfico do diâmetro dos planetas",
  },
];

export const HowItWorks = () => (
  <section id="how" className="py-16 sm:py-20 lg:py-28">
    <div className="container mx-auto px-5 sm:px-6">
      <Reveal className="max-w-2xl">
        <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">Do tema ao slide pronto em três passos</h2>
      </Reveal>

      <ol className="mt-10 grid gap-12 md:grid-cols-3 md:gap-6 lg:mt-14 lg:gap-10">
        {steps.map((step, i) => (
          <li key={step.title}>
            <Reveal index={i}>
              <div className="rounded-3xl bg-secondary px-6 pt-6 sm:px-16 md:px-5 md:pt-5 lg:px-8 lg:pt-8">
                <Screen
                  screen={step.screen}
                  alt={step.alt}
                  sizes="(min-width: 1280px) 330px, (min-width: 768px) 28vw, 80vw"
                  className="aspect-[390/360] rounded-t-2xl bg-card shadow-md md:aspect-[390/440]"
                />
              </div>
              <div className="mt-6 flex gap-4">
                <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary font-display text-base font-extrabold text-primary-foreground">{i + 1}</span>
                <div>
                  <h3 className="font-display text-xl font-bold leading-9">{step.title}</h3>
                  <p className="mt-1 text-base leading-relaxed text-muted-foreground">{step.desc}</p>
                </div>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex flex-col gap-3 sm:flex-row sm:items-center">
        <CreateCta location="como_funciona" size="xl" className="px-7">Criar minha apresentação</CreateCta>
        <Button asChild variant="ghost" size="xl" className="px-6 text-[hsl(var(--primary-deep))]">
          <Link to="/ajuda/como-gerar-apresentacao">Ver o guia completo</Link>
        </Button>
      </div>
    </div>
  </section>
);
