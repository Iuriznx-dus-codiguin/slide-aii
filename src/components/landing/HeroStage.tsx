import { Zuzu } from "@/components/landing/Zuzu";
import { HERO_EXAMPLES, type HeroDemoState } from "@/components/landing/useHeroDemo";

const LEAF_SIZES = "(min-width: 1536px) 340px, (min-width: 1024px) 300px, (min-width: 640px) 230px, 41vw";

/**
 * A Zuzu apresentando: os slides se abrem dos dois lados como as penas das asas.
 * Todas as imagens são "lazy", mesmo na primeira tela: com "eager" elas disputam
 * a rede com o CSS e o título (LCP) aparece cerca de 0,3 s depois no celular.
 */
export const HeroStage = ({ demo }: { demo: HeroDemoState }) => (
  <div className="hero-stage">
    <div aria-hidden className="hero-sun" />
    {HERO_EXAMPLES.map((e, ei) => {
      const on = ei === demo.example && demo.open;
      return (ei === 0 || demo.warm) && (
        <ul key={e.tab} className="hero-fan" data-on={on} aria-hidden={!on} aria-label={`Apresentação de exemplo: ${e.theme}`}>
          {e.slides.map((s) => (
            <li key={s.src}>
              <img
                loading="lazy"
                sizes={LEAF_SIZES}
                srcSet={s.srcSet}
                src={s.src}
                width={s.width}
                height={s.height}
                alt={s.alt}
                decoding="async"
              />
            </li>
          ))}
        </ul>
      );
    })}
    {demo.echo && !demo.open && <p key={demo.echo} aria-hidden className="hero-echo font-display">{demo.echo}</p>}
    <Zuzu mood={demo.open ? "apresentando" : "ouvindo"} attentive={demo.writing} className="hero-zuzu" />
  </div>
);
