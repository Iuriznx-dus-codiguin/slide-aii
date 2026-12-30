import { Zuzu } from "@/components/landing/Zuzu";
import { HERO_COVERS } from "@/components/landing/screens";

const COVER_SIZES = "(min-width: 1024px) min(24vw, 42vh, 32rem), (min-width: 640px) 230px, 41vw";
/** Capas do leque; as outras entram na órbita, só no computador. */
const FAN_COVERS = 6;

/**
 * A Zuzu apresentando, com as capas abertas dos dois lados como penas. Todas as
 * imagens são "lazy", mesmo na primeira tela: com "eager" elas disputam a rede
 * com o CSS e o título (LCP) aparece cerca de 0,3 s depois no celular.
 */
export const HeroStage = ({ extras, attentive }: { extras: boolean; attentive: boolean }) => (
  <div className="hero-stage">
    <div aria-hidden className="hero-horizon"><div className="hero-sun" /></div>
    <div className="hero-space">
      <ul className="hero-fan" aria-label="Capas de exemplo">
        {HERO_COVERS.slice(0, extras ? undefined : FAN_COVERS).map((c) => (
          <li key={c.src} data-orbit={c.orbit}>
            <img loading="lazy" sizes={COVER_SIZES} srcSet={c.srcSet} src={c.src} width={c.width} height={c.height} alt={c.alt} decoding="async" />
          </li>
        ))}
      </ul>
      <div className="hero-bird"><Zuzu mood="apresentando" attentive={attentive} /></div>
    </div>
  </div>
);
