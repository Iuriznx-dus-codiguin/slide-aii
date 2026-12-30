// Estúdio · Acadêmico: página de tese. Margem larga com fio vertical, onde
// ficam a folha, a chamada e a ressalva; serifa, filetes e referências em
// itálico no pé. Sem cartões preenchidos nem enfeite solto.
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { mixColors, toneOn, type DeckPalette } from "../../../../supabase/functions/_shared/palette.ts";
import { Photo } from "../blocks";
import { fontMetrics } from "../fonts";
import { BigNumber, Enter, gap, Ground, Piece, Stage, T, Title, u, useDeck, useDraw } from "../kit";
import type { FrameProps, Look } from "../look";
import { ClosingBody, ClosingHead, Column, Foot, Lead, QuoteMark, QuoteWords, statTitle, StatWords, Words } from "../words";
import { Art, Box, useScene } from "./parts";

const ruleOf = (p: DeckPalette) => `${u(3)} solid ${p.line}`;
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

/** Barra curta que antecede os títulos das cenas. */
const Bar = () => {
  const { p } = useDeck();
  return <Piece slot="line" order={0} role="accent-line" kind="growX" style={{ width: u(156), height: u(11), background: p.accent, transformOrigin: "left", flexShrink: 0 }} />;
};

/** Páginas de um livro aberto, em traço. */
function Book({ x, y, w }: { x: number; y: number; w: number }) {
  const { base: p } = useDeck();
  const draw = useDraw();
  return (
    <Art>
      {Array.from({ length: 7 }, (_, i) => {
        const rise = (w / 1332) * (150 - i * 9), top = y + i * 21;
        return <motion.path key={i} d={`M${x} ${top}q${w * 0.257} ${-rise} ${w / 2} 0q${w * 0.243} ${-rise} ${w / 2} 0`} fill="none" stroke={mixColors(p.accent, p.bg, i * 0.12)} strokeWidth={5} strokeLinecap="round" {...draw(2 + i, 0.9)} />;
      })}
    </Art>
  );
}

/** Margem da página: o que o leitor consulta sem perder o fio do texto. */
function Margin({ children, width }: { children?: ReactNode; width: number }) {
  const { p, index } = useDeck();
  return (
    <div data-box="" className="flex min-h-0 flex-shrink-0 flex-col" style={{ width: u(width), padding: `${u(84)} ${u(44)} ${u(72)} ${u(64)}`, borderRight: ruleOf(p), gap: gap(28) }}>
      <T as="div" face="display" size={30} color={p.muted} order={0} kind="fade">{index + 1}</T>
      <div className="flex min-h-0 flex-1 flex-col justify-center" style={{ gap: gap(28) }}>{children}</div>
    </div>
  );
}

const Sources = () => {
  const { p } = useDeck();
  return <Foot only="sources" style={{ borderTop: ruleOf(p), paddingTop: u(22), fontStyle: "italic" }} />;
};

function Cover() {
  const { c, p, photo, alt } = useScene();
  if (alt) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photo ? "42fr 58fr" : "1fr" }}>
        {photo && <Photo url={photo.image_url} className="h-full" />}
        {photo ? <Column style={{ gap: gap(38) }}><Bar /><Words cover size={108} lines={5} /></Column> : (
          <>
            <Art><path d="M260 150H1660M260 164H1660" stroke={p.line} strokeWidth={4} /><path d="M260 916H1660M260 930H1660" stroke={p.line} strokeWidth={4} /></Art>
            <Box area={[260, 180, 1400, 520]} space={34} className="items-center" style={{ textAlign: "center" }}><Words cover size={132} lines={3} width={1080} /></Box>
            <Book x={700} y={745} w={520} />
          </>
        )}
      </div>
    );
  }
  // Apoio curto vai para a margem, como nota; longo segue embaixo do título.
  const note = !!c.subtitle && c.subtitle.length <= 72;
  return (
    <div className="flex h-full">
      <div data-box="" className="flex flex-shrink-0 flex-col" style={{ width: u(420), padding: `${u(190)} ${u(44)} 0 ${u(84)}`, borderRight: ruleOf(p) }}>{note && <Lead size={36} />}</div>
      <div className="flex min-w-0 flex-1 flex-col">
        <Column style={{ height: "auto", flex: 1, padding: `${u(120)} ${u(104)} ${u(40)} ${u(90)}`, gap: gap(34) }}>
          <Bar />
          <Title as="h1" size={photo ? 118 : 146} lines={photo ? 3 : 4} color={p.ink} />
          {!note && <Lead size={38} style={{ maxWidth: u(1080) }} />}
        </Column>
        <div className="flex-shrink-0" style={{ height: u(photo ? 430 : 300) }}>{photo ? <Photo url={photo.image_url} className="h-full" /> : <Book x={510} y={870} w={1306} />}</div>
      </div>
    </div>
  );
}

function Section() {
  const { c, p, photo, alt } = useScene();
  const number = ROMAN[c.section ?? 0];
  if (alt) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photo ? "58fr 42fr" : "1fr" }}>
        <Column fill={p.accent} className="items-center" style={{ textAlign: "center", padding: `${u(84)} ${u(photo ? 120 : 260)}`, gap: gap(34) }}><SectionMark>{number}</SectionMark><Words size={112} lead={40} order={1} /></Column>
        {photo && <Photo url={photo.image_url} className="h-full" />}
      </div>
    );
  }
  return (
    <div className="flex h-full">
      <div data-box="" className="flex flex-shrink-0 flex-col items-end" style={{ width: u(420), padding: `${u(300)} ${u(56)} 0 ${u(40)}`, borderRight: ruleOf(p) }}>
        {number && <T as="div" face="display" size={190} color={p.accentText} order={0} kind="fade" style={{ lineHeight: 0.9 }}>{number}</T>}
      </div>
      <Column style={{ flex: 1, width: 0, padding: `${u(84)} ${u(104)} ${u(84)} ${u(90)}`, gap: gap(34) }}><Bar /><Words size={124} order={1} lead={40} /></Column>
      {photo && <Photo url={photo.image_url} className="h-full flex-shrink-0" style={{ width: u(560) }} />}
    </div>
  );
}

/** Numeral entre filetes, no alto da abertura de parte. */
function SectionMark({ children }: { children: string }) {
  const { p } = useDeck();
  if (!children) return <Bar />;
  const line = <span aria-hidden style={{ width: u(150), height: u(3), background: p.line }} />;
  return <Enter order={0} role="mark" kind="fade" className="flex items-center" style={{ gap: u(36) }}>{line}<T as="span" face="display" size={104} style={{ lineHeight: 1 }}>{children}</T>{line}</Enter>;
}

function Statement() {
  const { p, photo, alt } = useScene();
  if (alt && !photo) {
    return (
      <Column className="items-center" style={{ padding: `${u(96)} ${u(230)}`, textAlign: "center" }}>
        <div className="flex w-full flex-col items-center" style={{ borderTop: ruleOf(p), borderBottom: ruleOf(p), padding: `${gap(96)} 0`, gap: gap(34) }}><Words size={132} lines={5} order={1} lead={40} body={36} /></div>
      </Column>
    );
  }
  return (
    <div className="flex h-full">
      <Margin width={photo ? 200 : 420} />
      <Column style={{ flex: 1, width: 0, padding: `${u(96)} ${u(104)} ${u(96)} ${u(90)}`, gap: gap(38) }}><Bar /><Words size={photo ? 100 : 136} lines={5} order={1} lead={40} body={36} width={1180} /></Column>
      {photo && <Photo url={photo.image_url} className="h-full flex-shrink-0" style={{ width: u(700) }} />}
    </div>
  );
}

function Quote() {
  const { p, photo, alt } = useScene();
  const dash = (name: ReactNode) => <Enter order={2} role="author" className="flex items-center" style={{ gap: u(24) }}><span aria-hidden style={{ width: u(70), height: u(4), background: p.accent }} />{name}</Enter>;
  if (alt && !photo) {
    return (
      <Column fill={p.surface} className="items-center" style={{ padding: `${u(96)} ${u(230)}`, gap: gap(44), textAlign: "center" }}><QuoteMark size={96} color={p.accent} /><QuoteWords size={84} author={dash} /></Column>
    );
  }
  return (
    <div className="flex h-full">
      {photo
        ? <Photo url={photo.image_url} className="h-full flex-shrink-0" style={{ width: u(620) }} />
        : <div className="flex flex-shrink-0 justify-end" style={{ width: u(420), padding: `${u(250)} ${u(56)} 0 0`, borderRight: ruleOf(p) }}><QuoteMark size={170} color={p.accent} /></div>}
      <Column style={{ flex: 1, width: 0, padding: `${u(96)} ${u(130)} ${u(96)} ${u(90)}`, gap: gap(44) }}>{photo && <QuoteMark size={96} color={p.accent} />}<QuoteWords size={photo ? 72 : 86} author={dash} /></Column>
    </div>
  );
}

function Stat() {
  const { c, p, photo, alt } = useScene();
  const title = statTitle(c);
  if (alt && !photo) {
    return (
      <div className="grid h-full items-center" style={{ gridTemplateColumns: "50fr 50fr" }}>
        <Column className="items-end" style={{ padding: `${u(84)} ${u(80)}`, textAlign: "right" }}><BigNumber value={c.stat_value!} size={300} style={{ width: "100%" }} /></Column>
        <Column style={{ height: "64%", borderLeft: ruleOf(p), padding: `0 ${u(120)} 0 ${u(80)}` }}>{title && <Title size={60} lines={3} />}<StatWords size={48} /></Column>
      </div>
    );
  }
  return (
    <div className="flex h-full">
      <Margin width={photo ? 200 : 420}>{!photo && title && <Title size={44} lines={6} />}</Margin>
      <Column style={{ flex: 1, width: 0, padding: `${u(84)} ${u(104)} ${u(84)} ${u(90)}`, gap: gap(34) }}>
        {photo && title && <Title size={56} lines={2} />}
        <BigNumber value={c.stat_value!} size={photo ? 220 : 340} />
        <Piece slot="line" order={1} role="accent-line" kind="growX" style={{ height: u(5), background: p.accent, transformOrigin: "left", flexShrink: 0 }} />
        <StatWords size={52} />
      </Column>
      {photo && <Photo url={photo.image_url} className="h-full flex-shrink-0" style={{ width: u(700) }} />}
    </div>
  );
}

function Closing() {
  const { c, p, photo, alt } = useScene();
  if (alt && !photo) {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "40fr 60fr" }}>
        <Column fill={p.accent} kind="fade" style={{ padding: `${u(84)} ${u(84)}` }}><ClosingHead size={92} /></Column>
        <Column style={{ gap: gap(36) }}><ClosingBody numbered foot={{ only: "aside" }} /><Sources /></Column>
      </div>
    );
  }
  return (
    <div className="flex h-full">
      <Margin width={!photo && c.aside ? 420 : 200}>{!photo && <Foot only="aside" />}</Margin>
      <Column style={{ flex: 1, width: 0, padding: `${u(84)} ${u(104)} ${u(72)} ${u(90)}`, gap: gap(32) }}>
        <Bar /><Words size={photo ? 80 : 100} lines={3} order={1} lead={38} foot={false} />{photo && <Foot only="aside" />}<Sources />
      </Column>
      {photo && <Photo url={photo.image_url} className="h-full flex-shrink-0" style={{ width: u(640) }} />}
    </div>
  );
}

function Frame({ place, head, main, photo, bleed, fill }: FrameProps) {
  const { c, p } = useDeck();
  const body = main && (fill ? <Stage>{main}</Stage> : main);
  if (place === "center") {
    return (
      <Column className="items-center" style={{ padding: `${u(84)} ${u(230)}`, textAlign: "center" }}>
        <div className="flex w-full flex-col items-center" style={{ borderTop: ruleOf(p), borderBottom: ruleOf(p), padding: `${gap(80)} 0`, gap: gap(34) }}>{head}{body}<Foot only="aside" /></div>
        <Foot only="sources" style={{ fontStyle: "italic" }} />
      </Column>
    );
  }
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    const plate = (
      <div className="flex min-h-0 flex-shrink-0 flex-col justify-center" style={{ width: u(fill ? 600 : 780), order: left ? 0 : 2, padding: bleed ? 0 : `${u(84)} ${u(left ? 0 : 84)} ${u(84)} ${u(left ? 84 : 0)}` }}>
        <div className="h-full" style={bleed ? undefined : { border: ruleOf(p), padding: u(18) }}>{photo}</div>
      </div>
    );
    return (
      <div className="flex h-full">
        {!left && <div style={{ order: 0, display: "flex" }}><Margin width={180} /></div>}
        {plate}
        <Column style={{ order: 1, flex: 1, width: 0, padding: `${u(76)} ${u(left ? 104 : 72)} ${u(68)} ${u(72)}`, gap: gap(34) }}>{head}{body}<Foot only="aside" /><Sources /></Column>
      </div>
    );
  }
  if (place === "beside") {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "36fr 64fr" }}>
        <Column style={{ borderRight: ruleOf(p), padding: `${u(84)} ${u(60)} ${u(72)} ${u(104)}`, gap: gap(34) }}>{head}<Foot only="aside" /></Column>
        <div data-box={fill ? undefined : ""} className="flex min-h-0 min-w-0 flex-col justify-center" style={{ padding: `${u(84)} ${u(104)} ${u(68)} ${u(72)}`, gap: gap(34) }}>{body}<Sources /></div>
      </div>
    );
  }
  return (
    <div className="flex h-full">
      <Margin width={c.aside ? 400 : 180}><Foot only="aside" /></Margin>
      <div data-box="" className="flex min-w-0 flex-1 flex-col" style={{ padding: `${u(76)} ${u(104)} ${u(64)} ${u(72)}`, gap: gap(fill ? 44 : 34) }}>
        <div className="flex-shrink-0">{head}</div>
        {fill ? body : <Column style={{ padding: 0, flex: 1, height: "auto" }}>{main}</Column>}
        <div className="flex-shrink-0 empty:hidden"><Sources /></div>
      </div>
    </div>
  );
}

export const academicoLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    return {
      ...f.faces, mono: f.faces.body,
      title: { color: p.ink, weight: f.weight, scale: f.scale, tracking: "-0.01em", leading: f.leading },
      strong: f.strong, quoteStyle: "italic", quoteWeight: 400,
      card: () => toneOn(p.bg, p),
      cardStyle: { border: ruleOf(p), borderTop: `${u(9)} solid ${p.accent}` },
      radius: 0, photoRadius: 0, marker: "dash", stroke: 4, energy: 1,
    };
  },
  Backdrop: () => null, Eyebrow: () => null, Frame,
  scenes: { cover: Cover, section: Section, statement: Statement, quote: Quote, stat: Stat, closing: Closing },
};
