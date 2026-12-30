// Estúdio · Corporativo: relatório de diretoria. Branco, bloco institucional
// com faixa de destaque, números grandes e uma aba colorida ao lado do título.
import { motion } from "framer-motion";
import { mixColors, toneOn } from "../../../../supabase/functions/_shared/palette.ts";
import { Photo } from "../blocks";
import { fontMetrics } from "../fonts";
import { BigNumber, Enter, gap, Ground, Piece, Stage, T, Title, u, useDeck, useEnter } from "../kit";
import type { FrameProps, Look } from "../look";
import { partNumber } from "../scenes";
import { ClosingBody, ClosingHead, Column, Foot, Lead, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "../words";
import { Art, shareOf, useScene } from "./parts";

/** Faixa de destaque que acompanha o bloco. */
const Stripe = ({ across, size = 22 }: { across?: boolean; size?: number }) => {
  const { base: p } = useDeck();
  return <Piece slot={across ? "line" : "rule"} order={1} role="accent-line" kind={across ? "growX" : "growY"} className="flex-shrink-0" style={{ [across ? "height" : "width"]: u(size), background: p.accent2, transformOrigin: across ? "left" : "top" }} />;
};

/** Período ou meta que o título já traz ("3T", "Q4", "2026"): vira o número da capa. */
export function periodOf(title = ""): string | null {
  return title.match(/(?:^|\s)((?:[1-4][ºo°]?\s?[TS]|[TQ][1-4]|20\d\d))(?=[\s,.:;)]|$)/)?.[1] ?? null;
}

/** Barras que sobem, quando a capa não tem foto nem período: quantas couberem em `w`. */
function Bars({ w }: { w: number }) {
  const { p, base } = useDeck();
  const enter = useEnter();
  const heights = [250, 390, 520, 690, 860].slice(w < 600 ? 2 : 0);
  const left = (w + 28 - heights.length * 126) / 2;
  return (
    <svg aria-hidden viewBox={`0 0 ${w} 1080`} className="absolute inset-0 h-full w-full">
      {heights.map((h, i) => <motion.rect key={h} {...enter(1 + i, "decoration", "rise")} x={left + i * 126} y={1080 - h} width={98} height={h} fill={i === heights.length - 1 ? base.accent2 : mixColors(p.bg, p.ink, 0.1 + i * 0.07)} />)}
    </svg>
  );
}

function Cover() {
  const { c, p, photo, alt } = useScene();
  if (alt) {
    return (
      <div className="flex h-full">
        <Column fill={p.accent} style={{ flex: 1, width: 0, padding: `${u(100)} ${u(104)}`, gap: gap(36) }}>
          <Words cover size={photo ? 112 : 150} lines={5} width={photo ? 860 : 1300} />
        </Column>
        <Stripe />
        {photo ? <Photo url={photo.image_url} className="h-full" style={{ width: u(800) }} /> : <Ground fill={mixColors(p.accent, "#000000", 0.28)} order={0} kind="fade" className="relative h-full overflow-hidden" style={{ width: u(430) }}><Bars w={430} /></Ground>}
      </div>
    );
  }
  const period = periodOf(c.headline);
  return (
    <div className="flex h-full">
      {photo ? <Photo url={photo.image_url} className="h-full" style={{ width: u(860) }} /> : (
        <Ground fill={p.accent} order={0} kind="fade" data-box="" className="relative flex h-full items-center overflow-hidden" style={{ width: u(750), padding: `0 ${u(56)}` }}>
          {period ? <T as="div" face="display" size={440} order={1} kind="pop" style={{ lineHeight: 1, letterSpacing: "-0.04em", width: "100%", whiteSpace: "nowrap", fontSize: `calc(${u(period.length > 3 ? 280 : period.length > 2 ? 340 : 480)} * var(--fit, 1))` }}>{period}</T> : <Bars w={750} />}
        </Ground>
      )}
      <Stripe />
      <Column style={{ flex: 1, width: 0, padding: `${u(100)} ${u(90)}`, gap: gap(34) }}><Words cover size={photo ? 104 : 126} lines={5} /></Column>
    </div>
  );
}

function Section() {
  const { c, base, p, photo, alt } = useScene();
  const number = partNumber(c);
  if (alt) {
    return (
      <div className="flex h-full">
        <Ground fill={p.accent} order={0} kind="slide" className="flex h-full flex-shrink-0 items-end" style={{ width: u(480), padding: u(72) }}>
          {number ? <T as="div" face="display" size={250} order={1} kind="fade" style={{ lineHeight: 0.9, letterSpacing: "-0.04em" }}>{number}</T> : <span />}
        </Ground>
        <Stripe />
        <Column style={{ flex: 1, width: 0, justifyContent: "flex-end", padding: `${u(84)} ${u(104)} ${u(84)} ${u(90)}` }}><Words size={116} order={1} lead={40} /></Column>
        {photo && <Photo url={photo.image_url} className="h-full" style={{ width: u(560) }} />}
      </div>
    );
  }
  return (
    <div className="flex h-full">
      <Column fill={p.accent} style={{ flex: 1, width: 0, gap: gap(40) }}>
        {number && <T as="div" face="display" size={260} order={0} kind="pop" color={toneOn(p.accent, base).accent} style={{ lineHeight: 0.9, letterSpacing: "-0.04em" }}>{number}</T>}
        <Words size={124} order={1} lead={42} width={1300} />
      </Column>
      <Stripe />
      {photo ? <Photo url={photo.image_url} className="h-full" style={{ width: u(740) }} /> : <Ground fill={mixColors(p.accent, "#000000", 0.28)} order={0} kind="fade" className="h-full" style={{ width: u(210) }} />}
    </div>
  );
}

function Statement() {
  const { p, photo, alt } = useScene();
  const words = <><Stripe across /><Words size={photo ? 98 : 136} lines={5} order={1} lead={42} body={36} width={1240} /></>;
  return (
    <div className="flex h-full">
      <Column fill={alt && !photo ? p.accent : undefined} style={{ flex: 1, width: 0, gap: gap(44), padding: `${u(96)} ${u(130)}` }}>{words}</Column>
      {photo && <><Stripe /><Photo url={photo.image_url} className="h-full" style={{ width: u(760) }} /></>}
    </div>
  );
}

function Quote() {
  const { p, base, photo, alt } = useScene();
  if (alt && !photo) {
    return (
      <Column style={{ padding: `${u(110)} ${u(190)}` }}>
        <Ground fill={p.surface} order={0} data-box="" className="flex min-h-0 flex-1 flex-col justify-center" style={{ borderTop: `${u(18)} solid ${base.accent2}`, padding: `${u(64)} ${u(110)}`, gap: gap(40) }}><QuoteWords size={82} /></Ground>
      </Column>
    );
  }
  return (
    <div className="flex h-full">
      {photo ? <Photo url={photo.image_url} className="h-full" style={{ width: u(680) }} /> : <Ground fill={p.accent} order={0} kind="slide" className="flex h-full items-center justify-center" style={{ width: u(520) }}><QuoteMark size={230} color={base.accent2} /></Ground>}
      <Stripe />
      <Column style={{ flex: 1, width: 0, gap: gap(42) }}>{photo && <QuoteMark size={96} color={p.accent} />}<QuoteWords size={photo ? 68 : 76} /></Column>
    </div>
  );
}

function Stat() {
  const { c, p, photo, alt } = useScene();
  const title = statTitle(c);
  const share = shareOf(c.stat_value);
  if (alt && !photo) {
    return (
      <Column style={{ gap: gap(40), padding: `${u(84)} ${u(150)}` }}>
        {title && <Title size={64} lines={2} />}
        <BigNumber value={c.stat_value!} size={330} />
        {/* A barra só existe quando o número é uma parte do todo. */}
        {share ? <div aria-hidden style={{ height: u(40), background: p.surface2 }}><Enter order={2} role="chart" kind="growX" className="h-full" style={{ width: `${share * 100}%`, background: p.accent, transformOrigin: "left" }} /></div> : <Stripe across />}
        <StatWords size={50} />
      </Column>
    );
  }
  return (
    <div className="flex h-full">
      <Column fill={p.accent} kind="slide" style={{ width: u(photo ? 760 : 960), flexShrink: 0, padding: `${u(84)} ${u(72)}`, gap: gap(30) }}>
        <BigNumber value={c.stat_value!} size={photo ? 230 : 330} color="inherit" />
        {photo && <StatWords size={42} />}
      </Column>
      <Stripe />
      {photo
        ? <div className="relative flex min-w-0 flex-1 flex-col">{title && <Column style={{ height: "auto", flexShrink: 0, padding: `${u(56)} ${u(64)} ${u(44)}` }}><Title size={56} lines={2} /></Column>}<Photo url={photo.image_url} className="min-h-0 flex-1" /></div>
        : <Column style={{ flex: 1, width: 0, padding: `${u(84)} ${u(90)}` }}>{title && <Title size={62} lines={3} />}<StatWords size={48} /></Column>}
    </div>
  );
}

function Closing() {
  const { p, photo, alt } = useScene();
  if (photo) {
    return (
      <div className="flex h-full">
        <Photo url={photo.image_url} className="h-full" style={{ width: u(720) }} />
        <Stripe />
        <Column style={{ flex: 1, width: 0, gap: gap(34) }}><Words size={82} order={1} lead={36} foot={{ columns: 1 }} /></Column>
      </div>
    );
  }
  if (alt) {
    return (
      <div className="flex h-full">
        <Column fill={p.accent} kind="slide" style={{ width: u(760), flexShrink: 0, padding: `${u(84)} ${u(84)}` }}><ClosingHead size={92} /></Column>
        <Stripe />
        <Column style={{ flex: 1, width: 0, gap: gap(36) }}><ClosingBody numbered /></Column>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col">
      <Column fill={p.accent} style={{ height: "auto", flexShrink: 0, padding: `${u(84)} ${u(130)} ${u(64)}`, minHeight: u(360), justifyContent: "flex-end" }}><ClosingHead size={104} lines={2} lead={40} /></Column>
      <Stripe across />
      <Column style={{ flex: 1, height: 0, padding: `${u(56)} ${u(130)} ${u(64)}`, gap: gap(34) }}><ClosingBody numbered foot={{ columns: 2 }} /></Column>
    </div>
  );
}

function Frame({ place, head, main, photo, bleed, fill }: FrameProps) {
  const { p, base, index } = useDeck();
  const body = main && (fill ? <Stage>{main}</Stage> : main);
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    const picture = bleed
      ? <div className="flex h-full flex-shrink-0" style={{ width: u(fill ? 600 : 800), order: left ? 0 : 2, flexDirection: left ? "row" : "row-reverse" }}><div className="min-w-0 flex-1">{photo}</div><Stripe size={16} /></div>
      : <div className="h-full flex-shrink-0" style={{ width: u(fill ? 620 : 820), order: left ? 0 : 2, padding: `${u(84)} ${u(left ? 0 : 84)} ${u(84)} ${u(left ? 84 : 0)}` }}>{photo}</div>;
    return (
      <div className="flex h-full">
        {picture}
        <Column style={{ order: 1, flex: 1, width: 0, padding: `${u(76)} ${u(left ? 104 : 72)} ${u(72)} ${u(left ? 72 : 104)}` }}>{head}{body}<Foot /></Column>
      </div>
    );
  }
  if (place === "beside") {
    return (
      <div className="flex h-full">
        <Column fill={p.accent} kind="slide" style={{ width: u(680), flexShrink: 0, padding: `${u(84)} ${u(64)} ${u(84)} ${u(84)}` }}>{head}<Foot /></Column>
        <Stripe size={16} />
        <div data-box={fill ? undefined : ""} className="flex min-h-0 min-w-0 flex-1 flex-col justify-center" style={{ padding: `${u(84)} ${u(96)} ${u(84)} ${u(72)}`, gap: gap(34) }}>{body}</div>
      </div>
    );
  }
  if (place === "center") {
    return (
      <Column fill={p.surface} className="items-center" style={{ padding: `${u(84)} ${u(230)}`, textAlign: "center" }}>
        <Piece slot="line" order={0} role="accent-line" kind="growX" style={{ width: u(120), height: u(16), background: base.accent2 }} />
        {head}{main && <div className="flex flex-col items-center" style={{ gap: gap(28) }}>{main}</div>}<Foot />
      </Column>
    );
  }
  return (
    <div data-box="" className="relative flex h-full flex-col" style={{ padding: `${u(76)} ${u(104)} ${u(68)}`, gap: gap(fill ? 44 : 34) }}>
      <Art><rect x={0} y={84} width={34} height={92} fill={base.accent2} /><rect x={0} y={1062} width={1920} height={18} fill={base.accent} /></Art>
      <div className="relative flex-shrink-0">{head}</div>
      {fill ? body : <Column style={{ padding: 0, flex: 1, height: "auto" }}>{main}</Column>}
      <div className="relative flex flex-shrink-0 items-end" style={{ gap: u(64) }}>
        <div className="min-w-0 flex-1 empty:hidden"><Foot /></div>
        <T as="div" size={24} floor={20} color={p.muted} weight={600} order={7} kind="fade" style={{ marginLeft: "auto", lineHeight: 1.3 }}>{index + 1}</T>
      </div>
    </div>
  );
}

export const corporativoLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    const lead = toneOn(p.accent, p), rest = toneOn(p.surface, p);
    return {
      ...f.faces, mono: f.faces.body,
      title: { color: p.ink, weight: f.weight, scale: f.scale, tracking: "-0.025em", leading: f.leading },
      strong: f.strong,
      // O primeiro cartão é o que importa; os outros acompanham.
      card: (i) => (i ? rest : lead),
      radius: 16, photoRadius: 0, marker: "square", stroke: 9, energy: 1,
    };
  },
  Backdrop: () => null, Eyebrow: () => null, Frame,
  scenes: { cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing },
};
