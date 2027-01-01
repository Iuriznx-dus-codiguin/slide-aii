// Estúdio · Escolar: um livro ilustrado. Céu, colinas e sol nas cenas; no
// conteúdo, página creme com cartões em tons claros e cantos bem redondos.
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { mixColors, toneOn, type DeckPalette } from "../../../../supabase/functions/_shared/palette.ts";
import { Photo, useLabels } from "../blocks";
import { fontMetrics } from "../fonts";
import { BigNumber, Enter, gap, Ground, photoColumns, Stage, T, Title, u, useDeck, useEnter } from "../kit";
import type { FrameProps, Look } from "../look";
import { partNumber } from "../scenes";
import { ClosingBody, ClosingHead, Column, Foot, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "../words";
import { Art, at, Box, useScene, type Area } from "./parts";

const skyOf = (p: DeckPalette) => (p.dark ? mixColors(p.bg, "#4C8DC4", 0.26) : "#CDEBFA");
/** Os três tons claros da página: do destaque, do sol e do céu. */
const pastels = (p: DeckPalette) => [p.surface, mixColors(p.bg, p.accent2, p.dark ? 0.24 : 0.46), skyOf(p)];

function Sun({ x, y, r, rays, order = 1 }: { x: number; y: number; r: number; rays?: boolean; order?: number }) {
  const { base: p } = useDeck();
  const enter = useEnter();
  return (
    <motion.g {...enter(order, "decoration", "fade")}>
      <circle cx={x} cy={y} r={r} fill={p.accent2} />
      {rays && Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8).map((a, i) => (
        <path key={i} d={`M${x + Math.cos(a) * (r + 34)} ${y + Math.sin(a) * (r + 34)}L${x + Math.cos(a) * (r + (i % 2 ? 72 : 96))} ${y + Math.sin(a) * (r + (i % 2 ? 72 : 96))}`} stroke={p.accent2} strokeWidth={14} strokeLinecap="round" />
      ))}
    </motion.g>
  );
}

const Cloud = ({ x, y, k = 1 }: { x: number; y: number; k?: number }) => {
  const { base: p } = useDeck();
  const enter = useEnter();
  return <motion.g {...enter(3, "decoration", "fade")}><path transform={`translate(${x} ${y}) scale(${k})`} d="M36 96a48 48 0 0 1 6-95 66 66 0 0 1 122-14 54 54 0 0 1 68 52 30 30 0 0 1-4 57Z" fill={mixColors(skyOf(p), "#FFFFFF", p.dark ? 0.2 : 0.75)} /></motion.g>;
};

/** A colina de trás começa em 750: texto solto no céu termina antes. */
const HILLS = {
  back: ["M0 850C360 740 760 740 1120 830S1660 890 1920 800V1080H0Z", "M0 800C340 890 700 880 1040 800S1640 740 1920 850V1080H0Z"],
  front: ["M0 950Q720 850 1920 970V1080H0Z", "M0 975Q900 1000 1920 880V1080H0Z"],
};
const greenOf = (p: DeckPalette, layer: "back" | "front") => mixColors(p.accent, skyOf(p), layer === "back" ? 0.46 : 0.2);

function Hill({ layer, shape = 0 }: { layer: "back" | "front"; shape?: number }) {
  const { base: p } = useDeck();
  const enter = useEnter();
  return <motion.path {...enter(layer === "back" ? 1 : 2, "decoration", "rise")} d={HILLS[layer][shape]} fill={greenOf(p, layer)} />;
}

/** Árvores redondas em cima da colina, no lugar da foto. */
function Trees({ x, y }: { x: number; y: number }) {
  const { base: p } = useDeck();
  const enter = useEnter();
  const trunk = mixColors(p.accent, "#000000", 0.45);
  return (
    <motion.g {...enter(3, "decoration", "rise")}>
      {[[0, 0, 1.25], [150, 26, 0.9], [262, 14, 0.7]].map(([dx, dy, k], i) => (
        <g key={i} transform={`translate(${x + dx} ${y + dy}) scale(${k})`}>
          <path d="M0 0V-120M0 -60l34-34" stroke={trunk} strokeWidth={14} strokeLinecap="round" fill="none" />
          <circle cx={0} cy={-190} r={86} fill={i === 1 ? p.accent2 : p.accent} /><circle cx={48} cy={-132} r={50} fill={i === 1 ? p.accent2 : p.accent} />
        </g>
      ))}
    </motion.g>
  );
}

/** Foto redonda com moldura clara. */
function Bubble({ url, x, y, r, frame = 16 }: { url: string | null; x: number; y: number; r: number; frame?: number }) {
  const { p } = useDeck();
  return <Photo url={url} radius={r} style={{ ...at([x - r, y - r, r * 2, r * 2]), border: `${u(frame)} solid ${p.bg}` }} />;
}

/** Sol com um número dentro. */
function Disc({ x, y, r, fill, children }: { x: number; y: number; r: number; fill?: string; children: ReactNode }) {
  const { base } = useDeck();
  return (
    <Ground fill={fill ?? base.accent2} order={1} role="mark" kind="pop" data-box="" className="flex items-center justify-center" style={{ ...at([x - r, y - r, r * 2, r * 2]), borderRadius: "50%", padding: u(r * 0.18), textAlign: "center" }}>{children}</Ground>
  );
}
const Numeral = ({ size, children }: { size: number; children: string }) => <T as="div" face="display" size={size} style={{ lineHeight: 1 }}>{children}</T>;

const Sky = ({ children, fill }: { children: ReactNode; fill?: string }) => {
  const { p } = useDeck();
  return <Ground fill={fill ?? skyOf(p)} className="relative h-full overflow-hidden">{children}</Ground>;
};

function Cover() {
  const { photo, alt } = useScene();
  if (photo) {
    const [x, side]: [number, Area] = alt ? [520, [960, 90, 840, 740]] : [1400, [120, 90, 820, 740]];
    return (
      <Sky>
        <Art><Sun x={alt ? 180 : 1690} y={190} r={130} /><Cloud x={alt ? 1560 : 760} y={90} k={alt ? 0.9 : 0.8} /><Hill layer="back" shape={+alt} /></Art>
        <Bubble url={photo.image_url} x={x} y={540} r={alt ? 380 : 390} />
        <Art><Hill layer="front" shape={+alt} /></Art>
        <Box area={side}><Words cover size={122} width={760} /></Box>
      </Sky>
    );
  }
  if (alt) {
    return (
      <Sky>
        <Art><Sun x={960} y={890} r={250} rays /><Cloud x={150} y={150} /><Cloud x={1540} y={230} k={0.8} /><Hill layer="back" /><Hill layer="front" /></Art>
        <Box area={[260, 80, 1400, 470]} className="items-center" style={{ textAlign: "center" }}><Words cover size={134} lines={3} width={1100} /></Box>
      </Sky>
    );
  }
  return (
    <Sky>
      <Art><Sun x={1560} y={300} r={170} rays /><Cloud x={1180} y={170} k={0.9} /><Hill layer="back" /><Trees x={1300} y={900} /><Hill layer="front" /></Art>
      <Box area={[120, 90, 1000, 655]}><Words cover size={146} width={860} /></Box>
    </Sky>
  );
}

function Section() {
  const { c, p, photo, alt } = useScene();
  const number = partNumber(c);
  const words = <Words size={118} order={1} lead={40} eyebrow={false} />;
  if (alt) {
    return (
      <Sky fill={pastels(p)[1]}>
        {photo ? <Bubble url={photo.image_url} x={1640} y={540} r={590} frame={0} /> : <Art><circle cx={1640} cy={540} r={590} fill={p.accent} />{!number && <Sun x={1500} y={540} r={170} rays />}</Art>}
        {number && (photo
          ? <Disc x={1120} y={850} r={120} fill={p.accent}><Numeral size={96}>{number}</Numeral></Disc>
          : <Ground fill={p.accent} order={1} kind="fade" role="mark" className="flex items-center justify-center" style={at([1160, 290, 640, 500])}><Numeral size={380}>{number}</Numeral></Ground>)}
        <Box area={[120, 110, 860, 860]}>{words}</Box>
      </Sky>
    );
  }
  return (
    <Sky>
      <Art><Cloud x={1600} y={70} k={0.8} />{!photo && !number && <Sun x={400} y={440} r={190} rays />}<Hill layer="back" shape={1} /></Art>
      {photo && <Bubble url={photo.image_url} x={430} y={530} r={330} />}
      {number && (photo ? <Disc x={690} y={250} r={110}><Numeral size={90}>{number}</Numeral></Disc> : <Disc x={410} y={450} r={250}><Numeral size={230}>{number}</Numeral></Disc>)}
      <Art><Hill layer="front" shape={1} /></Art>
      <Box area={[830, 90, 970, 655]}>{words}</Box>
    </Sky>
  );
}

function Statement() {
  const { p, photo, alt } = useScene();
  const [, sun] = pastels(p);
  const area: Area = photo ? [800, 130, 1000, 820] : alt ? [250, 110, 1520, 700] : [150, 110, 1520, 700];
  const fill = photo || !alt ? p.bg : p.accent;
  const tail = photo ? "M830 480 640 600 830 660Z" : alt ? "M1480 780 1640 970 1300 780Z" : "M440 780 280 970 620 780Z";
  return (
    <Sky fill={photo ? undefined : alt ? p.surface : sun}>
      {photo ? <Bubble url={photo.image_url} x={390} y={560} r={300} /> : <Art><Hill layer="back" shape={+alt} /></Art>}
      <Art><path d={tail} fill={fill} stroke={fill} strokeWidth={24} strokeLinejoin="round" /></Art>
      <Box area={area} fill={fill} kind="pop" pad={96} style={{ borderRadius: u(72) }}><Words size={photo ? 104 : 150} lines={5} order={1} lead={42} body={36} /></Box>
    </Sky>
  );
}

function Quote() {
  const { p, photo, alt } = useScene();
  const [, note] = pastels(p);
  if (photo) {
    return (
      <div className="relative h-full">
        <Art><circle cx={1500} cy={540} r={440} fill={note} /></Art>
        <Bubble url={photo.image_url} x={1480} y={540} r={360} frame={0} />
        <Box area={[120, 90, 880, 900]} space={38}><QuoteMark size={120} color={p.accent2} /><QuoteWords size={70} /></Box>
      </div>
    );
  }
  if (alt) {
    return (
      <Sky fill={p.accent}>
        <Art><circle cx={1920} cy={0} r={260} fill={p.accent2} /></Art>
        <Box area={[180, 100, 1500, 880]} space={44}><QuoteWords size={92} /></Box>
      </Sky>
    );
  }
  return (
    <div className="relative h-full">
      <Art><path d="M250 100H1670V820L1530 960H250Z" fill={note} stroke={note} strokeWidth={24} strokeLinejoin="round" /><path d="M1530 960V820H1670Z" fill={mixColors(note, p.ink, 0.18)} stroke={mixColors(note, p.ink, 0.18)} strokeWidth={24} strokeLinejoin="round" /></Art>
      <Ground fill={note} data-box="" className="flex flex-col justify-center" style={{ ...at([340, 150, 1160, 760]), gap: gap(40) }}><QuoteMark size={130} color={p.accent} /><QuoteWords size={76} /></Ground>
    </div>
  );
}

function Stat() {
  const { c, p, photo, alt } = useScene();
  const title = statTitle(c);
  if (photo) {
    return (
      <Sky>
        <Art><Hill layer="back" /></Art>
        <Bubble url={photo.image_url} x={1480} y={520} r={370} />
        <Art><Hill layer="front" /></Art>
        <Box area={[120, 80, 900, 665]}>{title && <Title size={56} lines={2} />}<BigNumber value={c.stat_value!} size={250} /><StatWords /></Box>
      </Sky>
    );
  }
  if (alt) {
    return (
      <Sky>
        <Box area={[200, 60, 1520, 450]} className="items-center" space={12} style={{ textAlign: "center" }}>{title && <Title size={58} lines={2} />}<BigNumber value={c.stat_value!} size={330} style={{ width: "100%" }} /></Box>
        <Art><path d="M0 560Q960 440 1920 560V1080H0Z" fill={p.accent} /></Art>
        <Box area={[260, 580, 1400, 420]} fill={p.accent} className="items-center" style={{ textAlign: "center" }}><StatWords size={50} /></Box>
      </Sky>
    );
  }
  return (
    <div className="relative h-full">
      <Art><Sun x={560} y={540} r={330} rays order={0} /></Art>
      <Disc x={560} y={540} r={330}><BigNumber value={c.stat_value!} size={220} color="inherit" style={{ width: "100%" }} /></Disc>
      <Box area={[1060, 90, 740, 900]}>{title && <Title size={62} lines={3} />}<StatWords size={52} /></Box>
    </div>
  );
}

function Closing() {
  const { c, p, photo, alt } = useScene();
  const labels = useLabels();
  if (alt && !photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "42fr 58fr" }}>
        <Column fill={p.accent} kind="slide" className="overflow-hidden" style={{ padding: `${u(84)} ${u(84)}` }}>
          <Art><circle cx={0} cy={1080} r={300} fill={p.accent2} /></Art>
          <div data-box="" className="relative flex min-h-0 flex-col justify-center" style={{ height: "66%", marginBottom: "auto", gap: gap(28) }}><ClosingHead size={96} /></div>
        </Column>
        <Column style={{ gap: gap(36) }}><ClosingBody /></Column>
      </div>
    );
  }
  // Quem já deu ao slide este mesmo título não precisa dele duas vezes.
  const quiet = !c.references?.length && c.headline?.trim().toLowerCase() !== labels.remember.toLowerCase();
  return (
    <Sky>
      <Art>{photo ? <Sun x={1720} y={150} r={110} /> : <Sun x={1640} y={300} r={140} rays />}<Hill layer="back" />{!photo && <Trees x={1500} y={890} />}</Art>
      {photo && <Bubble url={photo.image_url} x={1510} y={540} r={310} />}
      <Art><Hill layer="front" /></Art>
      <Box area={[110, 90, photo ? 1020 : 1240, 850]} fill={p.bg} pad={72} order={0} style={{ borderRadius: u(64) }}>
        {quiet && <T as="div" face="display" size={36} color={p.accentText} order={1} kind="fade">{labels.remember}</T>}
        <Words size={88} lines={3} order={1} lead={36} eyebrow={false} foot={{ columns: 1 }} />
      </Box>
    </Sky>
  );
}

/** Canto do sol ou nuvem: fica na faixa que o título deixa livre. */
function Corner() {
  const { p, index } = useDeck();
  const enter = useEnter();
  return (
    <Art>
      {index % 2
        ? <motion.path {...enter(2, "decoration", "fade")} d="M1710 0Q1722 118 1812 104 1830 196 1920 188V0Z" fill={skyOf(p)} />
        : <motion.circle {...enter(2, "decoration", "fade")} cx={1920} cy={0} r={150} fill={p.accent2} />}
    </Art>
  );
}

function Frame({ place, head, main, photo, bleed, fill }: FrameProps) {
  const { p, index } = useDeck();
  const pastel = pastels(p)[(index + 2) % 3];
  const foot = <Foot />;
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photoColumns(left, 44, fill) }}>
        <Column style={{ gridColumn: left ? 2 : 1, gridRow: 1, padding: `${u(76)} ${u(left ? 104 : 60)} ${u(76)} ${u(left ? 60 : 104)}` }}>{head}{main && (fill ? <Stage>{main}</Stage> : main)}{foot}</Column>
        <div className="relative min-h-0" style={{ gridColumn: left ? 1 : 2, gridRow: 1 }}>
          <Enter aria-hidden order={0} role="decoration" kind="pop" className="absolute" style={{ background: pastel, borderRadius: u(bleed ? 0 : 90), inset: bleed ? 0 : `${u(60)} ${u(left ? 130 : 40)} ${u(150)} ${u(left ? 40 : 130)}` }} />
          <div className="absolute" style={{ inset: bleed ? `0 ${u(left ? 40 : 0)} 0 ${u(left ? 0 : 40)}` : `${u(120)} ${u(left ? 40 : 100)} ${u(90)} ${u(left ? 100 : 40)}` }}>{photo}</div>
        </div>
      </div>
    );
  }
  if (place === "beside") {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "37fr 63fr" }}>
        <Column fill={pastel} kind="slide" style={{ borderRadius: `0 ${u(80)} ${u(80)} 0`, padding: `${u(76)} ${u(64)} ${u(76)} ${u(104)}` }}>{head}{foot}</Column>
        <div data-box={fill ? undefined : ""} className="flex min-h-0 min-w-0 flex-col justify-center" style={{ padding: `${u(76)} ${u(104)} ${u(76)} ${u(72)}`, gap: gap(34) }}>{fill ? <Stage>{main}</Stage> : main}</div>
      </div>
    );
  }
  if (place === "center") {
    return (
      <Ground fill={pastel} className="relative h-full overflow-hidden">
        <Art><Hill layer="back" shape={index % 2} /></Art>
        <Box area={[230, 80, 1460, 665]} className="items-center" style={{ textAlign: "center" }}>{head}{main && <div className="flex flex-col items-center" style={{ gap: gap(28) }}>{main}</div>}{foot}</Box>
      </Ground>
    );
  }
  return (
    <>
      <Corner />
      <div data-box="" className="relative flex h-full flex-col" style={{ padding: `${u(76)} ${u(104)} ${u(68)}`, gap: gap(fill ? 40 : 34) }}>
        <div className="flex-shrink-0" style={{ paddingRight: u(120) }}>{head}</div>
        {fill ? <Stage>{main}</Stage> : <Column fill={pastel} order={1} style={{ padding: `${u(48)} ${u(72)}`, flex: 1, height: "auto", borderRadius: u(64) }}>{main}</Column>}
        <div className="flex-shrink-0 empty:hidden">{foot}</div>
      </div>
    </>
  );
}

export const escolarLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    const tones = pastels(p).map((c) => toneOn(c, p));
    return {
      ...f.faces, mono: f.faces.body,
      title: { color: p.ink, weight: f.weight, scale: f.scale, tracking: "-0.01em", leading: f.leading },
      strong: f.strong,
      card: (i) => tones[i % 3],
      radius: 48, photoRadius: 56, icon: 2.2, marker: "dot", stroke: 8, energy: 2,
    };
  },
  Backdrop: () => null, Eyebrow: () => null, Frame,
  scenes: { cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing },
};
