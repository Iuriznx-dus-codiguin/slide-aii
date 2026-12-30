// Estúdio · Criativo: ateliê. Papel, título em itálico levemente torto,
// desenho de um traço só, blocos chapados e foto colada como impressão.
import { motion } from "framer-motion";
import { mixColors, toneOn, type DeckPalette } from "../../../../supabase/functions/_shared/palette.ts";
import { Photo } from "../blocks";
import { fontMetrics } from "../fonts";
import { BigNumber, Enter, gap, Ground, photoColumns, Stage, T, Title, u, useDeck, useDraw, useEnter, volumeOf } from "../kit";
import type { FrameProps, Look } from "../look";
import { partNumber } from "../scenes";
import { ClosingBody, ClosingHead, Column, CoverLead, Foot, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "../words";
import { Art, at, Box, loudOn, useScene, type Area } from "./parts";

const TILT = -3;
const blockOf = (p: DeckPalette, index: number) => [p.accent2, p.surface, p.accent][index % 3];
const paperOf = (p: DeckPalette) => mixColors(p.bg, "#FFFFFF", p.dark ? 0.9 : 0.7);

/** Laços, arco, zigue-zague e degraus sem tirar o lápis do papel. */
const LINE = "M-20 930H150C330 930 420 800 330 742C240 690 180 800 250 868C300 918 400 930 470 930C640 930 720 800 630 742C540 690 480 800 550 868C600 918 700 930 760 930A130 130 0 0 1 1020 930L1080 760 1140 930 1200 760 1260 930H1330V845H1415V760H1500V675H1590C1700 675 1690 930 1800 930H1940";
/** Só os laços, para o canto do slide. */
const LOOP = "M1764 108C1846 108 1880 46 1838 24C1798 6 1776 58 1810 86C1838 106 1880 108 1940 108";

function Doodle({ color, y = 0 }: { color: string; y?: number }) {
  const draw = useDraw();
  return <motion.path d={LINE} transform={y ? `translate(0 ${y})` : undefined} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" {...draw(2, 1.6)} />;
}

const Dot = ({ x, y, r, fill }: { x: number; y: number; r: number; fill: string }) => {
  const enter = useEnter();
  return <motion.circle {...enter(1, "decoration", "pop")} cx={x} cy={y} r={r} fill={fill} style={{ transformOrigin: `${x}px ${y}px` }} />;
};

/** Foto como impressão colada: borda de papel, torta, sobre um bloco chapado. */
function Print({ area: [x, y, w, h], url, tilt = 1.6, fill }: { area: Area; url: string | null; tilt?: number; fill?: string }) {
  const { base: p } = useDeck();
  return (
    <>
      <Enter aria-hidden order={0} role="decoration" kind="fade" style={{ ...at([x + (tilt > 0 ? 34 : -34), y + 34, w, h]), background: fill ?? p.accent2, rotate: -tilt }} />
      <div style={{ ...at([x, y, w, h]), transform: `rotate(${tilt}deg)` }}><Photo url={url} className="h-full" style={{ border: `${u(20)} solid ${paperOf(p)}` }} /></div>
    </>
  );
}

const Tilted = { rotate: TILT, transformOrigin: "left center" } as const;

function Cover() {
  const { p, base, photo, alt } = useScene();
  if (alt && photo) {
    const fill = p.accent;
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "50fr 50fr" }}>
        <Photo url={photo.image_url} className="h-full" />
        <Ground fill={fill} order={0} kind="slide" className="relative overflow-hidden">
          <svg aria-hidden viewBox="0 0 960 1080" className="absolute inset-0 h-full w-full"><Dot x={960} y={0} r={250} fill={loudOn(fill, base.surface, base.bg)} /></svg>
          <Box area={[84, 250, 800, 746]} style={{ justifyContent: "flex-end" }}><Words cover size={130} lines={5} /></Box>
        </Ground>
      </div>
    );
  }
  if (alt) {
    return (
      <Ground fill={p.accent} className="relative h-full overflow-hidden">
        <Art><Dot x={1610} y={280} r={230} fill={loudOn(p.accent, base.surface, base.bg)} /><Doodle color={mixColors(p.accent, base.bg, 0.85)} y={60} /></Art>
        <Box area={[96, 76, 1220, 610]} style={{ justifyContent: "flex-start" }}><Words cover size={172} lines={3} width={1100} /></Box>
      </Ground>
    );
  }
  return (
    <div className="relative h-full overflow-hidden">
      {photo ? <Print area={[1090, 130, 690, 800]} url={photo.image_url} /> : <Art><Dot x={1596} y={330} r={180} fill={p.accent2} /><Doodle color={p.ink} y={60} /></Art>}
      <Box area={photo ? [96, 120, 860, 840] : [96, 130, 1200, 560]} space={36}>
        <Title as="h1" size={photo ? 146 : 196} lines={photo ? 5 : 3} style={Tilted} />
        <CoverLead size={40} order={2} style={{ maxWidth: u(980) }} />
      </Box>
    </div>
  );
}

const Numeral = ({ size, children, color }: { size: number; children: string; color?: string }) => <T as="div" face="display" size={size} color={color} order={1} kind="pop" role="mark" style={{ lineHeight: 0.8, fontStyle: "italic", letterSpacing: "-0.04em" }}>{children}</T>;

function Section() {
  const { c, p, base, photo, alt } = useScene();
  const number = partNumber(c);
  if (alt) {
    return (
      <div className="relative h-full overflow-hidden">
        {photo ? <Print area={[120, 130, 780, 800]} url={photo.image_url} tilt={-1.6} fill={p.surface} /> : <Art><Dot x={470} y={540} r={350} fill={p.accent2} /></Art>}
        {number && <Ground fill={p.accent2} order={photo ? 2 : undefined} kind="pop" data-box="" className="flex items-center justify-center" style={{ ...at(photo ? [790, 110, 230, 230] : [150, 220, 640, 640]), borderRadius: "50%" }}><Numeral size={photo ? 130 : 370}>{number}</Numeral></Ground>}
        <Box area={[1060, 100, 750, 880]}><Words size={124} order={2} lead={40} /></Box>
      </div>
    );
  }
  return (
    <Ground fill={p.accent} className="relative h-full overflow-hidden">
      {photo ? <Print area={[1090, 130, 690, 800]} url={photo.image_url} fill={base.surface} />
        : number ? <div data-bleed="" style={{ ...at([1120, 300, 760, 700]), textAlign: "right" }}><Numeral size={800} color={loudOn(p.accent, base.surface, base.bg)}>{number}</Numeral></div>
        : <Art><Dot x={1580} y={760} r={420} fill={loudOn(p.accent, base.surface, base.bg)} /></Art>}
      <Box area={[96, 110, photo ? 860 : 1040, 860]} style={{ justifyContent: photo ? "center" : "flex-start" }}>{photo && number && <Numeral size={190}>{number}</Numeral>}<Words size={photo ? 128 : 150} order={2} lead={42} /></Box>
    </Ground>
  );
}

function Statement() {
  const { p, base, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="relative h-full overflow-hidden">
        <Print area={[120, 130, 740, 800]} url={photo.image_url} tilt={-1.6} fill={p.accent} />
        <Box area={[1010, 90, 810, 900]}><Words size={118} lines={6} order={1} lead={40} body={34} /></Box>
      </div>
    );
  }
  const fill = alt ? p.surface : p.accent2;
  return (
    <Ground fill={fill} className="relative h-full overflow-hidden">
      <Art>{alt ? <Dot x={1920} y={1080} r={330} fill={loudOn(fill, base.accent, base.ink)} /> : <Doodle color={toneOn(fill, base).ink} y={90} />}</Art>
      <Box area={alt ? [96, 90, 1420, 900] : [96, 60, 1660, 670]}><Words size={176} lines={5} order={1} lead={44} body={38} width={1180} /></Box>
    </Ground>
  );
}

function Quote() {
  const { p, base, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="relative h-full overflow-hidden">
        <Print area={[1130, 140, 660, 780]} url={photo.image_url} fill={p.surface} />
        <Box area={[96, 80, 900, 920]} space={38}><QuoteMark size={120} color={p.accent2} /><QuoteWords size={76} /></Box>
      </div>
    );
  }
  if (alt) {
    return (
      <Ground fill={p.accent} className="relative h-full overflow-hidden">
        <Art><Dot x={0} y={1080} r={300} fill={loudOn(p.accent, base.surface, base.bg)} /></Art>
        <Box area={[360, 80, 1400, 920]} space={44}><QuoteWords size={100} /></Box>
      </Ground>
    );
  }
  return (
    <div className="relative h-full overflow-hidden">
      <Art><Dot x={400} y={400} r={250} fill={p.accent2} /></Art>
      <div className="flex items-center justify-center" style={at([220, 260, 360, 280])}><QuoteMark size={230} color={loudOn(p.accent2, base.bg, base.ink)} /></div>
      <Box area={[760, 80, 1040, 920]} space={44}><QuoteWords size={88} /></Box>
    </div>
  );
}

function Stat() {
  const { c, p, base, photo, alt } = useScene();
  const title = statTitle(c);
  if (photo) {
    return (
      <div className="relative h-full overflow-hidden">
        <Print area={[1130, 140, 660, 780]} url={photo.image_url} fill={p.accent} />
        <Box area={[96, 80, 900, 920]}>{title && <Title size={60} lines={2} />}<BigNumber value={c.stat_value!} size={280} style={{ fontStyle: "italic" }} /><StatWords size={48} /></Box>
      </div>
    );
  }
  const number = (size: number) => <BigNumber value={c.stat_value!} size={size} color="inherit" style={{ width: "100%", fontStyle: "italic" }} />;
  if (alt) {
    return (
      <Ground fill={p.surface} className="relative h-full overflow-hidden">
        <Art><Doodle color={toneOn(p.surface, base).ink} y={100} /></Art>
        <Box area={[96, 60, 920, 680]}>{title && <Title size={66} lines={2} />}{number(400)}</Box>
        <Box area={[1130, 60, 694, 680]} order={1}><StatWords size={56} /></Box>
      </Ground>
    );
  }
  return (
    <div className="relative h-full overflow-hidden">
      <Ground fill={p.accent2} order={0} kind="pop" data-box="" className="flex items-center justify-center" style={{ ...at([110, 130, 820, 820]), borderRadius: "50%", padding: u(90), textAlign: "center" }}>{number(330)}</Ground>
      <Box area={[1040, 80, 770, 920]}>{title && <Title size={76} lines={3} />}<StatWords size={52} /></Box>
    </div>
  );
}

function Closing() {
  const { c, p, base, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="relative h-full overflow-hidden">
        <Print area={[1130, 140, 660, 780]} url={photo.image_url} fill={p.surface} />
        <Box area={[96, 70, 910, 940]}><Words size={110} lines={4} order={1} lead={38} foot={{ columns: 1 }} /></Box>
      </div>
    );
  }
  const more = !!c.body_text || !!c.bullets?.length || !!c.references?.length || !!c.aside || !!c.source;
  if (alt) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: more ? "44fr 56fr" : "1fr" }}>
        <Ground fill={p.accent} order={0} kind="slide" className="relative min-w-0 overflow-hidden">
          <svg aria-hidden viewBox="0 0 840 1080" preserveAspectRatio="xMinYMax slice" className="absolute inset-0 h-full w-full"><Dot x={0} y={1080} r={260} fill={loudOn(p.accent, base.surface, base.bg)} /></svg>
          <div data-box="" className="relative flex h-full flex-col" style={{ padding: `${u(96)} ${u(84)} ${u(300)}`, gap: gap(30) }}><ClosingHead size={128} /></div>
        </Ground>
        {more && <Column style={{ gap: gap(36) }}><ClosingBody /></Column>}
      </div>
    );
  }
  // O traço só entra quando sobra lugar para ele.
  const room = volumeOf(c) <= 60 && !c.references?.length;
  return (
    <div className="relative h-full overflow-hidden">
      <Art>{room ? <Doodle color={p.ink} y={100} /> : <Dot x={1920} y={0} r={230} fill={p.accent2} />}</Art>
      <Box area={[96, 110, more ? 800 : 1500, room ? 620 : 890]} space={38}><Title size={more ? 136 : 180} lines={5} style={Tilted} /><CoverSub /></Box>
      {more && <Box area={[1010, 60, 800, room ? 690 : 960]} space={34}><ClosingBody /></Box>}
    </div>
  );
}
const CoverSub = () => { const { c } = useDeck(); return c.subtitle ? <CoverLead size={40} order={2} /> : null; };

/** Um desenho diferente no canto a cada slide, na faixa livre ao lado do título. */
function Corner() {
  const { p, index } = useDeck();
  const draw = useDraw();
  return (
    <Art>
      {index % 3 === 0 ? <Dot x={1920} y={0} r={132} fill={p.accent2} />
        : index % 3 === 1 ? <motion.path d={LOOP} fill="none" stroke={p.ink} strokeWidth={8} strokeLinecap="round" {...draw(1, 1.1)} />
        : <><rect x={1822} y={0} width={98} height={98} fill={p.surface} /><Dot x={1822} y={49} r={49} fill={p.accent} /></>}
    </Art>
  );
}

function Frame({ place, head, main, photo, bleed, fill }: FrameProps) {
  const { p, base, index } = useDeck();
  const block = blockOf(p, index);
  const body = main && (fill ? <Stage>{main}</Stage> : main);
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    const tilt = left ? -1.6 : 1.6;
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photoColumns(left, 46, fill) }}>
        <Column style={{ gridColumn: left ? 2 : 1, gridRow: 1, padding: `${u(76)} ${u(left ? 96 : 72)} ${u(72)} ${u(left ? 72 : 96)}` }}>{head}{body}<Foot /></Column>
        <div className="relative min-h-0" style={{ gridColumn: left ? 1 : 2, gridRow: 1 }}>
          {bleed ? (
            <div className="flex h-full" style={{ flexDirection: left ? "row" : "row-reverse" }}>
              <div className="min-w-0 flex-1">{photo}</div>
              <Enter aria-hidden order={0} role="decoration" kind="growY" style={{ width: u(56), background: block, transformOrigin: "top" }} />
            </div>
          ) : (
            <>
              <Enter aria-hidden order={0} role="decoration" kind="fade" className="absolute" style={{ inset: `${u(150)} ${u(left ? 60 : 50)} ${u(76)} ${u(left ? 60 : 90)}`, background: block, rotate: -tilt }} />
              <div className="absolute" style={{ inset: `${u(110)} ${u(left ? 50 : 96)} ${u(120)} ${u(left ? 96 : 50)}`, transform: `rotate(${tilt}deg)`, background: paperOf(base), padding: u(20) }}>{photo}</div>
            </>
          )}
        </div>
      </div>
    );
  }
  if (place === "beside") {
    // O bloco do título troca de lado de um slide para o outro.
    const right = index % 2 === 1;
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: right ? "62fr 38fr" : "38fr 62fr" }}>
        <Column fill={block} kind="slide" style={{ order: right ? 1 : 0, padding: `${u(84)} ${u(64)}` }}>{head}<Foot /></Column>
        <div data-box={fill ? undefined : ""} className="flex min-h-0 min-w-0 flex-col justify-center" style={{ padding: `${u(84)} ${u(right ? 72 : 96)} ${u(84)} ${u(right ? 96 : 72)}`, gap: gap(34) }}>{body}</div>
      </div>
    );
  }
  if (place === "center") {
    return (
      <Ground fill={block} className="relative h-full overflow-hidden">
        <Art><Dot x={0} y={0} r={230} fill={loudOn(block, base.surface, base.accent, base.bg)} /></Art>
        <Box area={[270, 84, 1380, 912]} className="items-center" style={{ textAlign: "center" }}>{head}{main && <div className="flex flex-col items-center" style={{ gap: gap(28) }}>{main}</div>}<Foot /></Box>
      </Ground>
    );
  }
  return (
    <>
      <Corner />
      <div data-box="" className="relative flex h-full flex-col" style={{ padding: `${u(72)} ${u(96)} ${u(64)}`, gap: gap(fill ? 40 : 34) }}>
        <div className="flex-shrink-0" style={{ paddingRight: u(108) }}>{head}</div>
        {fill ? body : <Column style={{ padding: 0, flex: 1, height: "auto" }}>{main}</Column>}
        <div className="flex-shrink-0 empty:hidden"><Foot /></div>
      </div>
    </>
  );
}

export const criativoLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    const tones = [p.accent, p.accent2, p.surface, p.ink].map((c) => toneOn(c, p));
    return {
      ...f.faces, mono: f.faces.body,
      title: { color: p.accentText, weight: f.weight, scale: f.scale * 1.08, tracking: "-0.025em", leading: Math.min(f.leading, 1), style: { fontStyle: "italic" } },
      strong: f.strong, quoteStyle: "italic",
      card: (i) => tones[i % 4],
      radius: 0, photoRadius: 0, space: 22, icon: 2, marker: "dash", stroke: 7, energy: 3,
    };
  },
  Backdrop: () => null, Eyebrow: () => null, Frame,
  scenes: { cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing },
};
