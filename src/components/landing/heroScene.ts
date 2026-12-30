// Coreografia do topo no computador, em função da rolagem (0 a 1): as capas
// saem do leque, giram em torno da Zuzu (primeiro as do modelo Original, depois
// as do Estúdio) e viram duas asas. Medidas em larguras de capa; quem aplica é
// useHeroScroll.ts.

export interface Pose { x: number; y: number; z: number; turn: number; tilt: number; scale: number; opacity: number; light: number }

export const COVER_COUNT = 14;
const PER_MODEL = COVER_COUNT / 2;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (p: number, from: number, to: number) => clamp((p - from) / (to - from));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const inOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const outCubic = (t: number) => 1 - (1 - t) ** 3;
/** Passa um pouco do ponto e volta: o bater das asas. */
const flap = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
/** Aparece entre `a` e `b`, some entre `c` e `d`. */
const window4 = (p: number, a: number, b: number, c: number, d: number) => Math.min(seg(p, a, b), 1 - seg(p, c, d));

/** Posição na órbita da capa que está na frente (0 a 6, Original; 7 a 13, Estúdio). */
const frontAt = (p: number) => mix(-1, COVER_COUNT - 0.5, seg(p, 0.15, 0.72));

const RADIUS = 2.05;
const orbit = (index: number, p: number): Pose => {
  const angle = ((index - frontAt(p)) / COVER_COUNT) * Math.PI * 2;
  const depth = Math.cos(angle);
  return {
    x: Math.sin(angle) * RADIUS,
    y: -0.04 + depth * 0.27,
    z: depth * RADIUS - 0.7,
    // Quem passa por trás continua de frente para a pessoa: o título nunca aparece espelhado.
    turn: Math.sin(angle) * 58,
    tilt: Math.sin(angle) * 3,
    scale: 0.94,
    opacity: 1,
    light: mix(0.42, 1, clamp(depth * 0.8 + 0.75)),
  };
};

/**
 * Penas da asa direita, na ordem em que a órbita para: da capa da frente à de
 * trás. Cada capa abre para o lado em que já está, sem cruzar na frente da Zuzu.
 */
const FEATHERS = [
  { x: 0.96, y: 0.1, tilt: 5 }, { x: 1.6, y: 0.4, tilt: 11 }, { x: 2.34, y: 0.2, tilt: 7 }, { x: 1.7, y: -0.17, tilt: -1 },
  { x: 2.32, y: -0.44, tilt: -8 }, { x: 1.62, y: -0.74, tilt: -13 }, { x: 0.98, y: -0.4, tilt: -6 },
];
/** Original abre à direita; Estúdio, no espelho, à esquerda. */
const slotOf = (index: number) => (index < PER_MODEL ? index : COVER_COUNT - 1 - index);
const feather = (index: number): Pose => {
  const side = index < PER_MODEL ? 1 : -1;
  const f = FEATHERS[slotOf(index)];
  return { x: f.x * side, y: f.y, z: (f.x - 0.9) * 0.35 - 0.12, turn: -14 * side, tilt: f.tilt * side, scale: 0.88, opacity: 1, light: 1 };
};

/** Onde a capa está. `fan` é o lugar dela no leque; sem ele, espera escondida atrás da Zuzu. */
export const coverPose = (index: number, p: number, fan?: { x: number; y: number; tilt: number }): Pose => {
  const rest: Pose = fan ? { ...fan, z: 0, turn: 0, scale: 1, opacity: 1, light: 1 } : { x: 0, y: 0.05, z: -0.3, turn: 0, tilt: 0, scale: 0.4, opacity: 0, light: 1 };
  const column = FEATHERS[slotOf(index)].x;
  const leave = inOut(seg(p, 0.04 + (index % 5) * 0.008, 0.21 + (index % 5) * 0.008));
  const open = seg(p, 0.72 + column * 0.012, 0.88 + column * 0.014);
  const spread = open === 0 ? 0 : flap(outCubic(open));
  const a = orbit(index, p);
  const b = feather(index);
  const pose = {} as Pose;
  for (const key of Object.keys(rest) as (keyof Pose)[]) pose[key] = mix(mix(rest[key], a[key], leave), b[key], spread);
  // Sobe em arco ao deixar o leque, em vez de cortar caminho em linha reta.
  pose.y -= Math.sin(leave * Math.PI) * 0.22;
  // As que saem de trás da Zuzu só aparecem já longe do rosto dela.
  pose.opacity = fan ? 1 : seg(leave, 0.6, 0.95);
  return pose;
};

/** O resto da cena. */
export const sceneAt = (p: number) => {
  const orbiting = window4(p, 0.06, 0.2, 0.7, 0.86);
  return {
    /** Título, selo e subtítulo. */
    copy: 1 - seg(p, 0.03, 0.12),
    acts: [window4(p, 0.12, 0.18, 0.4, 0.44), window4(p, 0.45, 0.49, 0.67, 0.71), seg(p, 0.8, 0.88)],
    /** Lista dos tipos e o tipo da capa que está na frente. */
    types: window4(p, 0.12, 0.18, 0.67, 0.71),
    type: ((Math.round(frontAt(p)) % PER_MODEL) + PER_MODEL) % PER_MODEL,
    /** Enquanto as capas giram, a Zuzu sobe, a caixa desce e o campo escurece. */
    orbiting: inOut(orbiting),
    sunset: inOut(seg(p, 0.05, 0.2)),
    dawn: inOut(seg(p, 0.7, 0.9)),
    hop: Math.sin(seg(p, 0.74, 0.88) * Math.PI),
    look: Math.sin(frontAt(p) * 0.9) * orbiting,
    folded: p > 0.07 && p < 0.75,
    bright: p > 0.81,
  };
};
