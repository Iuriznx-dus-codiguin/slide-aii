// Estúdio · Pitch: a rota. Fundo escuro, letra larga e uma linha luminosa que
// atravessa a apresentação, com o ponto avançando a cada slide.
import { motion } from "framer-motion";
import { cardsFrom } from "../../../../supabase/functions/_shared/arrangement.ts";
import { mixColors, toneOn, type DeckPalette } from "../../../../supabase/functions/_shared/palette.ts";
import { rgba } from "@/lib/scene/color";
import { Body, CardGrid, Photo } from "../blocks";
import { fontMetrics } from "../fonts";
import { BigNumber, Enter, gap, Ground, T, Title, u, useDeck, useDraw, useEnter } from "../kit";
import type { FrameProps, Look } from "../look";
import { partNumber } from "../scenes";
import { ClosingBody, ClosingHead, Column, Foot, Lead, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "../words";
import { Art, at, Box, loudOn, shareOf, useScene, type Area } from "./parts";

type Point = [number, number];
type Curve = [Point, Point, Point, Point];
/** Rodapé dos slides de conteúdo: quase reta, sobe só depois da margem. */
const FLOOR: Curve = [[-20, 1040], [640, 1044], [1600, 1066], [1960, 960]];
/** Capas e aberturas: a subida. */
const CLIMB: Curve = [[-20, 990], [820, 1000], [1420, 960], [1940, 560]];

const pathOf = ([a, b, c, d]: Curve) => `M${a}C${b} ${c} ${d}`;
const pointOn = (curve: Curve, t: number): Point => [0, 1].map((k) => {
  const [a, b, c, d] = curve.map((p) => p[k]), r = 1 - t;
  return +(r * r * r * a + 3 * r * r * t * b + 3 * r * t * t * c + t * t * t * d).toFixed(1);
}) as Point;
/** Quanto da rota já passou: avança sempre, sem fingir que sabe onde termina. */
const progress = (index: number) => 0.07 + 0.72 * (1 - 1 / (1 + index * 0.24));

function Route({ curve, t, line, dot, order = 1 }: { curve: Curve; t: number; line?: string; dot?: string; order?: number }) {
  const { base: p } = useDeck();
  const draw = useDraw();
  const enter = useEnter();
  const [x, y] = pointOn(curve, t);
  return (
    <Art>
      <motion.path d={pathOf(curve)} fill="none" stroke={line ?? p.accent} strokeWidth={14} strokeLinecap="round" {...draw(order, 1.2)} />
      <motion.circle {...enter(order + 3, "decoration", "pop")} cx={x} cy={y} r={26} fill={dot ?? p.accent2} style={{ transformOrigin: `${x}px ${y}px` }} />
    </Art>
  );
}

/** Paradas na subida, no lugar da foto: cada uma maior que a anterior. */
function Stops({ color }: { color: string }) {
  const enter = useEnter();
  return (
    <Art>
      {[[0.5, 54], [0.7, 84], [0.89, 122]].map(([t, r], i) => {
        const [x, y] = pointOn(CLIMB, t);
        return <motion.circle key={i} {...enter(3 + i, "decoration", "pop")} cx={x} cy={y - r - 18} r={r} fill="none" stroke={color} strokeWidth={15} style={{ transformOrigin: `${x}px ${y - r - 18}px` }} />;
      })}
    </Art>
  );
}

const Picture = ({ area, url, radius = 44 }: { area: Area; url: string | null; radius?: number }) => <Photo url={url} radius={radius} style={at(area)} />;

/** Trecho da rota antes do título: uma linha com o ponto na ponta. */
function Eyebrow() {
  const { p } = useDeck();
  return (
    <Enter aria-hidden order={0} role="accent-line" kind="growX" className="flex items-center" style={{ transformOrigin: "left", flexShrink: 0, height: u(22) }}>
      <span style={{ width: u(86), height: u(9), borderRadius: u(5), background: p.accent }} />
      <span style={{ width: u(22), height: u(22), borderRadius: "50%", background: p.accent2, marginLeft: u(-6) }} />
    </Enter>
  );
}

function Cover() {
  const { p, base, index, photo, alt } = useScene();
  const words = (size: number, width: number) => <Words cover size={size} lines={4} lead={40} width={width} eyebrow={false} />;
  if (alt && photo) {
    // Foto na tela toda: o fundo cobre o lado do texto e some até o meio dela.
    return (
      <div className="relative h-full overflow-hidden">
        <Photo url={photo.image_url} radius={0} style={p.dark ? { position: "absolute", inset: 0 } : at([960, 0, 960, 1080])} />
        {p.dark && <div className="absolute inset-0" style={{ background: `linear-gradient(90deg, ${p.bg} 0%, ${rgba(p.bg, 0.95)} 47%, ${rgba(p.bg, 0)} 78%)` }} />}
        <Route curve={FLOOR} t={progress(index)} />
        <Box area={[104, 90, 790, 860]} space={36}>{words(120, 760)}</Box>
      </div>
    );
  }
  if (alt) {
    return (
      <Ground fill={p.accent} className="relative h-full overflow-hidden">
        <Route curve={CLIMB} t={0.89} line={toneOn(p.accent, base).ink} dot={loudOn(p.accent, base.bg)} />
        <Box area={[104, 90, 1500, 640]} space={36} style={{ justifyContent: "flex-start" }}>{words(188, 1100)}</Box>
      </Ground>
    );
  }
  return (
    <div className="relative h-full overflow-hidden">
      {photo ? <Picture area={[1070, 90, 760, 760]} url={photo.image_url} /> : <Stops color={p.accent2} />}
      <Route curve={photo ? FLOOR : CLIMB} t={photo ? progress(index) : 0.3} />
      <Box area={photo ? [104, 90, 880, 830] : [104, 100, 1500, 600]} space={36} style={photo ? undefined : { justifyContent: "flex-start" }}>{words(photo ? 128 : 186, photo ? 860 : 1000)}</Box>
    </div>
  );
}

function Section() {
  const { c, p, base, index, photo, alt } = useScene();
  const number = partNumber(c);
  if (alt) {
    return (
      <div className="relative h-full overflow-hidden">
        <Route curve={CLIMB} t={0.22} />
        {photo ? <Photo url={photo.image_url} radius={330} style={at([1130, 120, 660, 660])} /> : <Ground fill={p.bg} order={1} kind="pop" className="flex items-center justify-center" style={{ ...at([1180, 150, 620, 620]), borderRadius: "50%", border: `${u(18)} solid ${p.accent2}` }}>{number && <T as="div" face="display" size={270} color={p.accentText} style={{ lineHeight: 1 }}>{number}</T>}</Ground>}
        {photo && number && <Ground fill={p.accent2} order={2} kind="pop" data-box="" className="flex items-center justify-center" style={{ ...at([1080, 110, 200, 200]), borderRadius: "50%" }}><T as="div" face="display" size={88} style={{ lineHeight: 1 }}>{number}</T></Ground>}
        <Box area={[104, 100, 900, 760]}><Words size={124} order={1} lead={40} /></Box>
      </div>
    );
  }
  return (
    <Ground fill={p.accent} className="relative h-full overflow-hidden">
      <Route curve={FLOOR} t={progress(index)} line={toneOn(p.accent, base).ink} dot={loudOn(p.accent, base.bg)} />
      {photo ? <Picture area={[1070, 90, 760, 820]} url={photo.image_url} />
        : number && <div style={{ ...at([1130, 560, 690, 400]), textAlign: "right" }}><T as="div" face="display" size={460} order={1} kind="rise" role="mark" style={{ lineHeight: 0.85, letterSpacing: "-0.04em" }}>{number}</T></div>}
      <Box area={[104, 90, photo ? 880 : 1300, photo ? 840 : 560]} style={{ justifyContent: photo ? "center" : "flex-start" }}>{photo && number && <T as="div" face="display" size={150} order={0} kind="fade" style={{ lineHeight: 1 }}>{number}</T>}<Words size={photo ? 112 : 150} order={1} lead={42} width={960} eyebrow={false} /></Box>
    </Ground>
  );
}

function Statement() {
  const { p, base, photo, alt } = useScene();
  if (alt && !photo) {
    return (
      <div className="h-full" style={{ padding: `${u(64)} ${u(64)} ${u(124)}` }}>
        <Column fill={p.accent2} kind="pop" style={{ borderRadius: u(48), padding: `${u(72)} ${u(110)}` }}><Words size={148} lines={5} order={1} lead={42} body={36} width={1300} eyebrow={false} color={toneOn(p.accent2, base).ink} /></Column>
      </div>
    );
  }
  return (
    <div className="relative h-full">
      {photo && <Picture area={[1110, 90, 720, 850]} url={photo.image_url} />}
      <Box area={photo ? [104, 80, 920, 870] : [104, 90, 1620, 860]} space={40}><Words size={photo ? 112 : 158} lines={5} order={1} lead={42} body={36} width={1240} /></Box>
    </div>
  );
}

function Quote() {
  const { p, base, photo, alt } = useScene();
  if (alt && !photo) {
    return (
      <div className="h-full" style={{ padding: `${u(64)} ${u(64)} ${u(124)}` }}>
        <Column fill={p.accent} kind="pop" className="items-center" style={{ borderRadius: u(48), padding: `${u(64)} ${u(170)}`, gap: gap(40), textAlign: "center" }}><QuoteMark size={120} color={toneOn(p.accent, base).ink} /><QuoteWords size={84} /></Column>
      </div>
    );
  }
  return (
    <div className="relative h-full">
      {photo && <Picture area={[90, 90, 640, 850]} url={photo.image_url} />}
      <Box area={photo ? [830, 80, 990, 870] : [104, 80, 1560, 870]} space={42}><QuoteMark size={photo ? 110 : 150} color={p.accent2} /><QuoteWords size={photo ? 76 : 94} /></Box>
    </div>
  );
}

/** Nome do que se mede, em destaque pequeno, antes do número gigante. */
const Topic = ({ children }: { children: string }) => { const { p } = useDeck(); return <T as="div" face="display" size={58} color={p.accentText} order={0} role="kicker" style={{ lineHeight: 1.15, textWrap: "balance" }}>{children}</T>; };

/** Parte do todo: só aparece quando o número é uma porcentagem. */
function Share({ of }: { of: number }) {
  const { p } = useDeck();
  return <div aria-hidden style={{ height: u(46), borderRadius: u(23), background: p.surface2, overflow: "hidden", flexShrink: 0 }}><Enter order={2} role="chart" kind="growX" className="h-full" style={{ width: `${of * 100}%`, borderRadius: u(23), background: p.accent, transformOrigin: "left" }} /></div>;
}

function Stat() {
  const { c, p, photo, alt } = useScene();
  const title = statTitle(c);
  const share = shareOf(c.stat_value);
  const value = c.stat_value!;
  if (alt && !photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "1fr 1fr", gap: u(24), padding: `${u(64)} ${u(64)} ${u(124)}` }}>
        <Column fill={p.accent} kind="pop" className="items-center" style={{ borderRadius: u(48), padding: u(64), textAlign: "center" }}><BigNumber value={value} size={value.length > 6 ? 220 : 380} color="inherit" style={{ width: "100%" }} /></Column>
        <Column fill={p.surface} order={1} kind="pop" style={{ borderRadius: u(48), padding: u(76) }}>{title && <Title size={62} lines={3} />}<StatWords size={50} /></Column>
      </div>
    );
  }
  return (
    <div className="relative h-full">
      {photo && <Picture area={[1110, 90, 720, 850]} url={photo.image_url} />}
      <Box area={photo ? [104, 70, 920, 880] : [104, 80, 1660, 870]} space={32}>
        {title && <Topic>{title}</Topic>}
        <BigNumber value={value} size={photo ? 230 : 400} color={p.ink} />
        {share && <Share of={share} />}
        <StatWords size={50} />
      </Box>
    </div>
  );
}

function Closing() {
  const { c, p, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="relative h-full">
        <Picture area={[1110, 90, 720, 850]} url={photo.image_url} />
        <Box area={[104, 60, 920, 890]}><Words size={96} lines={4} order={1} lead={38} foot={{ columns: 1 }} /></Box>
      </div>
    );
  }
  if (alt) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "42fr 58fr", gap: u(40), padding: `${u(64)} ${u(104)} ${u(124)} ${u(64)}` }}>
        <Column fill={p.accent} kind="pop" style={{ borderRadius: u(48), padding: u(72) }}><ClosingHead size={92} /></Column>
        <Column style={{ padding: `0 0 0 ${u(40)}`, gap: gap(34) }}><ClosingBody numbered /></Column>
      </div>
    );
  }
  // O pedido em blocos do mesmo tamanho: sem proporção que ninguém informou.
  const cards = cardsFrom(c.bullets);
  if (!cards || cards.length > 4) return <Box area={[104, 60, 1700, 890]}><Words size={112} lines={3} order={1} lead={40} foot={{ columns: 2 }} /></Box>;
  return (
    <div className="flex h-full flex-col" style={{ padding: `${u(84)} ${u(104)} ${u(118)}`, gap: gap(44) }}>
      <div className="flex flex-shrink-0 flex-col" style={{ gap: gap(24) }}><Eyebrow /><Title size={112} lines={2} order={1} /><Lead size={40} order={2} /><Body size={36} order={3} style={{ maxWidth: u(1400) }} /></div>
      <div className="min-h-0 flex-1"><CardGrid items={cards} columns={cards.length} order={4} /></div>
      <div className="flex-shrink-0 empty:hidden"><Foot order={7} /></div>
    </div>
  );
}

function Frame({ place, head, main, photo, bleed, fill }: FrameProps) {
  const { p } = useDeck();
  const body = main && (fill ? <div className="min-h-0 flex-1">{main}</div> : main);
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: left ? "44fr 56fr" : "56fr 44fr" }}>
        <Column style={{ gridColumn: left ? 2 : 1, gridRow: 1, padding: `${u(72)} ${u(left ? 104 : 72)} ${u(112)} ${u(left ? 72 : 104)}` }}>{head}{body}<Foot /></Column>
        <div className="min-h-0" style={{ gridColumn: left ? 1 : 2, gridRow: 1, padding: bleed ? `0 0 ${u(110)}` : `${u(90)} ${u(left ? 0 : 90)} ${u(130)} ${u(left ? 90 : 0)}` }}>
          <div className="h-full overflow-hidden" style={bleed ? { borderRadius: left ? `0 0 ${u(90)} 0` : `0 0 0 ${u(90)}` } : undefined}>{photo}</div>
        </div>
      </div>
    );
  }
  if (place === "beside") {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "36fr 64fr", gap: u(56), padding: `${u(56)} ${u(104)} ${u(112)} ${u(56)}` }}>
        <Column fill={p.surface} kind="pop" style={{ borderRadius: u(48), padding: `${u(56)} ${u(56)}` }}>{head}<Foot /></Column>
        <div data-box={fill ? undefined : ""} className="flex min-h-0 min-w-0 flex-col justify-center" style={{ gap: gap(34) }}>{body}</div>
      </div>
    );
  }
  if (place === "center") {
    return <Box area={[210, 80, 1500, 860]} className="items-center" style={{ textAlign: "center" }}>{head}{main && <div className="flex flex-col items-center" style={{ gap: gap(28) }}>{main}</div>}<Foot /></Box>;
  }
  return (
    <div className="relative flex h-full flex-col" style={{ padding: `${u(72)} ${u(104)} ${u(112)}`, gap: gap(fill ? 40 : 34) }}>
      <div className="flex-shrink-0">{head}</div>
      {fill ? body : <Column style={{ padding: 0, flex: 1, height: "auto" }}>{main}</Column>}
      <div className="flex-shrink-0 empty:hidden"><Foot /></div>
    </div>
  );
}

/** A rota no rodapé de todo slide; capas e aberturas desenham a sua. */
function Backdrop() {
  const { type, layout, index } = useDeck();
  if (type === "title_slide" || layout === "title-only" || layout === "split-hero" || layout === "section") return null;
  return <Route curve={FLOOR} t={progress(index)} order={0} />;
}

const cardsOf = (p: DeckPalette) => [p.accent, p.accent2, p.surface2, mixColors(p.bg, p.ink, p.dark ? 0.86 : 0.8)];

export const pitchLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    const tones = cardsOf(p).map((c) => toneOn(c, p));
    return {
      ...f.faces, mono: f.faces.body,
      title: { color: p.ink, weight: f.weight, scale: f.scale, tracking: "-0.025em", leading: f.leading },
      strong: f.strong,
      card: (i) => tones[i % 4],
      radius: 24, photoRadius: 44, space: 20, icon: 1.9, marker: "dot", stroke: 9, energy: 2,
    };
  },
  Backdrop, Eyebrow, Frame,
  scenes: { cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing },
};

