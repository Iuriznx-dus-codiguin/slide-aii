// Os 18 diagramas dos slides com marca de modelo.
//
// Cada comando tem desenho próprio, para que dois diagramas vizinhos nunca
// pareçam o mesmo. O texto fica em colunas e linhas normais de HTML (cabe,
// quebra e encolhe junto com o slide); só formas e conectores são SVG, na
// medida real da caixa. `tall` = desenhado na coluna ao lado do título.
import type { CSSProperties, ReactNode } from "react";
import { motion } from "framer-motion";
import { sceneIcon } from "@/components/scene/sceneIcons";
import { photoOf, type DeckDiagram } from "../../../supabase/functions/_shared/arrangement.ts";
import { formatChartValue } from "../../../supabase/functions/_shared/chartSpec.ts";
import { mixColors, toneOn, type DeckPalette, type Tone } from "../../../supabase/functions/_shared/palette.ts";
import { analyzeItems, type SceneVisual, type VisualItem } from "../../../supabase/functions/_shared/visualBlock.ts";
import { atLeast, Card, paired, textScale } from "./blocks";
import { itemSlot } from "./continuity";
import { Block, Enter, fs, gap, Mark, Piece, room, T, u, useBox, useDeck, useDraw, useEnter } from "./kit";

interface DrawProps { items: VisualItem[]; order: number; tall: boolean; subject?: string; groups: string[]; rows: VisualItem[] }

const valueOf = (i: VisualItem) => (typeof i.value === "number" ? formatChartValue(i.value, i.unit) : "");
/**
 * Do tom discreto ao destaque, conforme a posição na sequência. Os passos do
 * meio param antes do tom médio, sobre o qual só preto se leria; o destaque
 * cheio fica para o último.
 */
const ramp = (p: DeckPalette, i: number, n: number) => (i >= n - 1 ? p.accent : mixColors(p.surface2, p.accent, (i / (n - 1)) * 0.56));
const pct = (v: number, total: number) => `${((v / total) * 100).toFixed(3)}%`;

/** Rótulo, valor e explicação de um item. */
function Words({ item, tone, size = 36, detail = 28, align = "left", style }: { item: VisualItem; tone?: Tone; size?: number; detail?: number; align?: CSSProperties["textAlign"]; style?: CSSProperties }) {
  const { p, skin } = useDeck();
  const value = valueOf(item);
  return (
    <div className="flex min-w-0 flex-col" style={{ gap: gap(8), textAlign: align, ...style }}>
      <T as="h3" face="display" size={size} color={tone?.ink ?? p.ink} style={{ lineHeight: 1.18 }}>{item.label}</T>
      {value && <T as="div" face="display" size={size * 1.15} color={tone?.accent ?? p.accentText} style={{ lineHeight: 1.1 }}>{value}</T>}
      {item.detail && <T size={detail} color={tone?.muted ?? p.muted} style={{ lineHeight: 1.36 }}>{item.detail}</T>}
    </div>
  );
}

interface BadgeProps { item?: VisualItem; n: number; size?: number; fill?: string; /** Preso a um desenho: não diminui com o texto. */ fixed?: boolean }

/** Círculo com o número da ordem ou o ícone do item. */
function Badge({ item, n, size = 92, fill, fixed }: BadgeProps) {
  const { p, skin } = useDeck();
  const tone = toneOn(fill ?? p.accent, p);
  const Icon = sceneIcon(item?.icon);
  const side = fixed ? u(size) : `max(${gap(size)}, 1.7em)`;
  return (
    <span aria-hidden className="flex flex-shrink-0 items-center justify-center" style={{ width: side, height: side, borderRadius: "50%", background: tone.bg, color: tone.ink, fontFamily: skin.display, fontWeight: skin.strong, fontSize: fixed ? u(size * 0.42) : fs(size * 0.42), lineHeight: 1 }}>
      {Icon ? <Icon strokeWidth={1.8} style={{ width: "52%", height: "52%" }} /> : n}
    </span>
  );
}

/** Nó de um diagrama: o círculo que entra na sua vez ou chega do slide anterior. */
function Node({ order, i, className = "", style, ...badge }: BadgeProps & { order: number; i: number; className?: string; style?: CSSProperties }) {
  const { p, skin, dynamic, still } = useDeck();
  const enter = useEnter();
  if (!dynamic || still) return <motion.span {...enter(order, "card", "pop")} className={className} style={style}><Badge {...badge} /></motion.span>;
  const size = badge.size ?? 92;
  const tone = toneOn(badge.fill ?? p.accent, p);
  const Icon = sceneIcon(badge.item?.icon);
  const side = badge.fixed ? u(size) : `max(${gap(size)}, 1.7em)`;
  return (
    <span aria-hidden className={className} style={style}>
      <Block
        slot={itemSlot(i)} order={order} kind="pop" className="flex flex-shrink-0 items-center justify-center"
        style={{ width: side, height: side, borderRadius: u(size / 2), background: tone.bg, color: tone.ink, fontFamily: skin.display, fontWeight: skin.strong, fontSize: badge.fixed ? u(size * 0.42) : fs(size * 0.42), lineHeight: 1 }}
      >
        <Mark>{Icon ? <Icon strokeWidth={1.8} style={{ width: "1.24em", height: "1.24em" }} /> : badge.n}</Mark>
      </Block>
    </span>
  );
}

function Arrow({ order, down, size = 52, style }: { order: number; down?: boolean; size?: number; style?: CSSProperties }) {
  const { p } = useDeck();
  const draw = useDraw();
  return (
    <svg aria-hidden viewBox="0 0 40 40" className="self-center justify-self-center" style={{ width: gap(size), height: gap(size), flexShrink: 0, ...style }}>
      <motion.path d={down ? "M20 5V33M31 22 20 33 9 22" : "M5 20H33M22 9 33 20 22 31"} fill="none" stroke={p.accent} strokeWidth={3.4} strokeLinecap="round" strokeLinejoin="round" {...draw(order, 0.4)} />
    </svg>
  );
}

/** Assunto dentro de um círculo: diminui sozinho, sem levar o resto do slide junto. */
function Subject({ children, size, color, order }: { children: ReactNode; size: number; color?: string; order: number }) {
  const { skin } = useDeck();
  const enter = useEnter();
  return (
    <motion.div
      data-t="" data-title={3} className="min-w-0 max-w-full" {...enter(order, "label", "fade")}
      style={{ fontFamily: skin.display, fontWeight: skin.strong, fontSize: `calc(var(--text, 1) * ${u(size * (skin.title.scale ?? 1))} * var(--title, 1))`, lineHeight: 1.12, textAlign: "center", color }}
    >
      {children}
    </motion.div>
  );
}

/** Itens em linhas de mesma altura, alinhadas às fatias do desenho ao lado. */
function SideRows({ items, order, start = 0, lines = true, reverse, align, size: [label, detail] }: { items: VisualItem[]; order: number; start?: number; lines?: boolean; reverse?: boolean; align?: "right"; size: [number, number] }) {
  const { p } = useDeck();
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item, i) => (
        <Enter key={i} data-box="" order={order + start + (reverse ? items.length - 1 - i : i)} role="body" className="flex min-h-0 flex-col justify-center" style={lines && i ? { borderTop: `${u(2)} solid ${p.line}` } : undefined}>
          <Words item={item} size={label} detail={detail} align={align} />
        </Enter>
      ))}
    </div>
  );
}

// ── Sequências ───────────────────────────────────────────────────────

function Timeline({ items, order, tall }: DrawProps) {
  const { p, skin } = useDeck();
  const enter = useEnter();
  const n = items.length;
  const [label, detail] = textScale(items, tall ? n / 3 : (n + 1) / 2);
  const line = { background: p.accent, borderRadius: u(skin.stroke) };
  const dot = (i: number) => <Piece slot={itemSlot(i)} order={order + i} role="accent-line" style={{ width: u(30), height: u(30), borderRadius: u(15), background: p.bg, border: `${u(7)} solid ${p.accent}` }} />;
  if (tall) {
    return (
      <div data-box="" className="relative grid h-full min-h-0" style={{ gridTemplateColumns: "auto minmax(0, 1fr)", gridTemplateRows: `repeat(${n}, minmax(0, auto))`, alignContent: "space-evenly", columnGap: u(34), rowGap: gap(26) }}>
        <motion.div aria-hidden {...enter(order, "accent-line", "growY")} className="absolute bottom-0 top-0" style={{ ...line, left: u(15 - skin.stroke / 2), width: u(skin.stroke), transformOrigin: "top" }} />
        {items.map((item, i) => (
          <div key={i} className="contents">
            <div className="relative" style={{ marginTop: u(8) }}>{dot(i)}</div>
            <Enter order={order + i} role="body"><Words item={item} size={label} detail={detail} /></Enter>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateColumns: `repeat(${n + 1}, minmax(0, 1fr))`, gridTemplateRows: "minmax(0, 1fr) auto minmax(0, 1fr)", rowGap: u(26) }}>
      <motion.div aria-hidden {...enter(order, "accent-line", "growX")} style={{ ...line, gridRow: 2, gridColumn: "1 / -1", height: u(skin.stroke), alignSelf: "center", transformOrigin: "left" }} />
      <motion.svg aria-hidden viewBox="0 0 30 40" {...enter(order + n, "accent-line", "fade")} className="justify-self-end" style={{ gridRow: 2, gridColumn: "1 / -1", width: u(30), height: u(40), marginRight: u(-3) }}>
        <path d="M6 5 25 20 6 35" fill="none" stroke={p.accent} strokeWidth={skin.stroke} strokeLinecap="round" strokeLinejoin="round" />
      </motion.svg>
      {items.map((item, i) => {
        const above = i % 2 === 0;
        return (
          <div key={i} className="contents">
            <div className="self-center justify-self-start" style={{ gridRow: 2, gridColumn: `${i + 1} / span 2`, zIndex: 1 }}>{dot(i)}</div>
            <Enter data-box="" order={order + i} role="body" className={`flex min-h-0 flex-col ${above ? "justify-end" : "justify-start"}`} style={{ gridRow: above ? 1 : 3, gridColumn: `${i + 1} / span 2`, paddingRight: u(36) }}>
              <Words item={item} size={label} detail={detail} />
            </Enter>
          </div>
        );
      })}
    </div>
  );
}

/** Seta entre cartões de uma fileira de `paired`: no meio das duas faixas. */
const BOTH: CSSProperties = { gridRow: "span 2" };

function ProcessFlow({ items, order, tall }: DrawProps) {
  const { c, skin } = useDeck();
  const n = items.length;
  const single = n <= 4;
  const number = (i: number) => (items[i].icon ? undefined : i + 1);
  if (!single) {
    const columns = tall ? 2 : 3;
    // Com foto sobra menos altura: o número vai ao lado do texto.
    const flat = tall && !!photoOf(c);
    return (
      <div data-box="" className="grid h-full min-h-0" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, ...(flat ? { gridAutoRows: atLeast(180) } : paired(tall ? 70 : 90, Math.ceil(n / columns))), alignContent: "center", gap: gap(skin.space ?? 26) }}>
        {items.map((item, i) => <Card key={i} item={item} i={i} order={order + i} number={number(i)} size={textScale(items, columns)} flat={flat} lined={!flat} style={flat ? { alignItems: "flex-start" } : undefined} />)}
      </div>
    );
  }
  return (
    <div data-box="" className="grid h-full min-h-0" style={tall ? { alignContent: "center", rowGap: u(8) } : { gridTemplateColumns: Array(n).fill("minmax(0, 1fr)").join(" auto "), ...paired(170), alignContent: "center", columnGap: u(16) }}>
      {items.map((item, i) => (
        <div key={i} className="contents">
          {i > 0 && <Arrow order={order + i} down={tall} size={tall ? 40 : 52} style={tall ? undefined : BOTH} />}
          <Card item={item} i={i} order={order + i} number={number(i)} size={textScale(items, tall ? 2 : n)} flat={tall} lined={!tall} style={tall ? { paddingBlock: gap(24) } : undefined} />
        </div>
      ))}
    </div>
  );
}

function StepByStep({ items, order, tall }: DrawProps) {
  const { p, skin } = useDeck();
  const n = items.length;
  const columns = n > 4 ? 3 : n;
  const [label, detail] = textScale(items, tall ? n / 2.6 : n > 4 ? 4 : n);
  const numeral = (i: number, size: number) => (
    <span aria-hidden style={{ fontFamily: skin.display, fontWeight: skin.strong, fontSize: fs(size * (skin.title.scale ?? 1), 60), lineHeight: 0.95, letterSpacing: "-0.03em", color: p.accentText }}>{i + 1}</span>
  );
  if (tall) {
    return (
      <div data-box="" className="grid h-full min-h-0" style={{ gridTemplateRows: `repeat(${n}, minmax(0, auto))`, alignContent: "space-evenly" }}>
        {items.map((item, i) => (
          <Enter key={i} order={order + i} role="body" className="grid items-center" style={{ gridTemplateColumns: `${u(120)} minmax(0, 1fr)`, borderTop: i ? `${u(2)} solid ${p.line}` : undefined, padding: `${gap(20)} 0` }}>
            {numeral(i, 104)}
            <Words item={item} size={label} detail={detail} />
          </Enter>
        ))}
      </div>
    );
  }
  return (
    <div data-box="" className="grid h-full min-h-0" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, alignContent: "center", columnGap: u(44), rowGap: gap(44) }}>
      {items.map((item, i) => (
        <Enter key={i} order={order + i} role="body" className="flex flex-col" style={{ borderTop: `${u(skin.stroke)} solid ${p.accent}`, paddingTop: u(28), gap: gap(24) }}>
          {numeral(i, n > 4 ? 90 : 170)}
          <Words item={item} size={label} detail={detail} />
        </Enter>
      ))}
    </div>
  );
}

function Sequence({ items, order, tall }: DrawProps) {
  const { p, skin } = useDeck();
  const enter = useEnter();
  const n = items.length;
  const size = tall ? 84 : n > 4 ? 104 : 132;
  const [label, detail] = textScale(items, tall ? n / 2.8 : n);
  const line = { background: p.line };
  if (tall) {
    return (
      <div data-box="" className="relative grid h-full min-h-0" style={{ gridTemplateColumns: "auto minmax(0, 1fr)", alignContent: "space-evenly", columnGap: u(36), rowGap: gap(24) }}>
        <motion.div aria-hidden {...enter(order, "accent-line", "growY")} className="absolute" style={{ ...line, left: gap(size / 2 - 3), width: u(6), top: "8%", bottom: "8%", transformOrigin: "top" }} />
        {items.map((item, i) => (
          <div key={i} className="contents">
            <Node i={i} order={order + i} className="relative self-center" item={item} n={i + 1} size={size} fill={ramp(p, i + 1, n + 1)} />
            <Enter order={order + i} role="body" className="self-center"><Words item={item} size={label} detail={detail} /></Enter>
          </div>
        ))}
      </div>
    );
  }
  return (
    <div data-box="" className="relative grid h-full min-h-0 content-center" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gridTemplateRows: "auto auto", columnGap: u(36), rowGap: gap(34) }}>
      {items.slice(1).map((_, i) => (
        <div key={`l${i}`} aria-hidden className="relative" style={{ gridColumn: i + 2, gridRow: 1 }}>
          <motion.div {...enter(order + i + 1, "accent-line", "growX")} className="absolute top-1/2" style={{ ...line, right: "50%", width: `calc(100% + ${u(36)})`, height: u(skin.stroke), marginTop: u(-skin.stroke / 2), transformOrigin: "left" }} />
        </div>
      ))}
      {items.map((item, i) => (
        <Node key={i} i={i} order={order + i} className="relative justify-self-center" style={{ gridColumn: i + 1, gridRow: 1 }} item={item} n={i + 1} size={size} fill={ramp(p, i + 1, n + 1)} />
      ))}
      {items.map((item, i) => (
        <Enter key={i} order={order + i} role="body" style={{ gridColumn: i + 1, gridRow: 2 }}><Words item={item} align="center" size={label} detail={detail} /></Enter>
      ))}
    </div>
  );
}

function Pipeline({ items, order, tall }: DrawProps) {
  const { p } = useDeck();
  const n = items.length;
  const [label, detail] = textScale(items, tall ? n / 2 : n + 1);
  const band = (i: number, d: string): ReactNode => (
    <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d={d} fill={ramp(p, i + 1, n + 1)} /></svg>
  );
  if (tall) {
    return (
      <div className="grid h-full min-h-0" style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))`, rowGap: u(6) }}>
        {items.map((item, i) => {
          const tone = toneOn(ramp(p, i + 1, n + 1), p);
          return (
            <div key={i} className="grid min-h-0 items-stretch" style={{ gridTemplateColumns: "minmax(0, 0.8fr) minmax(0, 1fr)", columnGap: u(36) }}>
              <Block data-box="" slot={itemSlot(i)} order={order + i} className="relative flex min-h-0 items-center justify-center" style={{ padding: `${u(18)} ${u(26)} ${u(10)}` }} art={band(i, i ? "M0 0 50 16 100 0V84L50 100 0 84Z" : "M0 0H100V84L50 100 0 84Z")}>
                <T as="h3" face="display" size={Math.min(42, label)} color={tone.ink} className="relative" style={{ textAlign: "center", lineHeight: 1.15 }}>{item.label}</T>
              </Block>
              <div data-box="" className="flex min-h-0 flex-col justify-center">
                <T size={detail} order={order + i} color={p.ink} style={{ lineHeight: 1.36 }}>{[valueOf(item), item.detail].filter(Boolean).join(" · ")}</T>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div data-box="" className="grid h-full min-h-0 content-center" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: u(4), rowGap: gap(34) }}>
      {items.map((item, i) => {
        const tone = toneOn(ramp(p, i + 1, n + 1), p);
        return (
          <Block key={i} slot={itemSlot(i)} order={order + i} kind="slide" className="relative flex items-center" style={{ gridRow: 1, minHeight: u(210), padding: `${u(16)} ${u(34)} ${u(16)} ${u(i ? 62 : 34)}` }} art={band(i, i ? "M0 0H88L100 50 88 100H0L12 50Z" : "M0 0H88L100 50 88 100H0Z")}>
            <T as="h3" face="display" size={Math.min(n > 4 ? 36 : 44, label)} color={tone.ink} className="relative min-w-0" style={{ lineHeight: 1.14 }}>{item.label}</T>
          </Block>
        );
      })}
      {items.map((item, i) => (
        <Enter key={i} order={order + i + 1} role="body" style={{ gridRow: 2, padding: `0 ${u(30)} 0 ${u(i ? 40 : 8)}` }}>
          {valueOf(item) && <T as="div" face="display" size={44} color={p.accentText}>{valueOf(item)}</T>}
          {item.detail && <T size={detail} color={p.ink} style={{ lineHeight: 1.38 }}>{item.detail}</T>}
        </Enter>
      ))}
    </div>
  );
}

/** Raias por responsável: o número mostra a ordem, a raia mostra quem faz. */
function Workflow(props: DrawProps) {
  const { items, order, groups } = props;
  const { p, skin } = useDeck();
  if (groups.length < 2) return <ProcessFlow {...props} />;
  const lanes = [...groups, ...(items.some((i) => !i.group) ? [""] : [])];
  const busiest = Math.max(...lanes.map((lane) => items.filter((i) => (i.group ?? "") === lane).length));
  const [label, detail] = textScale(items, busiest * 1.7);
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateRows: `repeat(${lanes.length}, minmax(0, 1fr))`, rowGap: u(18) }}>
      {lanes.map((lane, l) => {
        const fill = l === 0 ? p.accent : l === 1 ? p.accent2 : p.surface2;
        const tone = toneOn(fill, p);
        return (
          <div key={lane} className="grid min-h-0" style={{ gridTemplateColumns: `${u(300)} minmax(0, 1fr)`, background: p.surface, borderRadius: u(skin.radius), overflow: "hidden" }}>
            <Enter data-box="" order={order + l} role="label" kind="slide" className="flex min-h-0 items-center" style={{ background: fill, padding: `0 ${u(30)}` }}>
              <T as="h3" face="display" size={36} color={tone.ink} style={{ lineHeight: 1.15 }}>{lane || "Todos"}</T>
            </Enter>
            <div className="flex min-h-0 items-stretch">
              {items.map((item, i) => (item.group ?? "") === lane && (
                <div key={i} data-box="" className="flex min-h-0 min-w-0 flex-1 items-center" style={{ gap: u(22), padding: `${u(14)} ${u(28)}` }}>
                  <Node i={i} order={order + 1 + i} n={i + 1} size={66} fill={fill} />
                  <Enter order={order + 1 + i} role="body" className="min-w-0"><Words item={item} size={label} detail={detail} tone={toneOn(p.surface, p)} /></Enter>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Loop({ items, order }: DrawProps) {
  const { p, skin } = useDeck();
  const draw = useDraw();
  const [ref, { w, h }] = useBox();
  const n = items.length;
  const foot = 104, r = 34;
  const from = w - w / n / 2, to = w / n / 2, y = h - foot;
  return (
    <div className="flex h-full min-h-0 flex-col justify-center">
    <div ref={ref} className="relative min-h-0 flex-1" style={{ maxHeight: u(620) }}>
      <div data-box="" className="absolute inset-x-0 top-0 grid" style={{ bottom: pct(foot, h), gridTemplateColumns: Array(n).fill("minmax(0, 1fr)").join(" auto "), ...paired("1fr"), columnGap: u(14) }}>
        {items.map((item, i) => (
          <div key={i} className="contents">
            {i > 0 && <Arrow order={order + i} style={BOTH} />}
            <Card item={item} i={i} order={order + i} size={textScale(items, n)} number={item.icon ? undefined : i + 1} lined />
          </div>
        ))}
      </div>
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full" style={{ pointerEvents: "none" }}>
        <motion.path d={`M${from} ${y + 12}V${h - 10 - r}Q${from} ${h - 10} ${from - r} ${h - 10}H${to + r}Q${to} ${h - 10} ${to} ${h - 10 - r}V${y + 20}`} fill="none" stroke={p.accent2} strokeWidth={skin.stroke + 1} strokeLinecap="round" {...draw(order + n, 1)} />
        <motion.path d={`M${to - 18} ${y + 38}L${to} ${y + 16}L${to + 18} ${y + 38}`} fill="none" stroke={p.accent2} strokeWidth={skin.stroke + 1} strokeLinecap="round" strokeLinejoin="round" {...draw(order + n + 6, 0.3)} />
      </svg>
    </div>
    </div>
  );
}

/** Marcos que crescem: o tamanho do círculo acompanha a evolução. */
function Evolution({ items, order }: DrawProps) {
  const { p, skin } = useDeck();
  const draw = useDraw();
  const n = items.length;
  const size = (i: number) => 92 + (n > 1 ? i / (n - 1) : 1) * 168;
  const [label, detail] = textScale(items, n);
  return (
    <div data-box="" className="relative grid h-full min-h-0 content-center" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: u(32), rowGap: gap(30) }}>
      <div className="relative" style={{ gridColumn: "1 / -1", gridRow: 1, height: gap(270) }}>
        <svg aria-hidden viewBox="0 0 1720 270" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
          <motion.path d={`M${860 / n} ${270 - 46}Q1000 210 ${1720 - 860 / n} 130`} fill="none" stroke={p.line} strokeWidth={skin.stroke} vectorEffect="non-scaling-stroke" {...draw(order, 1)} />
        </svg>
      </div>
      {items.map((item, i) => (
        <div key={i} className="relative flex items-end justify-center" style={{ gridColumn: i + 1, gridRow: 1 }}>
          <Node i={i} order={order + i} item={item} n={i + 1} size={size(i)} fill={ramp(p, i + 1, n + 1)} />
        </div>
      ))}
      {items.map((item, i) => (
        <Enter key={i} order={order + i} role="body" style={{ gridColumn: i + 1, gridRow: 2 }}><Words item={item} align="center" size={label} detail={detail} /></Enter>
      ))}
    </div>
  );
}

/** Escada: cada avanço fica um degrau acima. */
function Progression({ items, order }: DrawProps) {
  const { p, skin } = useDeck();
  const n = items.length;
  const [label, detail] = textScale(items, n);
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: u(12) }}>
      {items.map((item, i) => {
        const fill = ramp(p, i + 1, n + 1);
        const tone = toneOn(fill, p);
        return (
          <div key={i} className="flex min-h-0 flex-col justify-end" style={{ rowGap: u(22) }}>
            <Enter data-box="" order={order + i} role="body" className="flex min-h-0 flex-1 flex-col justify-end" style={{ paddingRight: u(16) }}><Words item={item} size={label} detail={detail} /></Enter>
            <Block slot={itemSlot(i)} order={order + i} kind="growY" style={{ height: `${10 + (i * 36) / Math.max(1, n - 1)}%`, flexShrink: 0, background: fill, borderRadius: `${u(Math.min(18, skin.radius))} ${u(Math.min(18, skin.radius))} 0 0`, transformOrigin: "bottom", padding: `${u(12)} ${u(22)}`, fontFamily: skin.display, fontWeight: skin.strong, fontSize: u(34), lineHeight: 1.1, color: tone.ink }}><Mark>{i + 1}</Mark></Block>
          </div>
        );
      })}
    </div>
  );
}

// ── Ciclos e conceitos ───────────────────────────────────────────────

/** Roda com o texto de cada fase ao lado do seu ponto. */
function Cycle({ items, order, tall, subject }: DrawProps) {
  const { p, skin } = useDeck();
  const draw = useDraw();
  const [ref, { w, h }] = useBox();
  const n = items.length;
  const node = 40;
  // Ao lado do título não há duas margens: a lista fica toda à direita.
  const r = Math.max(90, Math.min(h / 2 - node - 6, tall ? w * 0.2 : w * 0.165));
  const right = tall ? n : Math.ceil(n / 2);
  const cx = tall ? r + node : w / 2, cy = h / 2;
  const angle = (i: number): number => {
    if (tall) return -Math.PI / 2 + (i / n) * Math.PI * 2;
    const onRight = i < right;
    const rows = onRight ? right : n - right;
    const row = onRight ? i : n - 1 - i;
    const dy = Math.max(-0.92, Math.min(0.92, ((row + 0.5) / rows - 0.5) * (h / r)));
    return onRight ? Math.asin(dy) : Math.PI - Math.asin(dy);
  };
  const at = (a: number, k = r) => ({ x: cx + k * Math.cos(a), y: cy + k * Math.sin(a) });
  const free = (node + 16) / r;
  const side = pct(cx - r - node - 44, w);
  const size = textScale(items, tall ? n / 1.6 : 2.6);
  return (
    <div ref={ref} className="relative h-full min-h-0">
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full">
        {items.map((_, i) => {
          const a = angle(i) + free;
          let b = angle((i + 1) % n) - free;
          while (b < a) b += Math.PI * 2;
          const from = at(a), to = at(b);
          // A ponta acompanha a direção da volta.
          const t = b + Math.PI / 2, head = 17;
          const wing = (s: number) => `${(to.x - head * Math.cos(t + s)).toFixed(1)} ${(to.y - head * Math.sin(t + s)).toFixed(1)}`;
          return (
            <g key={i} fill="none" stroke={p.accent} strokeWidth={skin.stroke + 1} strokeLinecap="round" strokeLinejoin="round">
              <motion.path d={`M${from.x.toFixed(1)} ${from.y.toFixed(1)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${to.x.toFixed(1)} ${to.y.toFixed(1)}`} {...draw(order + i + 1, 0.6)} />
              <motion.path d={`M${wing(0.62)}L${to.x.toFixed(1)} ${to.y.toFixed(1)}L${wing(-0.62)}`} {...draw(order + i + 4, 0.2)} />
            </g>
          );
        })}
      </svg>
      {items.map((item, i) => {
        const { x, y } = at(angle(i));
        return (
          <Node key={i} i={i} order={order + i} className="absolute" style={{ left: pct(x - node, w), top: pct(y - node, h) }} item={tall ? undefined : item} n={i + 1} size={node * 2} fixed />
        );
      })}
      {subject && (
        <div className="absolute flex items-center justify-center" style={{ left: pct(cx - r * 0.66, w), width: pct(r * 1.32, w), top: pct(cy - r * 0.6, h), height: pct(r * 1.2, h) }}>
          <Subject size={Math.min(44, r * 0.2)} order={order + 1}>{subject}</Subject>
        </div>
      )}
      {tall ? (
        <div data-box="" className="absolute inset-y-0 right-0 grid" style={{ left: pct(cx + r + node + 46, w), alignContent: "space-evenly", rowGap: gap(18) }}>
          {items.map((item, i) => (
            <Enter key={i} order={order + i} role="body" className="flex items-start" style={{ gap: u(20) }}>
              <T as="span" face="display" size={size[0]} color={p.accentText} style={{ lineHeight: 1.18 }}>{i + 1}</T>
              <Words item={item} size={size[0]} detail={size[1]} />
            </Enter>
          ))}
        </div>
      ) : (
        <>
          <div className="absolute inset-y-0 right-0" style={{ width: side }}><SideRows items={items.slice(0, right)} order={order} lines={false} size={size} /></div>
          <div className="absolute inset-y-0 left-0" style={{ width: side }}><SideRows items={items.slice(right).reverse()} order={order} start={right} lines={false} reverse align="right" size={size} /></div>
        </>
      )}
    </div>
  );
}

/** Conceito no centro, ideias ligadas a ele; ao lado do título, em leque. */
function ConceptMap({ items, order, tall, subject }: DrawProps) {
  const { p, skin } = useDeck();
  const draw = useDraw();
  const [ref, { w, h }] = useBox();
  const n = items.length;
  const r = Math.min(tall ? 140 : 168, h * (tall && n > 4 ? 0.22 : 0.3));
  const right = tall ? items : items.slice(0, Math.ceil(n / 2));
  const left = tall ? [] : items.slice(Math.ceil(n / 2));
  const cx = tall ? r : w / 2, cy = h / 2;
  const column = tall ? w - r * 2 - 110 : (w - r * 2) / 2 - 120;
  const wire = (row: number, rows: number, dir: 1 | -1) => {
    const y = ((row + 0.5) / rows) * h, x = dir > 0 ? w - column : column, x0 = cx + dir * r;
    return `M${x0} ${cy}C${x0 + dir * 70} ${cy} ${x - dir * 70} ${y} ${x} ${y}`;
  };
  const size = textScale(items, tall ? n / 1.8 : 2.6);
  const list = (group: VisualItem[], start: number, style: CSSProperties) => group.length > 0 && (
    <div className="absolute inset-y-0 grid" style={{ width: pct(column, w), gridTemplateRows: `repeat(${group.length}, minmax(0, 1fr))`, rowGap: gap(18), ...style }}>
      {group.map((item, i) => {
        const tone = skin.card(start + i);
        const inset = group.length > 3 ? 14 : 26;
        return (
          <div key={i} className="flex min-h-0 flex-col justify-center">
            <Block data-box="" slot={itemSlot(start + i)} order={order + 1 + start + i} className="min-h-0" style={{ background: tone.bg, borderRadius: u(Math.min(skin.radius, 24)), padding: `${gap(inset)} ${u(34)}`, ...skin.cardStyle }}>
              <Words item={item} tone={tone} size={size[0]} detail={size[1]} />
            </Block>
          </div>
        );
      })}
    </div>
  );
  return (
    <div ref={ref} className="relative h-full min-h-0">
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full">
        {right.map((_, i) => <motion.path key={`r${i}`} d={wire(i, right.length, 1)} fill="none" stroke={p.accent} strokeWidth={skin.stroke} {...draw(order + 1 + i, 0.6)} />)}
        {left.map((_, i) => <motion.path key={`l${i}`} d={wire(i, left.length, -1)} fill="none" stroke={p.accent} strokeWidth={skin.stroke} {...draw(order + 1 + right.length + i, 0.6)} />)}
      </svg>
      <Block slot="hub" order={order} kind="pop" data-box="" className="absolute flex items-center justify-center" style={{ left: pct(cx - r, w), top: pct(cy - r, h), width: pct(r * 2, w), height: pct(r * 2, h), borderRadius: u(r), background: p.accent, padding: u(26) }}>
        <Subject size={Math.min(40, r * 0.27)} color={p.onAccent} order={order + 1}>{subject}</Subject>
      </Block>
      {list(right, 0, { right: 0 })}
      {list(left, right.length, { left: 0 })}
    </div>
  );
}

// ── Comparações ──────────────────────────────────────────────────────

function Sides({ items, order, tall }: DrawProps) {
  const { p, skin } = useDeck();
  const fills = [p.surface2, p.accent, p.accent2];
  const [label, detail] = textScale(items, tall ? 1.6 : items.length).map((v) => v * (tall ? 1.1 : 1.3));
  // Lado a lado, o conteúdo fica no meio do bloco, e ícone e texto dividem as
  // faixas da grade: começam na mesma linha em todos os lados.
  const signs = items.some((i) => sceneIcon(i.icon)) ? 1 : 0;
  const space = `minmax(${gap(44)}, ${u(130)})`;
  const side: CSSProperties = tall ? { padding: `${gap(32)} ${u(60)}` } : { padding: `0 ${u(60)}`, display: "grid", gridRow: "1 / -1", gridTemplateRows: "subgrid", alignContent: "center" };
  return (
    <div data-box="" className="grid h-full min-h-0" style={tall ? { gridAutoRows: "minmax(auto, 1fr)", gap: gap(skin.space ?? 26) } : { gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`, gridTemplateRows: `${space} repeat(${signs + 1}, max-content) ${space}`, alignContent: "center", columnGap: gap(skin.space ?? 26) }}>
      {items.map((item, i) => {
        const tone = toneOn(fills[i % 3], p);
        const Icon = sceneIcon(item.icon);
        return (
          <Block key={i} data-b="" slot={itemSlot(i)} order={order + i} className={`flex justify-center ${tall && Icon ? "items-center" : "flex-col"}`} style={{ background: tone.bg, borderRadius: u(skin.radius), gap: gap(tall ? 44 : 24), ...side }}>
            {Icon && <div style={{ gridRow: 2 }}><Mark><Icon aria-hidden color={tone.accent} strokeWidth={1.6} style={{ width: gap(84), height: gap(84), flexShrink: 0 }} /></Mark></div>}
            <Words item={item} tone={tone} size={label} detail={detail} style={{ gap: gap(tall ? 12 : 20), flex: tall && Icon ? 1 : undefined, gridRow: signs + 2 }} />
          </Block>
        );
      })}
    </div>
  );
}

/** Antes discreto, depois em destaque; com pares, uma linha por mudança. */
function BeforeAfter(props: DrawProps) {
  const { items, rows, order, tall } = props;
  const { p, skin } = useDeck();
  if (rows.length >= 2) {
    return (
      <div className="grid h-full min-h-0" style={{ gridTemplateRows: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map((row, i) => (
          <Enter key={i} data-box="" order={order + i} role="body" className="grid min-h-0 items-center" style={{ gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1fr)", columnGap: u(40), borderTop: i ? `${u(2)} solid ${p.line}` : undefined }}>
            <T size={36} color={p.muted} style={{ textAlign: "right" }}>{row.from}</T>
            <Arrow order={order + i + 1} />
            <div>
              <T size={40} weight={700} style={{ lineHeight: 1.2 }}>{row.to}</T>
              {row.label && <T size={27} color={p.muted}>{row.label}</T>}
            </div>
          </Enter>
        ))}
      </div>
    );
  }
  if (items.length !== 2) return <Sequence {...props} />;
  const [label, detail] = textScale(items, tall ? 1.8 : 2.2);
  const panel = (item: VisualItem, after: boolean) => {
    const tone = toneOn(after ? p.accent : p.surface, p);
    return (
      <Block data-b="" slot={itemSlot(after ? 1 : 0)} order={order + (after ? 2 : 0)} className="flex flex-col justify-center" style={{ background: tone.bg, borderRadius: u(skin.radius), padding: `${gap(44)} ${u(60)}`, ...(tall ? {} : after ? { alignSelf: "stretch" } : { minHeight: "74%" }), border: after ? undefined : `${u(3)} solid ${p.line}` }}>
        <Words item={item} tone={after ? tone : { ...tone, ink: tone.muted }} size={label * (after ? 1.45 : 1.05)} detail={detail * (after ? 1.2 : 1)} style={{ gap: gap(20) }} />
      </Block>
    );
  };
  return (
    <div data-box="" className="grid h-full min-h-0" style={tall ? { gridTemplateRows: "minmax(auto, 1fr) auto minmax(auto, 1.3fr)", rowGap: u(12) } : { gridTemplateColumns: "minmax(0, 1fr) auto minmax(0, 1.4fr)", gridTemplateRows: atLeast(540), alignContent: "center", alignItems: "center", columnGap: u(24) }}>
      {panel(items[0], false)}
      <Arrow order={order + 1} down={tall} size={84} />
      {panel(items[1], true)}
    </div>
  );
}

/** Tabela por critério quando os dois lados respondem às mesmas perguntas. */
function Features({ items, groups, order }: DrawProps) {
  const { p, skin } = useDeck();
  const key = (s: string) => s.toLowerCase().trim();
  const labels = [...new Map(items.map((i) => [key(i.label), i.label])).entries()];
  const cell = (k: string, g: string) => items.find((i) => key(i.label) === k && i.group === g);
  const size = textScale(items, items.length / 1.6);
  const matrix = labels.filter(([k]) => groups.every((g) => cell(k, g))).length >= 2;
  const head = (g: string, i: number) => {
    const tone = toneOn(i ? p.accent : p.surface2, p);
    return (
      <Block key={g} slot={itemSlot(i)} order={order + i} role="label" style={{ background: tone.bg, borderRadius: `${u(skin.radius)} ${u(skin.radius)} 0 0`, padding: `${u(20)} ${u(30)}` }}>
        <T as="h3" face="display" size={40} color={tone.ink} style={{ lineHeight: 1.15 }}>{g}</T>
      </Block>
    );
  };
  if (!matrix) {
    return (
      <div className="grid h-full min-h-0" style={{ gridTemplateColumns: `repeat(${groups.length}, minmax(0, 1fr))`, gridTemplateRows: "auto minmax(0, 1fr)", columnGap: u(32) }}>
        {groups.map(head)}
        {groups.map((g, s) => (
          <div key={g} data-box="" className="flex min-h-0 flex-col" style={{ background: p.surface, borderRadius: `0 0 ${u(skin.radius)} ${u(skin.radius)}`, padding: `${u(12)} ${u(30)}`, justifyContent: "space-evenly" }}>
            {items.filter((i) => i.group === g).map((item, i) => (
              <Enter key={i} order={order + 2 + i + s} role="body"><Words item={item} tone={toneOn(p.surface, p)} size={size[0]} detail={size[1]} /></Enter>
            ))}
          </div>
        ))}
      </div>
    );
  }
  return (
    <div data-box="" className="grid h-full min-h-0" style={{ gridTemplateColumns: `minmax(0, 0.7fr) repeat(${groups.length}, minmax(0, 1fr))`, gridTemplateRows: `auto repeat(${labels.length}, minmax(auto, 1fr))`, columnGap: u(16) }}>
      <span />
      {groups.map(head)}
      {labels.map(([k, label], r) => (
        <div key={k} className="contents">
          <T as="div" size={size[1] + 3} weight={700} order={order + 2 + r} style={{ alignSelf: "stretch", display: "flex", alignItems: "center", borderBottom: `${u(2)} solid ${p.line}`, padding: `${gap(12)} ${u(20)} ${gap(12)} 0`, lineHeight: 1.2 }}>{label}</T>
          {groups.map((g, s) => {
            const item = cell(k, g);
            return (
              <T key={g} as="div" size={size[1] + 2} order={order + 2 + r} color={s ? p.ink : p.muted} weight={s ? 600 : 400} style={{ alignSelf: "stretch", display: "flex", alignItems: "center", background: p.surface, borderBottom: `${u(2)} solid ${p.line}`, padding: `${gap(12)} ${u(30)}`, lineHeight: 1.28 }}>
                {item ? [valueOf(item), item.detail].filter(Boolean).join(" · ") || "Sim" : "–"}
              </T>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** Círculos com área proporcional ao valor. */
function Scale({ items, order }: DrawProps) {
  const { p } = useDeck();
  const [ref, { w, h }] = useBox();
  const n = items.length;
  const max = Math.max(...items.map((i) => i.value ?? 0), 1);
  const widest = Math.min(h * 0.56, (w / n) * 0.92);
  const size = textScale(items, n);
  return (
    <div ref={ref} data-box="" className="grid h-full min-h-0 content-center" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, columnGap: u(24), rowGap: gap(24) }}>
      {items.map((item, i) => {
        const d = Math.max(14, Math.sqrt(Math.max(0, item.value ?? 0) / max) * widest);
        return (
          <div key={i} className="flex items-end justify-center" style={{ gridColumn: i + 1, gridRow: 1 }}>
            <Piece slot={itemSlot(i)} order={order + i} style={{ width: u(d), height: u(d), borderRadius: u(d / 2), background: (item.value ?? 0) === max ? p.accent : ramp(p, 1, 3) }} />
          </div>
        );
      })}
      {items.map((item, i) => <Enter key={i} order={order + i + 1} role="body" style={{ gridColumn: i + 1, gridRow: 2 }}><Words item={item} align="center" size={size[0]} detail={size[1]} /></Enter>)}
    </div>
  );
}

// ── Hierarquias ──────────────────────────────────────────────────────

function Slices({ items, order, shape, inside }: { items: VisualItem[]; order: number; shape: (i: number) => string; inside: boolean }) {
  const { p } = useDeck();
  const n = items.length;
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateRows: `repeat(${n}, minmax(0, 1fr))`, rowGap: u(8) }}>
      {items.map((item, i) => {
        const fill = ramp(p, i + 1, n + 1);
        const text = inside ? item.label : valueOf(item);
        return (
          <Block key={i} slot={itemSlot(i)} order={order + i} kind="fade" data-box="" className="relative flex min-h-0 items-center justify-center" art={<svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d={shape(i)} fill={fill} /></svg>}>
            {text && <T as="div" face="display" size={n > 4 ? 36 : 44} color={toneOn(fill, p).ink} className="relative" style={{ textAlign: "center", lineHeight: 1.12, maxWidth: "36%" }}>{text}</T>}
          </Block>
        );
      })}
    </div>
  );
}

function Funnel({ items, order, tall }: DrawProps) {
  const n = items.length;
  const edge = (i: number) => (i / n) * 29;
  const inside = items.every((i) => i.label.length <= 16);
  const beside = !inside || items.some((i) => i.detail || valueOf(i));
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateColumns: beside ? `minmax(0, ${tall ? 1 : 1.1}fr) minmax(0, 1fr)` : "minmax(0, 1fr)", columnGap: u(48) }}>
      <Slices items={items} order={order} inside={inside} shape={(i) => `M${edge(i)} 0H${100 - edge(i)}L${100 - edge(i + 1)} 100H${edge(i + 1)}Z`} />
      {beside && (inside ? <DetailRows items={items} order={order + 1} /> : <SideRows items={items.map((i) => ({ ...i, value: undefined }))} order={order + 1} size={textScale(items, n * 0.7)} />)}
    </div>
  );
}

/** Explicações alinhadas às fatias quando o nome já está dentro delas. */
function DetailRows({ items, order }: { items: VisualItem[]; order: number }) {
  const { p } = useDeck();
  return (
    <div className="grid h-full min-h-0" style={{ gridTemplateRows: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((item, i) => (
        <Enter key={i} data-box="" order={order + i} role="body" className="flex min-h-0 items-center" style={{ gap: u(26), borderTop: i ? `${u(2)} solid ${p.line}` : undefined }}>
          {valueOf(item) && <T as="div" face="display" size={48} color={p.accentText} style={{ whiteSpace: "nowrap", lineHeight: 1.1 }}>{valueOf(item)}</T>}
          {item.detail && <T size={textScale(items, items.length * 0.7)[1]} style={{ lineHeight: 1.34 }}>{item.detail}</T>}
        </Enter>
      ))}
    </div>
  );
}

function Pyramid({ items, order, tall }: DrawProps) {
  const { p } = useDeck();
  const enter = useEnter();
  const draw = useDraw();
  const [ref, { w, h }] = useBox();
  const n = items.length;
  const base = tall ? w * 0.44 : Math.min(w * 0.46, h * 1.25);
  const text = base + 56;
  const space = 7;
  return (
    <div ref={ref} className="relative h-full min-h-0">
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full">
        {items.map((_, i) => {
          const y0 = (i / n) * h + (i ? space / 2 : 0), y1 = ((i + 1) / n) * h - (i < n - 1 ? space / 2 : 0);
          const half = (y: number) => (y / h) * (base / 2);
          const mid = (y0 + y1) / 2;
          return (
            <g key={i}>
              <motion.path {...enter(order + n - 1 - i, "card", "fade")} d={`M${base / 2 - half(y0)} ${y0}H${base / 2 + half(y0)}L${base / 2 + half(y1)} ${y1}H${base / 2 - half(y1)}Z`} fill={ramp(p, n - i, n + 1)} />
              <motion.path d={`M${base / 2 + half(mid) + 14} ${mid}H${text - 18}`} stroke={p.line} strokeWidth={3} fill="none" {...draw(order + n - i, 0.4)} />
            </g>
          );
        })}
      </svg>
      <div className="absolute inset-y-0 right-0" style={{ left: pct(text, w) }}><SideRows items={items} order={order} lines={false} reverse size={textScale(items, n * 0.8)} /></div>
    </div>
  );
}

/** Placas empilhadas, da camada de cima à de baixo. */
function LayerStack({ items, order, tall }: DrawProps) {
  const { p } = useDeck();
  const enter = useEnter();
  const draw = useDraw();
  const [ref, { w, h }] = useBox();
  const n = items.length;
  const half = Math.min(tall ? w * 0.22 : w * 0.21, h * 0.62);
  const text = half * 2 + 66;
  const thick = 20;
  // Placas empilhadas com folga igual; o fio liga cada uma à sua linha de texto.
  const slope = Math.min(half * 0.46, h * 0.2);
  const center = (i: number) => slope + 4 + (n > 1 ? i / (n - 1) : 0.5) * (h - 2 * slope - thick - 8);
  return (
    <div ref={ref} className="relative h-full min-h-0">
      <svg aria-hidden viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full">
        {items.map((_, k) => n - 1 - k).map((i) => {
          const y = center(i), fill = ramp(p, n - i - 1, n), row = ((i + 0.5) / n) * h;
          const face = (dy: number) => `${half} ${y - slope + dy}L${half * 2} ${y + dy}L${half} ${y + slope + dy}L0 ${y + dy}Z`;
          return (
            <motion.g key={i} {...enter(order + n - 1 - i, "card", "rise")}>
              <path d={`M0 ${y}L${half} ${y + slope}L${half * 2} ${y}V${y + thick}L${half} ${y + slope + thick}L0 ${y + thick}Z`} fill={mixColors(fill, "#000000", 0.24)} />
              <path d={`M${face(0)}`} fill={fill} stroke={p.bg} strokeWidth={3} />
              <motion.path d={`M${half * 2 + 12} ${y + thick / 2}L${text - 18} ${row}`} stroke={p.line} strokeWidth={3} fill="none" {...draw(order + n - i, 0.4)} />
            </motion.g>
          );
        })}
      </svg>
      <div className="absolute inset-y-0 right-0" style={{ left: pct(text, w) }}><SideRows items={items} order={order} lines={false} reverse size={textScale(items, n * 0.8)} /></div>
    </div>
  );
}

// ── Escolha do desenho ───────────────────────────────────────────────

const DRAWINGS: Record<DeckDiagram, (props: DrawProps) => JSX.Element> = {
  TIMELINE: Timeline, PROCESS_FLOW: ProcessFlow, STEP_BY_STEP: StepByStep, SEQUENCE: Sequence, PIPELINE: Pipeline, WORKFLOW: Workflow,
  CYCLE: Cycle, LOOP: Loop, EVOLUTION: Evolution, PROGRESSION: Progression,
  SIDE_BY_SIDE: Sides, BEFORE_AFTER: BeforeAfter, FEATURE_COMPARISON: Features, SCALE_COMPARISON: Scale,
  FUNNEL: Funnel, PYRAMID: Pyramid, CONCEPTUAL_MODEL: ConceptMap, LAYERED_VIEW: LayerStack,
};

export function Diagram({ visual, order = 2, tall = false }: { visual: SceneVisual; order?: number; tall?: boolean }) {
  const Draw = DRAWINGS[visual.command as DeckDiagram];
  const { nodes, rows, groups } = analyzeItems(visual.items);
  // Em coluna, cada item precisa de uma linha legível: o texto em volta cede antes.
  const lines = groups.length > 1 ? nodes.length / groups.length + 1 : nodes.length;
  return (
    <div data-b="" className="h-full" style={{ minHeight: room(tall ? lines * 84 : 400) }}>
      <Draw items={nodes} rows={rows} groups={groups} subject={visual.subject} order={order} tall={tall} />
    </div>
  );
}
