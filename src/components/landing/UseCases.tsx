import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, BookOpen, Briefcase, Check, FlaskConical, GraduationCap, Megaphone, Palette, Rocket } from "lucide-react";
import { Link } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AutoProgress, AutoToggle } from "@/components/landing/AutoRotateControls";
import { Reveal } from "@/components/landing/Reveal";
import { Screen } from "@/components/landing/Screen";
import { EXAMPLE_SLIDES } from "@/components/landing/screens";
import { useAutoRotate } from "@/components/landing/useAutoRotate";
import { cn } from "@/lib/utils";

/** Tempo de cada tipo na troca automática: dá para ler o título e os três pontos. */
const ROTATE_MS = 6500;

const cases = [
  {
    id: "academic", icon: GraduationCap, label: "Acadêmico",
    title: "TCC, dissertação e seminário",
    desc: "Do problema de pesquisa à conclusão, em uma ordem que a banca acompanha. Em grupo, cada pessoa recebe a própria fala.",
    bullets: ["Falas para até 8 apresentadores", "Gráficos com os números que você informar", "Roteiro em PDF ou Word para ensaiar"],
    link: { to: "/templates/tcc-defesa", label: "Modelo de apresentação de TCC" },
    slides: [EXAMPLE_SLIDES.defesaTcc[2], EXAMPLE_SLIDES.defesaTcc[0]],
  },
  {
    id: "school", icon: BookOpen, label: "Escolar",
    title: "Aulas e trabalhos escolares",
    desc: "Explique o conteúdo com imagens, comparações e perguntas de fixação. Professores e estudantes escolhem quanto texto vai em cada slide.",
    bullets: ["Texto curto, equilibrado ou longo", "Imagens escolhidas para o assunto", "Apresentação direto do navegador"],
    link: { to: "/templates/aula-historia", label: "Modelo de slides para aula" },
    slides: [EXAMPLE_SLIDES.sistemaSolar[2], EXAMPLE_SLIDES.sistemaSolar[0]],
  },
  {
    id: "corporate", icon: Briefcase, label: "Corporativo",
    title: "Relatórios e reuniões",
    desc: "Informe os números do período e leve a reunião para o que importa: o resultado, o motivo e o próximo passo.",
    bullets: ["Barras, linhas e áreas a partir dos seus dados", "PowerPoint editável para a equipe", "Privada até você publicar"],
    link: { to: "/templates/relatorio-trimestral", label: "Modelo de relatório trimestral" },
    slides: [EXAMPLE_SLIDES.resultados[1], EXAMPLE_SLIDES.resultados[0]],
  },
  {
    id: "marketing", icon: Megaphone, label: "Marketing",
    title: "Campanhas e propostas",
    desc: "Organize público, etapas e cronograma em uma história só e mande o link para o cliente abrir no celular.",
    bullets: ["Etapas, funis e linhas do tempo", "Link com prévia no WhatsApp", "Contagem de visualizações"],
    link: { to: "/templates/marketing-lancamento", label: "Modelo de plano de lançamento" },
    slides: [EXAMPLE_SLIDES.lancamento[1], EXAMPLE_SLIDES.lancamento[0]],
  },
  {
    id: "creative", icon: Palette, label: "Criativo",
    title: "Portfólios e projetos autorais",
    desc: "Cores e fontes acompanham o tema. Depois você troca o que quiser no editor e publica no seu portfólio.",
    bullets: ["Paleta escolhida pela IA ou por você", "Portfólio público com endereço próprio", "Imagens e layout trocáveis"],
    link: { to: "/templates/pessoal-portfolio", label: "Modelo de portfólio profissional" },
    slides: [EXAMPLE_SLIDES.portfolio[0]],
  },
  {
    id: "scientific", icon: FlaskConical, label: "Científico",
    title: "Congressos e resultados de pesquisa",
    desc: "Hipótese, método, resultado e limites em leitura direta, com o gráfico no centro do slide.",
    bullets: ["Dados com unidade e fonte", "Diagramas para explicar o método", "Português, inglês ou espanhol"],
    link: { to: "/ajuda/graficos-e-dados", label: "Como usar gráficos e dados nos slides" },
    slides: [EXAMPLE_SLIDES.luz[1], EXAMPLE_SLIDES.luz[0]],
  },
  {
    id: "pitch", icon: Rocket, label: "Pitch de negócios",
    title: "Pitch e plano de negócios",
    desc: "Problema, solução, mercado e pedido em slides objetivos. Os números são seus; a IA organiza a história.",
    bullets: ["Funil e etapas do negócio em diagrama", "Projeções em gráfico", "Falas para ensaiar o pitch"],
    link: { to: "/templates/pitch-startup", label: "Modelo de pitch deck para startup" },
    slides: [EXAMPLE_SLIDES.cafeDoBairro[1], EXAMPLE_SLIDES.cafeDoBairro[0]],
  },
];

export const UseCases = () => {
  const [active, setActive] = useState(cases[0].id);
  const list = useRef<HTMLDivElement>(null);
  const panels = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  // Continua também em telas menores, desde que parte do exemplo esteja visível.
  const auto = useAutoRotate(panels, { margin: "-64px 0px 0px 0px", threshold: 0.15 });
  const next = cases[(cases.findIndex((c) => c.id === active) + 1) % cases.length].id;
  const go = (id: string) => { moved.current = true; setActive(id); };

  // No celular as abas rolam na horizontal: a ativa vem para o centro (só a lista rola, nunca a página).
  useEffect(() => {
    if (!moved.current || !list.current) return;
    const tab = list.current.querySelector<HTMLElement>('[data-state="active"]');
    if (!tab) return;
    list.current.scrollTo({ left: tab.offsetLeft - (list.current.clientWidth - tab.offsetWidth) / 2, behavior: auto.available ? "smooth" : "instant" });
  }, [active, auto.available]);

  return (
    <section id="usos" className="bg-secondary py-12 sm:py-20 lg:py-28">
      <div className="container mx-auto px-5 sm:px-6">
        <div className="flex items-end justify-between gap-4">
          <Reveal className="max-w-3xl">
            <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">Um tipo de apresentação para <span className="mark">cada situação</span></h2>
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted-foreground sm:mt-4 sm:text-lg">
              Escolha o tipo e a estrutura acompanha.<span className="max-sm:hidden"> Os slides abaixo são exemplos montados pelo SlideAI.</span>
            </p>
          </Reveal>
          <AutoToggle auto={auto} what="dos tipos de apresentação" className="hidden sm:inline-flex" />
        </div>

        <Tabs value={active} onValueChange={(v) => { auto.stop(); go(v); }} className="mt-5 sm:mt-8 lg:mt-10" {...auto.guard}>
          <TabsList
            ref={list}
            aria-label="Tipos de apresentação"
            className="tabs-scroll relative -mx-5 flex h-auto justify-start gap-1 overflow-x-auto rounded-none bg-transparent px-5 py-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-wrap lg:px-0 [@media(pointer:coarse)]:h-auto"
          >
            {cases.map((c) => (
              <TabsTrigger
                key={c.id}
                value={c.id}
                className="press relative h-11 shrink-0 gap-2 rounded-xl px-4 text-[15px] font-semibold text-foreground/75 hover:text-foreground data-[state=active]:bg-transparent data-[state=active]:text-primary-foreground data-[state=active]:shadow-none"
              >
                {active === c.id && (
                  <motion.span layoutId="use-case-tab" aria-hidden className="absolute inset-0 rounded-xl bg-primary" transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }} />
                )}
                <c.icon className="relative h-4 w-4" aria-hidden />
                <span className="relative">{c.label}</span>
                {active === c.id && <AutoProgress key={c.id} auto={auto} ms={ROTATE_MS} onDone={() => go(next)} className="inset-x-3 bottom-1.5 bg-primary-foreground" />}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* forceMount: textos e links de todos os tipos ficam no HTML. Os painéis dividem a mesma célula, então a
              altura não muda na troca; as imagens das abas fechadas só baixam quando são a próxima (landing.css). */}
          <div ref={panels} className="mt-4 grid grid-cols-[minmax(0,1fr)] sm:mt-6 lg:mt-8">
          {cases.map((c) => (
            <TabsContent key={c.id} value={c.id} forceMount data-next={(auto.enabled && next === c.id) || undefined} className="tab-panel col-start-1 row-start-1 mt-0 rounded-3xl bg-card p-5 sm:p-8 lg:p-12">
              <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-5 sm:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14">
                <div className="order-2 lg:order-1">
                  <h3 className="font-display text-[1.375rem] font-bold leading-snug sm:text-3xl">{c.title}</h3>
                  <p className="mt-3 text-lg leading-relaxed text-muted-foreground max-sm:hidden">{c.desc}</p>
                  <ul className="mt-3 space-y-2.5 sm:mt-5 sm:space-y-3">
                    {c.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-3 text-base font-medium">
                        <Check className="mt-1 h-4 w-4 shrink-0 text-primary" strokeWidth={3} aria-hidden /> {b}
                      </li>
                    ))}
                  </ul>
                  <Link to={c.link.to} className="mt-3 inline-flex min-h-11 sm:mt-5 items-center gap-1.5 text-[15px] font-semibold text-[hsl(var(--primary-deep))] underline-offset-4 hover:underline">
                    {c.link.label} <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
                <div className={cn("order-1 lg:order-2", c.slides.length > 1 && "pl-[12%] pt-[8%]")}>
                  <div className="relative">
                    {c.slides[1] && (
                      <Screen screen={c.slides[1]} alt="" sizes="(min-width: 1024px) 480px, 80vw" className="absolute -left-[13.6%] -top-[15%] aspect-video w-[78%] rounded-xl shadow-md sm:rounded-2xl" />
                    )}
                    <Screen screen={c.slides[0]} alt={c.slides[0].alt} sizes="(min-width: 1280px) 590px, (min-width: 1024px) 48vw, 84vw" className="aspect-video rounded-xl shadow-lg ring-4 ring-card sm:rounded-2xl" />
                  </div>
                </div>
              </div>
            </TabsContent>
          ))}
          </div>
        </Tabs>

        <div className="mt-3 flex items-center justify-between sm:mt-6 gap-4">
          <Link to="/templates" className="inline-flex min-h-11 items-center gap-1.5 text-base font-semibold text-[hsl(var(--primary-deep))] underline-offset-4 hover:underline">
            Ver todos os modelos <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <AutoToggle auto={auto} what="dos tipos de apresentação" className="sm:hidden" />
        </div>
      </div>
    </section>
  );
};
