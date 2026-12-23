import type { CSSProperties, ReactNode } from "react";
import { CreateCta } from "@/components/landing/CreateCta";
import { FeatureList } from "@/components/landing/FeatureList";
import { Reveal } from "@/components/landing/Reveal";
import { Screen } from "@/components/landing/Screen";
import { APP_SCREENS, EXAMPLE_SLIDES } from "@/components/landing/screens";
import { SPEECHES_CREDITS } from "@/lib/cakto";
import { cn } from "@/lib/utils";

const HALF = "(min-width: 1280px) 520px, (min-width: 768px) 42vw, 86vw";

const Copy = ({ title, children, className }: { title: string; children: ReactNode; className?: string }) => (
  <div className={className}>
    <h3 className="font-display text-2xl font-bold leading-snug sm:text-[1.75rem]">{title}</h3>
    <p className="mt-2.5 text-base leading-relaxed text-foreground/75 sm:text-[17px]">{children}</p>
  </div>
);

/** Cartão de recurso: texto em cima e a tela real do produto encostada na base. */
const Feature = ({ title, text, tint, index, children }: { title: string; text: ReactNode; tint: string; index: number; children: ReactNode }) => (
  <Reveal index={index} className="h-full">
    <article className={cn("lift flex h-full flex-col overflow-hidden rounded-3xl", tint)}>
      <Copy title={title} className="p-6 sm:p-8 lg:p-10">{text}</Copy>
      <div className="mt-auto px-6 sm:px-8 lg:px-10">{children}</div>
    </article>
  </Reveal>
);

export const Features = () => (
  <section id="features" className="py-12 sm:py-20 lg:py-28">
    <div className="container mx-auto px-5 sm:px-6">
      <Reveal className="max-w-3xl">
        <h2 className="font-display text-[1.75rem] font-extrabold leading-tight sm:text-4xl lg:text-5xl">Da primeira versão ao dia de apresentar</h2>
        <p className="mt-3 max-w-2xl text-base sm:mt-4 sm:text-lg leading-relaxed text-muted-foreground">
          Tudo abaixo vem em qualquer opção de compra, inclusive no pagamento único.
        </p>
      </Reveal>

      <FeatureList className="mt-6 md:hidden" />

      <div className="mt-10 hidden gap-5 md:grid md:grid-cols-2 lg:mt-14 lg:gap-6">
        <Reveal className="md:col-span-2">
          <article className="lift grid overflow-hidden rounded-3xl bg-[hsl(250_45%_15%)] text-white lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-center">
            <div className="p-6 sm:p-8 lg:py-12 lg:pl-12 lg:pr-6">
              <h3 className="font-display text-2xl font-bold leading-snug sm:text-3xl">Edite sem recomeçar do zero</h3>
              <p className="mt-3 text-base leading-relaxed text-white/80 sm:text-[17px]">
                Texto, imagem, gráfico, layout, animação e ordem dos slides ficam em um editor só. Ele salva sozinho e
                desfaz o que você não gostou.
              </p>
              <p className="mt-3 text-base leading-relaxed text-white/80 sm:text-[17px]">No celular, as mesmas ferramentas ficam ao alcance do polegar.</p>
            </div>
            <div className="px-6 sm:px-8 lg:pl-0 lg:pr-12 lg:pt-12">
              <Screen screen={APP_SCREENS.editorCelular} alt="Editor do SlideAI no celular com o painel de texto do slide aberto" sizes="86vw" className="rise aspect-[390/560] rounded-t-2xl sm:hidden" />
              <Screen screen={APP_SCREENS.editor} alt="Editor do SlideAI no computador: miniaturas à esquerda, slide no centro e painel de texto à direita" sizes="(min-width: 1280px) 780px, (min-width: 1024px) 60vw, 90vw" className="rise hidden aspect-[16/8.6] rounded-t-2xl sm:block" />
            </div>
          </article>
        </Reveal>

        <Feature index={0} tint="bg-secondary" title="Peça a mudança em português"
          text="Escreva o que quer mudar e o assistente de IA altera o slide. São até 10 pedidos por apresentação, sem gastar créditos.">
          <div className="relative pb-8 sm:pb-10">
            <Screen screen={EXAMPLE_SLIDES.sistemaSolar[3]} alt={EXAMPLE_SLIDES.sistemaSolar[3].alt} sizes={HALF} className="aspect-video rounded-2xl shadow-md" />
            <Screen screen={APP_SCREENS.assistente} alt="Conversa com o assistente: o pedido para transformar os tópicos em linha do tempo e a resposta" sizes="(min-width: 768px) 320px, 78vw" className="pop relative -mt-10 ml-auto aspect-[640/350] w-[88%] rounded-2xl bg-card shadow-lg sm:w-[74%] md:w-[88%] lg:w-[72%]" />
          </div>
        </Feature>

        <Feature index={1} tint="bg-[hsl(38_100%_94%)]" title="Cada apresentador com a sua fala"
          text={<>Ative as falas (+{SPEECHES_CREDITS} créditos) e a IA escreve o texto de cada pessoa, slide a slide. Vale para até 8 apresentadores, com roteiro para baixar.</>}>
          <Screen screen={APP_SCREENS.falas} alt="Painel de falas com o texto da apresentadora Ana para o slide do diâmetro dos planetas" sizes="(min-width: 768px) 384px, 86vw" className="rise mx-auto aspect-[768/860] max-w-[25rem] rounded-t-2xl bg-card shadow-lg" />
        </Feature>

        <Reveal className="md:col-span-2">
          <article className="lift grid items-center gap-8 overflow-hidden rounded-3xl bg-[hsl(160_40%_93%)] p-6 sm:p-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-12 lg:p-12">
            <Copy title="Número vira gráfico, processo vira diagrama" className="lg:order-2">
              Informe seus dados e a IA monta barras, linhas e áreas. Ideias em sequência viram funil, fluxo ou linha do
              tempo. Valores e rótulos continuam editáveis.
            </Copy>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:order-1">
              {[EXAMPLE_SLIDES.luz[1], EXAMPLE_SLIDES.cafeDoBairro[1], EXAMPLE_SLIDES.defesaTcc[1], EXAMPLE_SLIDES.resultados[1]].map((s, i) => (
                <div key={s.src} className="pop" style={{ "--pop-index": i } as CSSProperties}>
                  <Screen screen={s} alt={s.alt} sizes="(min-width: 1280px) 340px, (min-width: 1024px) 28vw, 44vw" className="aspect-video rounded-xl shadow-md sm:rounded-2xl" />
                </div>
              ))}
            </div>
          </article>
        </Reveal>

        <Feature index={0} tint="bg-[hsl(38_100%_94%)]" title="Leve para o PowerPoint"
          text="Baixe em PowerPoint com texto editável, em PDF ou em imagens. Exportar não gasta créditos.">
          <Screen screen={APP_SCREENS.exportar} alt="Menu Exportar com PDF, PowerPoint editável, PowerPoint em imagens, PNG e roteiro de falas" sizes={HALF} className="rise aspect-[1040/780] rounded-t-2xl shadow-lg" />
        </Feature>

        <Feature index={1} tint="bg-secondary" title="Um link e ela abre em qualquer tela"
          text="Publique quando quiser e envie por WhatsApp ou QR Code. Você acompanha as visualizações e, até publicar, só você vê.">
          <Screen screen={APP_SCREENS.compartilhar} alt="Menu Compartilhar com copiar link, WhatsApp e QR Code" sizes={HALF} className="rise aspect-[1040/780] rounded-t-2xl shadow-lg" />
        </Feature>
      </div>

      <div className="mt-6 flex flex-col items-start gap-5 sm:mt-12 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-xl font-display text-xl max-sm:hidden font-bold sm:text-2xl">Teste com um tema seu: você configura tudo e vê o custo antes de pagar.</p>
        <CreateCta location="recursos" size="xl" className="w-full px-7 sm:w-auto">Criar minha apresentação</CreateCta>
      </div>
    </div>
  </section>
);
