// Estúdio · Científico: caderno de laboratório. Papel milimetrado, régua na
// borda, figura numerada em fonte de máquina, painéis com contorno, lente de
// microscópio nas fotos e cota de medida sobre o número.
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { mixColors, toneOn, type DeckPalette } from "../../../../supabase/functions/_shared/palette.ts";
import { Photo, useLabels } from "../blocks";
import { fontMetrics } from "../fonts";
import { BigNumber, Enter, gap, Ground, photoColumns, Stage, T, Title, u, useDeck, useDraw, useEnter } from "../kit";
import type { FrameProps, Look } from "../look";
import { partNumber } from "../scenes";
import { ClosingBody, ClosingHead, Column, Foot, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "../words";
import { Art, at, Box, shareOf, useScene } from "./parts";

const CELL = 60;
const GRID = Array.from({ length: 31 }, (_, i) => `M${(i + 1) * CELL} 0V1080`).join("") + Array.from({ length: 17 }, (_, i) => `M0 ${(i + 1) * CELL}H1920`).join("");
/** Traços da régua na borda esquerda, um por quadrícula e um maior a cada cinco. */
const RULER = Array.from({ length: 17 }, (_, i) => `M0 ${(i + 1) * CELL}H${(i + 1) % 5 ? 22 : 44}`).join("");
/** Carvão da lousa: o texto escuro do tema, ou um fundo mais fundo no tema escuro. */
const slate = (p: DeckPalette) => (p.dark ? mixColors(p.bg, "#000000", 0.45) : mixColors(p.ink, p.accent, 0.12));

const Grid = ({ over }: { over?: string }) => {
  const { base: p } = useDeck();
  return <Art><path d={GRID} stroke={over ? mixColors(over, "#FFFFFF", 0.09) : mixColors(p.bg, p.accent, p.dark ? 0.16 : 0.13)} strokeWidth={2} fill="none" /></Art>;
};

const Dark = ({ children }: { children: ReactNode }) => {
  const { base } = useDeck();
  const fill = slate(base);
  return <Ground fill={fill} className="relative h-full overflow-hidden"><Grid over={fill} />{children}</Ground>;
};

const polar = (cx: number, cy: number, r: number, turn: number) => `${(cx + r * Math.sin(turn * Math.PI * 2)).toFixed(1)} ${(cy - r * Math.cos(turn * Math.PI * 2)).toFixed(1)}`;

/** Ocular com escala em volta; com `share`, o arco mostra a proporção do número. */
function Lens({ x, y, r, share, children }: { x: number; y: number; r: number; share?: number | null; children?: ReactNode }) {
  const { base: b, p } = useDeck();
  const enter = useEnter();
  const draw = useDraw();
  const ring = r + 34;
  return (
    <>
      <Art>
        <motion.g {...enter(1, "decoration", "fade")} fill="none">
          <circle cx={x} cy={y} r={ring} stroke={mixColors(p.bg, p.ink, 0.22)} strokeWidth={share ? 26 : 3} />
          {!share && Array.from({ length: 72 }, (_, i) => <path key={i} d={`M${polar(x, y, ring, i / 72)}L${polar(x, y, ring + (i % 6 ? 16 : 34), i / 72)}`} stroke={i % 6 ? mixColors(p.bg, p.ink, 0.4) : p.ink} strokeWidth={3} />)}
        </motion.g>
        {!!share && <motion.path d={share > 0.999 ? `M${polar(x, y, ring, 0)}A${ring} ${ring} 0 1 1 ${polar(x, y, ring, 0.9999)}` : `M${polar(x, y, ring, 0)}A${ring} ${ring} 0 ${share > 0.5 ? 1 : 0} 1 ${polar(x, y, ring, share)}`} fill="none" stroke={p.accent} strokeWidth={26} {...draw(2, 1)} />}
        {!children && [0.34, 0.6, 0.86].map((k, i) => <motion.circle key={k} {...enter(2 + i, "decoration", "fade")} cx={x} cy={y} r={r * k} fill={i ? "none" : b.accent2} stroke={i ? p.accent : "none"} strokeWidth={5} strokeDasharray={i === 2 ? "3 20" : undefined} strokeLinecap="round" />)}
        {!children && [[0.12, 0.6, 26], [0.55, 0.6, 18], [0.8, 0.86, 22]].map(([turn, k, size], i) => { const [cx, cy] = polar(x, y, r * k, turn).split(" "); return <motion.circle key={i} {...enter(4 + i, "decoration", "pop")} cx={cx} cy={cy} r={size} fill={i === 1 ? b.accent2 : p.accent} />; })}
      </Art>
      {children && <div className="absolute" style={at([x - r, y - r, r * 2, r * 2])}>{children}</div>}
    </>
  );
}

/** Foto com moldura e régua, como prancha de amostra. */
function Specimen({ children }: { children: ReactNode }) {
  const { p } = useDeck();
  const tick = mixColors(p.bg, p.ink, 0.45);
  const marks = (n: number, line: (k: number, long: boolean) => string) => Array.from({ length: n + 1 }, (_, i) => line((i / n) * 100, i % 5 === 0)).join("");
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateColumns: `${u(34)} minmax(0, 1fr)`, gridTemplateRows: `minmax(0, 1fr) ${u(34)}`, gap: u(8) }}>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full"><path d={marks(20, (k, long) => `M${long ? 0 : 50} ${k}H100`)} stroke={tick} strokeWidth={3} vectorEffect="non-scaling-stroke" /></svg>
      <div className="min-h-0" style={{ border: `${u(4)} solid ${p.ink}` }}>{children}</div>
      <span />
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="h-full w-full"><path d={marks(20, (k, long) => `M${k} 0V${long ? 100 : 50}`)} stroke={tick} strokeWidth={3} vectorEffect="non-scaling-stroke" /></svg>
    </div>
  );
}

/** Curva pontilhada que sobe, com os eixos. */
function Curve() {
  const { base: p } = useDeck();
  const enter = useEnter();
  const dots: [number, number][] = [[396, 911], [732, 862], [1068, 782], [1404, 640], [1740, 424]];
  return (
    <Art>
      <motion.g {...enter(2, "decoration", "fade")}>
        <path d="M120 960H1848" stroke={p.ink} strokeWidth={6} strokeLinecap="round" />
        {dots.map(([x, y], i) => <path key={x} d={`M${x} 960V${y + 26}`} stroke={i % 2 ? p.accent2 : p.accent} strokeWidth={10} strokeLinecap="round" />)}
        <path d="M228 930C624 888 912 828 1140 720S1560 528 1800 396" fill="none" stroke={p.accent} strokeWidth={10} strokeLinecap="round" strokeDasharray="1 27" />
      </motion.g>
      {dots.map(([x, y], i) => <motion.circle key={x} {...enter(3 + i, "decoration", "pop")} cx={x} cy={y} r={14 + i * 7} fill={i % 2 ? p.accent2 : p.accent} />)}
    </Art>
  );
}

/** Etiqueta em fonte de máquina. */
function Tag({ size = 30, children }: { size?: number; children: ReactNode }) {
  const { p } = useDeck();
  return <T as="div" face="mono" size={size} weight={500} order={0} role="kicker" kind="fade" color={p.accentText} style={{ lineHeight: 1.2 }}>{children}</T>;
}

function Eyebrow() {
  const { c } = useDeck();
  const labels = useLabels();
  return c.figure ? <Tag>{`${labels.figure} ${c.figure}`}</Tag> : null;
}

function Cover() {
  const { photo, alt } = useScene();
  const words = (size: number, width = 900) => <Words cover size={size} lines={5} width={width} eyebrow={false} />;
  if (alt) {
    return (
      <Dark>
        <Lens x={1420} y={540} r={photo ? 390 : 380}>{photo && <Photo url={photo.image_url} radius={390} className="h-full" />}</Lens>
        <Box area={[120, 100, 800, 880]} space={36}>{words(108, 760)}</Box>
      </Dark>
    );
  }
  if (photo) {
    return (
      <div className="relative h-full">
        <div className="absolute" style={at([1040, 110, 780, 860])}><Specimen><Photo url={photo.image_url} className="h-full" /></Specimen></div>
        <Box area={[120, 100, 830, 880]} space={36}>{words(110, 800)}</Box>
      </div>
    );
  }
  return <div className="relative h-full"><Curve /><Box area={[120, 90, 1260, 560]} space={34} style={{ justifyContent: "flex-start" }}>{words(120, 1000)}</Box></div>;
}

function Section() {
  const { c, p, photo, alt } = useScene();
  const number = partNumber(c);
  if (alt) {
    return (
      <Dark>
        <Lens x={1440} y={540} r={350}>
          {photo ? <Photo url={photo.image_url} radius={350} className="h-full" />
            : number ? <div className="flex h-full items-center justify-center"><T as="div" face="display" size={320} order={1} kind="pop" style={{ lineHeight: 1 }}>{number}</T></div> : undefined}
        </Lens>
        <Box area={[120, 100, 860, 880]}>{photo && number && <Tag size={64}>{number}</Tag>}<Words size={112} order={1} lead={40} eyebrow={false} /></Box>
      </Dark>
    );
  }
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: photo ? "60fr 40fr" : "1fr" }}>
      <Column>
        <div className="flex items-center" style={{ gap: u(72) }}>
          {number && <Enter order={0} role="mark" kind="pop" className="flex flex-shrink-0 items-center justify-center" style={{ width: u(photo ? 250 : 420), height: u(photo ? 250 : 420), border: `${u(5)} solid ${p.ink}`, background: p.bg }}><T as="div" face="display" size={photo ? 140 : 240} color={p.accentText} style={{ lineHeight: 1 }}>{number}</T></Enter>}
          <div className="flex min-w-0 flex-1 flex-col" style={{ gap: gap(26) }}><Words size={photo ? 88 : 112} lines={5} order={1} lead={40} eyebrow={false} /></div>
        </div>
      </Column>
      {photo && <div className="min-h-0" style={{ padding: `${u(100)} ${u(90)} ${u(80)} 0` }}><Specimen><Photo url={photo.image_url} className="h-full" /></Specimen></div>}
    </div>
  );
}

function Statement() {
  const { p, photo, alt } = useScene();
  if (alt && !photo) {
    return <Dark><Box area={[150, 100, 1500, 880]} space={38} style={{ borderLeft: `${u(12)} dashed ${p.accent}`, padding: `0 0 0 ${u(80)}` }}><Words size={136} lines={5} order={1} lead={42} body={36} eyebrow={false} /></Box></Dark>;
  }
  return (
    <div className="relative h-full">
      {photo && <Lens x={440} y={540} r={300}><Photo url={photo.image_url} radius={300} className="h-full" /></Lens>}
      <Box area={photo ? [900, 150, 900, 780] : [180, 160, 1560, 760]} order={0} fill={p.bg} pad={photo ? 72 : 110} style={{ border: `${u(6)} dashed ${p.accent}` }}><Words size={photo ? 86 : 124} lines={5} order={1} lead={40} body={36} eyebrow={false} /></Box>
    </div>
  );
}

function Quote() {
  const { p, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="relative h-full">
        <Lens x={1440} y={540} r={330}><Photo url={photo.image_url} radius={330} className="h-full" /></Lens>
        <Box area={[120, 90, 860, 900]} space={38}><QuoteMark size={96} color={p.accent} /><QuoteWords size={68} /></Box>
      </div>
    );
  }
  if (alt) return <Dark><Box area={[240, 100, 1440, 880]} space={44} className="items-center" style={{ textAlign: "center" }}><QuoteWords size={86} /></Box></Dark>;
  return (
    <div className="relative h-full">
      <Art><path d="M330 130H190V430M1590 950H1730V650" fill="none" stroke={p.accent} strokeWidth={10} /></Art>
      <Box area={[270, 150, 1380, 780]} space={42}><QuoteMark size={110} color={p.accent2} /><QuoteWords size={82} /></Box>
    </div>
  );
}

function Stat() {
  const { c, p, photo, alt } = useScene();
  const title = statTitle(c);
  if (alt && !photo) {
    return (
      <div className="relative h-full">
        <Lens x={560} y={540} r={330} share={shareOf(c.stat_value)}><Ground fill={p.bg} data-box="" className="flex h-full items-center justify-center" style={{ borderRadius: "50%", padding: u(50), textAlign: "center" }}><BigNumber value={c.stat_value!} size={210} color={p.accentText} style={{ width: "100%" }} /></Ground></Lens>
        <Box area={[1070, 90, 740, 900]}>{title && <Title size={60} lines={3} />}<StatWords size={48} /></Box>
      </div>
    );
  }
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: photo ? "58fr 42fr" : "1fr" }}>
      <Column style={photo ? { gap: gap(28) } : { padding: `${u(80)} ${u(230)}`, gap: gap(28) }}>
        {title && <Title size={60} lines={2} />}
        <div className="flex flex-col" style={{ gap: u(16) }}><Measure /><BigNumber value={c.stat_value!} size={photo ? 220 : 320} /></div>
        <StatWords size={48} />
      </Column>
      {photo && <div className="min-h-0" style={{ padding: `${u(100)} ${u(90)} ${u(80)} 0` }}><Specimen><Photo url={photo.image_url} className="h-full" /></Specimen></div>}
    </div>
  );
}

/** Cota de medida: a linha com setas que diz "deste ponto a este". */
function Measure() {
  const { p, skin } = useDeck();
  const arrow = (flip: boolean) => <svg aria-hidden viewBox="0 0 40 60" style={{ width: u(40), height: u(60), flexShrink: 0, transform: flip ? "scaleX(-1)" : undefined }}><path d="M3 0V60M36 14 10 30 36 46" fill="none" stroke={p.accent} strokeWidth={6} /></svg>;
  return <Enter aria-hidden order={0} role="accent-line" kind="growX" className="flex items-center" style={{ transformOrigin: "left" }}>{arrow(false)}<span className="flex-1" style={{ height: u(skin.stroke + 2), background: p.accent, marginInline: u(-28) }} />{arrow(true)}</Enter>;
}

function Closing() {
  const { c, p, photo, alt } = useScene();
  if (alt && !photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "42fr 58fr" }}>
        <div className="relative min-h-0"><Dark><Column style={{ padding: `${u(84)} ${u(84)}` }}><ClosingHead size={90} /></Column></Dark></div>
        <Column style={{ gap: gap(36) }}><ClosingBody numbered /></Column>
      </div>
    );
  }
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: photo ? "58fr 42fr" : "1fr" }}>
      <Column style={{ gap: gap(34) }}>
        <Words size={photo ? 80 : 104} lines={3} lead={38} eyebrow={false} foot={{ style: c.references?.length ? { borderTop: `${u(3)} dashed ${p.line}`, paddingTop: u(24) } : undefined }} />
      </Column>
      {photo && <div className="min-h-0" style={{ padding: `${u(100)} ${u(90)} ${u(80)} 0` }}><Specimen><Photo url={photo.image_url} className="h-full" /></Specimen></div>}
    </div>
  );
}

function Frame({ place, head, main, photo, bleed, fill }: FrameProps) {
  const { p } = useDeck();
  const body = main && (fill ? <Stage>{main}</Stage> : main);
  const dashed = `${u(3)} dashed ${mixColors(p.bg, p.ink, 0.35)}`;
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photoColumns(left, 44, fill) }}>
        <Column style={{ gridColumn: left ? 2 : 1, gridRow: 1, padding: `${u(76)} ${u(left ? 104 : 60)} ${u(72)} ${u(left ? 60 : 104)}` }}>{head}{body}<Foot /></Column>
        <div className="min-h-0" style={{ gridColumn: left ? 1 : 2, gridRow: 1, padding: bleed ? 0 : `${u(100)} ${u(left ? 20 : 90)} ${u(76)} ${u(left ? 84 : 20)}` }}>
          {bleed ? <div className="h-full" style={{ [left ? "borderRight" : "borderLeft"]: `${u(14)} solid ${p.accent}` }}>{photo}</div> : <Specimen>{photo}</Specimen>}
        </div>
      </div>
    );
  }
  if (place === "beside") {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "36fr 64fr", padding: `${u(84)} ${u(104)}` }}>
        <Column style={{ padding: `0 ${u(56)} 0 0`, borderRight: dashed }}>{head}<Foot /></Column>
        <div data-box={fill ? undefined : ""} className="flex min-h-0 min-w-0 flex-col justify-center" style={{ paddingLeft: u(56), gap: gap(34) }}>{body}</div>
      </div>
    );
  }
  if (place === "center") {
    return (
      <div className="relative h-full">
        <Art><path d="M420 120H300V240M1500 120H1620V240M420 960H300V840M1500 960H1620V840" fill="none" stroke={p.accent} strokeWidth={8} /></Art>
        <Box area={[350, 140, 1220, 800]} className="items-center" style={{ textAlign: "center" }}>{head}{main && <div className="flex flex-col items-center" style={{ gap: gap(28) }}>{main}</div>}<Foot /></Box>
      </div>
    );
  }
  return (
    <div data-box="" className="flex h-full flex-col" style={{ padding: `${u(72)} ${u(104)} ${u(64)}`, gap: gap(fill ? 40 : 34) }}>
      <div className="flex-shrink-0">{head}</div>
      {fill ? body : <Column style={{ padding: 0, flex: 1, height: "auto" }}>{main}</Column>}
      <div className="flex-shrink-0 empty:hidden"><Foot /></div>
    </div>
  );
}

function Backdrop() {
  const { p } = useDeck();
  return <><Grid /><Art><path d={RULER} stroke={mixColors(p.bg, p.ink, 0.4)} strokeWidth={4} /></Art></>;
}

export const cientificoLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    return {
      ...f.faces,
      title: { color: p.ink, weight: f.weight, scale: f.scale, tracking: "-0.015em", leading: f.leading },
      strong: f.strong,
      card: () => toneOn(p.bg, p),
      cardStyle: { border: `${u(4)} solid ${mixColors(p.bg, p.accent, 0.55)}`, borderTop: `${u(14)} solid ${p.accent}` },
      radius: 0, photoRadius: 0, marker: "square", stroke: 5, energy: 1,
    };
  },
  Backdrop, Eyebrow, Frame,
  scenes: { cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing },
};
