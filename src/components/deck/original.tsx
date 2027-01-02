// Modelo "Original": o visual do SlideAI. Fundo do tema com brilhos nos
// cantos, título na cor de destaque com um filete, cartões translúcidos e uma
// decoração discreta, sempre num canto livre.
import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { useAmbientVideo, videoQueryForSlide } from "@/components/AmbientBackdrop";
import { rgba } from "@/lib/scene/color";
import { arrangementOf } from "../../../supabase/functions/_shared/arrangement.ts";
import { mixColors, toneOn, type DeckPalette } from "../../../supabase/functions/_shared/palette.ts";
import { fontMetrics } from "./fonts";
import { Loop, useSettled } from "./blocks";
import { gap, Piece, photoColumns, Stage, u, useDeck, useEnter } from "./kit";
import type { FrameProps, Look } from "./look";
import { Foot } from "./words";

const PAD = `${u(84)} ${u(104)}`;

function Frame({ place, head, main, photo, bleed, fill }: FrameProps) {
  const foot = <Foot />;
  const column = (children: ReactNode, style?: CSSProperties) => (
    <div data-box="" className="flex min-h-0 min-w-0 flex-col justify-center" style={{ gap: gap(34), ...style }}>{children}</div>
  );
  if (place === "photo-left" || place === "photo-right") {
    const left = place === "photo-left";
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: photoColumns(left, 45, fill) }}>
        {column(<>{head}{main && (fill ? <Stage>{main}</Stage> : main)}{foot}</>, { gridColumn: left ? 2 : 1, gridRow: 1, padding: PAD })}
        <div className="min-h-0" style={{ gridColumn: left ? 1 : 2, gridRow: 1, padding: bleed ? 0 : left ? `${u(84)} 0 ${u(84)} ${u(84)}` : `${u(84)} ${u(84)} ${u(84)} 0` }}>{photo}</div>
      </div>
    );
  }
  if (place === "beside") {
    return (
      <div className="grid h-full" style={{ gridTemplateColumns: "36fr 64fr", columnGap: u(72), padding: PAD }}>
        {column(<>{head}{foot}</>)}
        {fill ? <div className="min-h-0 min-w-0">{main}</div> : column(main)}
      </div>
    );
  }
  if (place === "center") {
    return <div className="h-full" style={{ padding: `${u(84)} ${u(250)}`, textAlign: "center" }}>{column(<>{head}{main && <div className="flex flex-col items-center" style={{ gap: gap(28) }}>{main}</div>}{foot}</>, { height: "100%" })}</div>;
  }
  return (
    <div data-box="" className="flex h-full flex-col" style={{ padding: `${u(76)} ${u(104)} ${u(72)}`, gap: gap(fill ? 44 : 34) }}>
      <div className="flex-shrink-0">{head}</div>
      {fill ? <Stage>{main}</Stage> : <div className="flex min-h-0 flex-1 flex-col">{column(main, { flex: 1 })}</div>}
      <div className="flex-shrink-0 empty:hidden">{foot}</div>
    </div>
  );
}

function Eyebrow() {
  const { p } = useDeck();
  return <Piece slot="line" order={0} role="accent-line" kind="growX" style={{ width: u(88), height: u(8), borderRadius: u(4), background: p.accent, transformOrigin: "left", flexShrink: 0 }} />;
}

// ── Decorações ───────────────────────────────────────────────────────
// Um desenho por nome do repertório, em um quadro de 400 × 400 encostado num
// canto do slide. Traço no tom das linhas do tema: não disputa com o texto.

const list = (n: number) => Array.from({ length: n }, (_, i) => i);
const DECORATIONS: Record<string, (p: DeckPalette) => ReactNode> = {
  "orbital-rings": (p) => <g fill="none" stroke={p.line} strokeWidth={3}>{[60, 120, 180, 240].map((r) => <circle key={r} cx={330} cy={330} r={r} />)}<circle cx={330} cy={90} r={9} fill={p.accent} stroke="none" /><circle cx={210} cy={330} r={6} fill={p.accent2} stroke="none" /></g>,
  "dot-grid": (p) => <g fill={p.line}>{list(48).map((i) => <circle key={i} cx={120 + (i % 8) * 38} cy={190 + Math.floor(i / 8) * 38} r={5} />)}</g>,
  "floating-shapes": (p) => <g fill="none" stroke={p.accent} strokeWidth={4}><circle cx={330} cy={300} r={46} /><rect x={196} y={300} width={54} height={54} transform="rotate(20 223 327)" stroke={p.accent2} /><path d="M300 150l34 58h-68Z" stroke={p.line} /></g>,
  "diagonal-lines": (p) => <g stroke={p.line} strokeWidth={3}>{list(8).map((i) => <path key={i} d={`M${110 + i * 44} 420L${420 + i * 44} 110`} />)}</g>,
  "corner-brackets": (p) => <path d="M350 270V350H270" fill="none" stroke={p.accent} strokeWidth={5} />,
  "wave-form": (p) => <g fill="none" stroke={p.line} strokeWidth={4}>{list(4).map((i) => <path key={i} d={`M-40 ${270 + i * 34}q55 -${50 - i * 6} 110 0t110 0t110 0t110 0`} />)}</g>,
  "data-pattern": (p) => <g fill={p.line}>{[70, 120, 96, 168, 140, 212].map((h, i) => <rect key={i} x={110 + i * 46} y={400 - h} width={28} height={h} rx={5} />)}</g>,
  "animated-blob": (p) => <path d="M420 120C300 110 190 190 180 290C172 370 230 430 420 430Z" fill={p.glow} />,
  "pulse-grid": (p) => <g stroke={p.line} strokeWidth={4}>{list(20).map((i) => { const x = 150 + (i % 5) * 58, y = 200 + Math.floor(i / 5) * 58; return <path key={i} d={`M${x - 9} ${y}h18M${x} ${y - 9}v18`} />; })}</g>,
  "particle-field": (p) => <g fill={p.accent}>{[[350, 120, 5], [300, 190, 8], [372, 236, 6], [240, 262, 5], [330, 310, 10], [190, 344, 7], [270, 366, 5], [376, 372, 8]].map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fillOpacity={0.55} />)}</g>,
  "layered-panels": (p) => <g fill={p.surface} stroke={p.line} strokeWidth={3}>{[[-10, 150, 170], [-3, 200, 220], [6, 250, 270]].map(([a, x, y]) => <rect key={a} x={x} y={y} width={220} height={240} rx={22} transform={`rotate(${a} ${x + 110} ${y + 120})`} />)}</g>,
  "gradient-drift": (p) => <g fill={p.glow2}><ellipse cx={400} cy={380} rx={260} ry={130} transform="rotate(-24 400 380)" /></g>,
  "reactive-dots": (p) => <g fill={p.accent}>{list(49).map((i) => { const x = i % 7, y = Math.floor(i / 7); return <circle key={i} cx={130 + x * 40} cy={130 + y * 40} r={Math.max(0.6, (x + y) * 0.95)} fillOpacity={0.5} />; })}</g>,
  "card-stack": (p) => <g fill="none" stroke={p.line} strokeWidth={3}>{list(3).map((i) => <rect key={i} x={210 + i * 26} y={250 + i * 26} width={200} height={130} rx={14} />)}</g>,
};
const CORNERS: CSSProperties[] = [
  { right: 0, top: 0, transform: "scaleY(-1)" }, { right: 0, bottom: 0 }, { left: 0, bottom: 0, transform: "scaleX(-1)" },
];

function Decorations() {
  const { c, p, index, mark } = useDeck();
  const enter = useEnter();
  // O canto do título fica sempre livre; com rodapé, só sobra o de cima.
  const corners = c.aside || c.source || c.references?.length ? CORNERS.slice(0, 1) : CORNERS;
  const names = (c.visual_accents ?? []).filter((name) => name in DECORATIONS).slice(0, Math.min(2, corners.length));
  return (
    <>
      {names.map((name, i) => (
        <div key={name} aria-hidden data-decor={name} className="pointer-events-none absolute" style={{ width: u(420), height: u(420), ...corners[(index + mark.seed + i) % corners.length] }}>
          <motion.svg viewBox="0 0 400 400" className="absolute h-full w-full" {...enter(3 + i, "decoration", "fade")}>{DECORATIONS[name](p)}</motion.svg>
        </div>
      ))}
    </>
  );
}

/** Vídeo discreto atrás do texto, só no visualizador: a transparência preserva o contraste. */
function AmbientVideo() {
  const { c, p, still, enableVideo } = useDeck();
  const settled = useSettled();
  const { src } = useAmbientVideo(videoQueryForSlide(c), settled && enableVideo && !still);
  return src && <Loop src={src} opacity={p.dark ? 0.16 : 0.1} fade={2.4} />;
}

/** Cenas de texto ganham brilho e decoração; dado, diagrama e foto pedem fundo limpo. */
function Backdrop() {
  const deck = useDeck();
  const { p, theme, c, index } = deck;
  const { scene, block, place } = arrangementOf(deck);
  const clean = !scene && (block !== "text" || place.startsWith("photo"));
  const flip = index % 2 === 1;
  const orb = (x: string, y: string, color: string, r: string) => `radial-gradient(circle at ${x} ${y}, ${color}, ${rgba(color, 0)} ${r})`;
  const glows = scene === "gallery" || scene === "full-image" || clean ? [] : [
    orb(flip ? "96%" : "4%", "4%", p.glow, "44%"),
    orb(flip ? "6%" : "94%", "100%", p.glow2, "46%"),
    ...(scene === "cover" || scene === "stat" ? [orb("58%", "52%", mixColors(p.bg, p.glow, 0.7), "40%")] : []),
  ];
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: [...glows, theme.gradient && !glows.length ? theme.gradient : `linear-gradient(${p.bg}, ${p.bg})`].join(", ") }}>
      {glows.length > 0 && !c.image_url && <><AmbientVideo /><Decorations /></>}
      {/* A tela do vídeo fica sobre uma faixa de cor: é ela que segura o slide. */}
      {block === "video" && place === "beside" && <Piece slot="panel" order={0} role="decoration" kind="slide" style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: "33%", background: p.accent }} />}
    </div>
  );
}

export const originalLook: Look = {
  skin: (p, font) => {
    const f = fontMetrics(font);
    return {
      ...f.faces,
      mono: f.faces.body,
      title: { color: p.accentText, weight: f.weight, scale: f.scale, tracking: "-0.02em", leading: f.leading },
      strong: f.strong,
      quoteStyle: "italic",
      quoteWeight: Math.min(500, f.strong),
      card: () => toneOn(p.surface, p),
      cardStyle: { border: `${u(2)} solid ${p.surface2}` },
      radius: 30, photoRadius: 40, marker: "diamond", stroke: 5, energy: 2,
    };
  },
  Backdrop, Eyebrow, Frame,
};
