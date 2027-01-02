// Estúdio · Marketing: cartaz de rua. Fundo vivo, palavra gigante cortada na
// borda, blocos de cor colados um no outro e foto sempre até a margem.
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { mixColors, toneOn, type DeckPalette } from "../../../../supabase/functions/_shared/palette.ts";
import { Photo } from "../blocks";
import { fontMetrics } from "../fonts";
import { BigNumber, gap, Ground, photoColumns, Stage, T, Title, u, useDeck, useEnter } from "../kit";
import type { FrameProps, Look } from "../look";
import { partNumber } from "../scenes";
import { ClosingBody, ClosingHead, Column, CoverLead, Foot, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "../words";
import { Art, at, Box, loudOn, useScene, type Area } from "./parts";

/** Cor do bloco do slide: gira a cada um, então vizinhos nunca repetem. */
const blockOf = (p: DeckPalette, index: number) => [p.accent, p.accent2, p.surface][index % 3];

/** Título de cartaz: a palavra mais longa vira a imagem, o resto segue na ordem de leitura. */
export function posterOf(title = ""): { before: string; word: string; after: string } {
  const words = title.trim().split(/\s+/);
  if (title.trim().length <= 9) return { before: "", word: title.trim(), after: "" };
  const size = (w: string) => w.replace(/[^\p{L}\p{N}]/gu, "").length;
  const best = words.reduce((b, w, i) => (size(w) > size(words[b]) ? i : b), 0);
  return { before: words.slice(0, best).join(" "), word: words[best].replace(/[,:;.]+$/, ""), after: words.slice(best + 1).join(" ") };
}

/** Palavra um pouco mais larga que o slide: as pontas passam da borda, sem sumir. */
function Giant({ children, y, h, color }: { children: string; y: number; h: number; color: string }) {
  const px = Math.min(h / 0.86, 2020 / (children.length * 0.56));
  return (
    <div data-bleed="" className="flex items-center" style={{ ...at([-50, y, 2020, h]), textAlign: "center" }}>
      <Title as="h1" lines={1} order={1} color={color} style={{ width: "100%", fontSize: `calc(${u(px)} * var(--title, 1))`, lineHeight: 0.9, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>{children.toLocaleUpperCase()}</Title>
    </div>
  );
}

const Disc = ({ x, y, r, fill, order = 1 }: { x: number; y: number; r: number; fill: string; order?: number }) => {
  const enter = useEnter();
  return <motion.circle {...enter(order, "decoration", "pop")} cx={x} cy={y} r={r} fill={fill} style={{ transformOrigin: `${x}px ${y}px` }} />;
};

/** Geometria de cartaz, quando a metade não tem foto. */
function Poster({ fill }: { fill: string }) {
  const { base: p } = useDeck();
  const [a, b] = [p.surface, p.accent2, p.accent, p.bg].filter((c) => c !== fill);
  return (
    <Ground fill={fill} order={0} kind="fade" className="relative h-full overflow-hidden">
      <svg aria-hidden viewBox="0 0 960 1080" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <Disc x={480} y={1080} r={480} fill={a} /><Disc x={480} y={300} r={190} fill={b} order={3} /><path d="M480 600V1080" stroke={fill} strokeWidth={44} />
      </svg>
    </Ground>
  );
}

/** Número gigante que passa da borda de baixo ou de cima. */
function Huge({ area, children, align }: { area: Area; children: string; align?: "right" }) {
  const { p } = useDeck();
  return <div data-bleed="" style={{ ...at(area), textAlign: align }}><T as="div" face="display" size={children.length > 2 ? 620 : 860} color={p.accent} order={1} kind="rise" role="mark" style={{ lineHeight: 0.8, letterSpacing: "-0.05em", whiteSpace: "nowrap" }}>{children}</T></div>;
}

function Cover() {
  const { c, p, photo, alt } = useScene();
  if (alt) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photo ? "1fr 1fr" : "56fr 44fr" }}>
        <Column style={{ padding: `${u(84)} ${u(84)}`, gap: gap(38) }}><Words cover size={photo ? 112 : 138} lines={6} color={p.accentText} /></Column>
        {photo ? <Photo url={photo.image_url} className="h-full" /> : <Poster fill={p.accent} />}
      </div>
    );
  }
  const { before, word, after } = posterOf(c.headline);
  const rest = !!after || !!c.subtitle || !!c.body_text;
  const brief = !after && (c.subtitle ?? c.body_text ?? "").length <= 48;
  const tail = (size: number) => <>{after && <T size={size} weight={700} order={2} role="subtitle" color={p.ink} style={{ lineHeight: 1.16, textWrap: "balance" }}>{after}</T>}<CoverLead size={brief ? size : 36} order={3} style={brief ? { color: p.ink, fontWeight: 700, lineHeight: 1.16 } : undefined} /></>;
  if (photo) {
    return (
      <div className="relative h-full overflow-hidden">
        <Photo url={photo.image_url} style={at([0, 520, 1920, 560])} />
        {before && <Box area={[84, 40, 1752, 104]}><T size={56} weight={700} order={0} role="kicker" style={{ lineHeight: 1.1 }}>{before}</T></Box>}
        <Giant y={before ? 140 : 80} h={before ? 350 : 400} color={p.accentText}>{word}</Giant>
        {rest && <Box area={[1080, 690, 840, 390]} fill={p.bg} order={2} pad={56} space={18}>{tail(50)}</Box>}
      </div>
    );
  }
  return (
    <div className="relative h-full overflow-hidden">
      <Art><Disc x={960} y={1152} r={672} fill={p.surface} order={0} /></Art>
      {before && <Box area={[84, 64, 1752, 180]} style={{ justifyContent: "flex-start" }}><T size={74} weight={700} order={0} role="kicker" style={{ lineHeight: 1.14, textWrap: "balance" }}>{before}</T></Box>}
      <Giant y={240} h={540} color={p.accentText}>{word}</Giant>
      {rest && <Box area={[560, 790, 1276, 230]} space={14} style={{ justifyContent: "flex-end", textAlign: "right" }}>{tail(66)}</Box>}
    </div>
  );
}

function Section() {
  const { c, base, p, photo, alt } = useScene();
  const number = partNumber(c);
  const fill = alt ? p.accent2 : p.accent;
  if (photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Photo url={photo.image_url} className="h-full" style={{ order: alt ? 1 : 0 }} />
        <Ground fill={fill} order={0} kind="slide" className="relative min-w-0 overflow-hidden">
          {number && <Huge area={[84, 40, 860, 380]}>{number}</Huge>}
          <Box area={[84, 500, 810, 500]} style={{ justifyContent: "flex-end" }}><Words size={104} order={2} lead={36} /></Box>
        </Ground>
      </div>
    );
  }
  return (
    <Ground fill={fill} className="relative h-full overflow-hidden">
      {number
        ? <Huge area={alt ? [84, -70, 1100, 700] : [860, 530, 1100, 700]} align={alt ? undefined : "right"}>{number}</Huge>
        : <Art><Disc x={1620} y={alt ? 0 : 1080} r={520} fill={loudOn(fill, base.surface, base.bg)} /></Art>}
      <Box area={alt ? [84, 600, 1500, 396] : [84, 84, 1240, 560]} style={{ justifyContent: alt ? "flex-end" : "flex-start" }}><Words size={140} order={2} lead={42} lines={3} /></Box>
    </Ground>
  );
}

function Statement() {
  const { p, base, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Column fill={p.accent} kind="slide" style={{ padding: `${u(84)} ${u(84)}` }}><Words size={116} lines={6} order={1} lead={38} body={34} /></Column>
        <Photo url={photo.image_url} className="h-full" />
      </div>
    );
  }
  const fill = alt ? p.surface : p.accent2;
  return (
    <Ground fill={fill} className="relative h-full overflow-hidden">
      <Art>{alt ? <Disc x={1920} y={1080} r={420} fill={base.bg} /> : <Disc x={1920} y={0} r={400} fill={base.accent} />}</Art>
      <Box area={[84, 84, 1420, 912]} style={{ justifyContent: alt ? "flex-start" : "flex-end" }}><Words size={170} lines={5} order={1} lead={44} body={38} width={1180} /></Box>
    </Ground>
  );
}

function Quote() {
  const { p, base, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "44fr 56fr" }}>
        <Photo url={photo.image_url} className="h-full" />
        <Column fill={p.accent} kind="slide" style={{ padding: `${u(84)} ${u(84)}`, gap: gap(38) }}><QuoteMark size={120} color={loudOn(p.accent, base.bg)} /><QuoteWords size={62} /></Column>
      </div>
    );
  }
  const fill = alt ? p.accent : p.accent2;
  return (
    <Ground fill={fill} className="relative h-full overflow-hidden">
      <div style={at(alt ? [1400, 560, 700, 560] : [-90, -70, 700, 560])}><QuoteMark size={640} color={mixColors(fill, loudOn(fill, base.bg), 0.34)} style={alt ? { transform: "rotate(180deg)" } : undefined} /></div>
      <Box area={alt ? [84, 84, 1290, 912] : [600, 84, 1236, 912]} space={40} style={{ justifyContent: "center" }}><QuoteWords size={84} /></Box>
    </Ground>
  );
}

function Stat() {
  const { c, p, photo, alt } = useScene();
  const title = statTitle(c);
  const value = c.stat_value!;
  // O número ocupa a largura do bloco, seja "3x" ou "R$ 4,2 milhões".
  const size = (width: number, max: number) => Math.min(max, width / (Math.max(2, value.length) * 0.5));
  if (photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "1fr 1fr", gridTemplateRows: "56fr 44fr" }}>
        <Column fill={p.accent} kind="slide" style={{ padding: `${u(56)} ${u(84)}`, gap: gap(20) }}>{title && <Title size={46} lines={2} />}<BigNumber value={value} size={size(790, 340)} color="inherit" /></Column>
        <Photo url={photo.image_url} style={{ gridColumn: 2, gridRow: "1 / span 2" }} />
        <Column fill={p.accent2} kind="slide" order={1} style={{ padding: `${u(48)} ${u(84)}`, gap: gap(20) }}><StatWords size={48} /></Column>
      </div>
    );
  }
  if (alt) {
    return (
      <div className="relative flex h-full flex-col">
        <Art><Disc x={1330} y={520} r={350} fill={p.surface} order={0} /></Art>
        <div className="relative min-h-0 flex-1">
          <Column className="items-center" style={{ padding: `${u(56)} ${u(84)}`, gap: gap(24), textAlign: "center" }}>{title && <Title size={56} lines={2} />}<BigNumber value={value} size={size(1700, 470)} style={{ width: "100%" }} /></Column>
        </div>
        <Column fill={p.accent} kind="slide" className="flex-shrink-0" style={{ height: "auto", minHeight: "32%", padding: `${u(52)} ${u(104)}`, gap: gap(18) }}><StatWords size={56} /></Column>
      </div>
    );
  }
  return (
    <div className="grid h-full" style={{ gridTemplateColumns: "1fr 1fr" }}>
      <Column fill={p.accent} kind="slide" className="items-center" style={{ padding: `${u(84)} ${u(64)}`, textAlign: "center" }}><BigNumber value={value} size={size(830, 520)} color="inherit" style={{ width: "100%" }} /></Column>
      <Column fill={p.accent2} order={1} kind="fade" style={{ padding: `${u(84)} ${u(84)}` }}>{title && <Title size={64} lines={3} />}<StatWords size={56} /></Column>
    </div>
  );
}

function Closing() {
  const { c, p, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "56fr 44fr" }}>
        <Column fill={p.accent} kind="slide" style={{ padding: `${u(84)} ${u(84)}` }}><Words size={104} lines={5} order={1} lead={38} foot={{ columns: 1 }} /></Column>
        <Photo url={photo.image_url} className="h-full" />
      </div>
    );
  }
  const more = !!c.body_text || !!c.bullets?.length || !!c.references?.length || !!c.aside || !!c.source;
  if (alt) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <Column fill={p.accent2} kind="slide" style={{ padding: `${u(84)} ${u(84)}` }}><ClosingHead size={118} /></Column>
        {more ? <Column style={{ padding: `${u(84)} ${u(84)}`, gap: gap(36) }}><ClosingBody /></Column> : <Poster fill={p.accent} />}
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col">
      <Column fill={p.accent} style={{ flex: 1, height: 0, padding: `${u(84)} ${u(84)}`, justifyContent: more ? "center" : "flex-end" }}><ClosingHead size={more ? 150 : 190} lines={more ? 3 : 4} lead={44} /></Column>
      {more && <Column className="flex-shrink-0" style={{ height: "auto", maxHeight: "58%", padding: `${u(56)} ${u(84)} ${u(60)}`, gap: gap(26) }}><ClosingBody foot={{ columns: 2 }} /></Column>}
    </div>
  );
}

function Frame({ place, head, main, photo, bleed, fill, flush }: FrameProps) {
  const { c, p, index } = useDeck();
  // Ao lado de cartões coloridos, o título fica no fundo: dois blocos da mesma cor colados viram um só.
  const flat = flush && !c.gallery?.length;
  const block = flat ? p.bg : blockOf(p, index);
  const body = (style?: Parameters<typeof Column>[0]["style"]) => (fill ? <Stage style={style}>{main}</Stage> : <Column style={{ flex: 1, height: 0, ...style }}>{main}</Column>);
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photoColumns(left, 50, fill) }}>
        <Photoside left={left}>{photo}</Photoside>
        <Column fill={bleed ? block : undefined} flat={flat} kind="slide" style={{ order: 1, padding: `${u(76)} ${u(84)}` }}>{head}{main && (fill ? <Stage>{main}</Stage> : main)}<Foot /></Column>
      </div>
    );
  }
  if (place === "beside") {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "40fr 60fr" }}>
        <Column fill={block} flat={flat} kind="slide" style={{ padding: `${u(84)} ${u(72)} ${u(84)} ${u(84)}` }}>{head}<Foot /></Column>
        <div className="flex min-h-0 min-w-0 flex-col">{body({ padding: flush ? 0 : `${u(84)} ${u(84)}` })}</div>
      </div>
    );
  }
  if (place === "center") {
    return (
      <Ground fill={block} flat={flat} className="relative h-full overflow-hidden">
        <Art><Disc x={0} y={1080} r={300} fill={loudOn(block, p.bg)} /><Disc x={1920} y={0} r={230} fill={loudOn(block, p.bg)} order={2} /></Art>
        <Box area={[250, 84, 1420, 912]} className="items-center" style={{ textAlign: "center" }}>{head}{main && <div className="flex flex-col items-center" style={{ gap: gap(28) }}>{main}</div>}<Foot /></Box>
      </Ground>
    );
  }
  return (
    <div data-box="" className="flex h-full flex-col">
      <Ground fill={block} flat={flat} order={0} kind="fade" className="flex-shrink-0" style={{ padding: `${u(60)} ${u(84)} ${u(52)}` }}>{head}</Ground>
      {body({ padding: flush ? 0 : `${u(56)} ${u(84)}` })}
      <div data-b="" className="flex-shrink-0 empty:hidden"><Foot style={{ padding: `${u(flush ? 28 : 0)} ${u(84)} ${u(40)}` }} /></div>
    </div>
  );
}

const Photoside = ({ left, children }: { left: boolean; children: ReactNode }) => <div className="min-h-0" style={{ order: left ? 0 : 2 }}>{children}</div>;

export const marketingLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    const tones = [p.accent, p.accent2, p.surface, p.ink].map((c) => toneOn(c, p));
    return {
      ...f.faces, mono: f.faces.body,
      title: { color: p.ink, weight: f.weight, scale: f.scale * 1.12, tracking: "-0.025em", leading: Math.min(f.leading, 1.02) },
      strong: f.strong,
      card: (i) => tones[i % 4],
      radius: 0, photoRadius: 0, space: 0, icon: 2, marker: "arrow", stroke: 12, energy: 3,
    };
  },
  Backdrop: () => null, Eyebrow: () => null, Frame,
  scenes: { cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing },
};
