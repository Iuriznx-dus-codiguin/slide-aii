// Gráficos dos slides com marca: barras e textos em HTML (nítidos e editáveis
// no PPTX), linhas e fatias em SVG com a proporção real da caixa.
//
// Cores derivadas da paleta, com 3:1 sobre o fundo e distinguíveis com
// daltonismo (_shared/palette.ts). Poucos pontos: o valor vai direto na barra,
// sem eixo; série temporal rotula começo, pico e fim, com o eixo discreto.
import { motion } from "framer-motion";
import {
  chartHighlight, chartSummary, formatChartValue, isTemporalLabels, type ChartSpec,
} from "../../../supabase/functions/_shared/chartSpec.ts";
import { quieter } from "../../../supabase/functions/_shared/palette.ts";
import { itemSlot } from "./continuity";
import { BigNumber, Block, Count, delayOf, EASE_OUT, fs, gap, Piece, room, T, u, useBox, useDeck, useDraw, useEnter } from "./kit";
import { Source, useLabels } from "./blocks";

/** Fatias além da sexta viram "Outros": mais que isso não se distingue por cor. */
function slicesOf(chart: ChartSpec, others: string): { label: string; value: number }[] {
  const all = chart.labels.map((label, i) => ({ label, value: chart.values[i] }));
  if (all.length <= 6) return all;
  const small = new Set([...all].sort((a, b) => a.value - b.value).slice(0, all.length - 5));
  return [...all.filter((s) => !small.has(s)), { label: others, value: [...small].reduce((n, s) => n + s.value, 0) }];
}

/** Colunas com nomes que não cabem embaixo delas viram barras deitadas. */
function shapeOf(chart: ChartSpec, width: number): ChartSpec["type"] {
  if (chart.type !== "bar") return chart.type;
  const word = Math.max(...chart.labels.flatMap((l) => l.split(/\s+/)).map((w) => w.length));
  return word * 15 > width / chart.labels.length - 14 ? "horizontal-bar" : "bar";
}

/** Marcas redondas do eixo (0, 5, 10…), cobrindo o intervalo. */
export function ticksFor(min: number, max: number, count = 4): number[] {
  const span = max - min || Math.abs(max) || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw)!;
  const start = Math.floor(min / step) * step;
  const out: number[] = [];
  for (let v = start; out.length < 12; v += step) {
    out.push(+v.toFixed(10));
    if (v >= max) break;
  }
  return out;
}

function Columns({ chart, order }: { chart: ChartSpec; order: number }) {
  const { p } = useDeck();
  const max = Math.max(0, ...chart.values), min = Math.min(0, ...chart.values);
  const span = max - min || 1;
  const n = chart.values.length;
  // Altura útil descontando o rótulo acima (e abaixo, quando há negativo).
  const room = u(min < 0 ? 104 : 54);
  return (
    <div className="flex h-full min-h-0 w-full flex-col">
      <div className="relative grid min-h-0 flex-1" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {chart.values.map((v, i) => {
          const size = `calc((100% - ${room}) * ${(Math.abs(v) / span).toFixed(4)})`;
          const base = `calc((100% - ${room}) * ${(-min / span).toFixed(4)} + ${u(min < 0 ? 50 : 0)})`;
          return (
            <div key={i} className="relative" title={`${chart.labels[i]}: ${formatChartValue(v, chart.unit)}`}>
              <div className="absolute inset-x-0 mx-auto" style={{ width: `min(64%, ${u(104)})`, height: size, ...(v < 0 ? { top: `calc(100% - ${base})` } : { bottom: base }) }}>
                <Piece slot={itemSlot(i)} order={order + i} role="chart" kind="growY" className="h-full w-full" style={{ background: p.chart[0], transformOrigin: v < 0 ? "top" : "bottom", borderRadius: v < 0 ? `0 0 ${u(8)} ${u(8)}` : `${u(8)} ${u(8)} 0 0`, minHeight: u(3) }} />
                <div className="absolute inset-x-0 flex justify-center" style={v < 0 ? { top: "100%", marginTop: u(6) } : { bottom: "100%", marginBottom: u(6) }}>
                  <T as="div" size={n > 8 ? 26 : 32} weight={700} order={order + i + 1} kind="fade" role="label" className="flex-shrink-0 whitespace-nowrap" style={{ textAlign: "center", lineHeight: 1.2 }}>
                    <Count value={formatChartValue(v, chart.unit)} order={order + i} />
                  </T>
                </div>
              </div>
            </div>
          );
        })}
        <div className="absolute inset-x-0" style={{ bottom: `calc((100% - ${room}) * ${(-min / span).toFixed(4)} + ${u(min < 0 ? 50 : 0)})`, height: u(2), background: p.muted }} />
      </div>
      <div className="grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, marginTop: u(12), columnGap: u(8) }}>
        {chart.labels.map((l, i) => <T key={i} as="div" size={27} color={p.muted} style={{ textAlign: "center", lineHeight: 1.2 }}>{l}</T>)}
      </div>
    </div>
  );
}

function Rows({ chart, order }: { chart: ChartSpec; order: number }) {
  const { p } = useDeck();
  const max = Math.max(0, ...chart.values), min = Math.min(0, ...chart.values);
  const span = max - min || 1;
  const n = chart.values.length;
  const quiet = quieter(p.chart[0], p.plate);
  // Série no tempo não tem "o maior": todas as barras na mesma cor.
  const top = isTemporalLabels(chart.labels) ? null : max;
  return (
    <div className="grid h-full min-h-0 w-full" style={{ gridTemplateColumns: "minmax(0, max-content) minmax(0, 1fr)", gridAutoRows: "minmax(0, 1fr)", columnGap: u(24) }}>
      {chart.values.map((v, i) => (
        <div key={i} className="contents">
          <T as="div" size={n > 8 ? 26 : 30} className="self-center" style={{ maxWidth: u(330), lineHeight: 1.18, textAlign: "right" }}>{chart.labels[i]}</T>
          <div className="relative self-center" style={{ height: n > 8 ? "68%" : "58%", maxHeight: u(60) }} title={`${chart.labels[i]}: ${formatChartValue(v, chart.unit)}`}>
            <div className="absolute inset-y-0 flex items-center" style={{ left: `calc((100% - ${u(170)}) * ${((Math.min(0, v) - min) / span).toFixed(4)})`, width: `calc((100% - ${u(170)}) * ${(Math.abs(v) / span).toFixed(4)})` }}>
              <Piece slot={itemSlot(i)} order={order + i} role="chart" kind="growX" className="h-full w-full" style={{ background: top === null || v === top ? p.chart[0] : quiet, transformOrigin: v < 0 ? "right" : "left", borderRadius: v < 0 ? `${u(8)} 0 0 ${u(8)}` : `0 ${u(8)} ${u(8)} 0`, minWidth: u(3) }} />
              <T as="div" size={n > 8 ? 26 : 32} weight={700} order={order + i + 1} kind="fade" role="label" className="absolute whitespace-nowrap" style={{ left: "100%", marginLeft: u(14), lineHeight: 1.1 }}>
                <Count value={formatChartValue(v, chart.unit)} order={order + i} />
              </T>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function Line({ chart, order }: { chart: ChartSpec; order: number }) {
  const { p, still, skin } = useDeck();
  const draw = useDraw();
  const [ref, { w, h }] = useBox();
  const { values, labels, unit } = chart;
  const n = values.length;
  const low = Math.min(...values), high = Math.max(...values);
  // Área parte do zero; linha pode começar perto do menor valor, com o eixo à vista.
  const ticks = ticksFor(chart.type === "area" || low >= 0 && low < high * 0.5 ? Math.min(0, low) : low, high);
  const bottom = ticks[0], top = ticks[ticks.length - 1];
  const longest = Math.max(...ticks.map((t) => formatChartValue(t, unit).length));
  const left = 26 + longest * 15, right = 40 + formatChartValue(values[n - 1], unit).length * 19;
  const plot = { x: left, y: 26, w: Math.max(80, w - left - right), h: Math.max(60, h - 26 - 62) };
  const x = (i: number) => plot.x + (n > 1 ? (i / (n - 1)) * plot.w : 0);
  const y = (v: number) => plot.y + plot.h - ((v - bottom) / (top - bottom || 1)) * plot.h;
  const line = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const at = (px: number, py: number) => ({ left: `${((px / w) * 100).toFixed(3)}%`, top: `${((py / h) * 100).toFixed(3)}%` });
  const peak = values.indexOf(high);
  // Rótulos diretos só onde contam: começo, pico e fim.
  // O do começo foge da linha (abaixo, se ela sobe) e some se não há lugar.
  const rises = n > 1 && values[1] > values[0];
  const first = !rises || plot.y + plot.h - y(values[0]) > 70;
  const labelled = new Set([...(first ? [0] : []), n - 1, ...(peak > 0 && peak < n - 2 ? [peak] : [])]);
  // Nomes do eixo em passo regular, contado do fim: o último ponto sempre tem nome.
  const pace = plot.w / Math.max(1, n - 1);
  const word = Math.max(...labels.flatMap((l) => l.split(/\s+/)).map((s) => s.length));
  const least = Math.max(1, Math.ceil((word * 15 + 16) / pace));
  const every = [least, least + 1, least + 2].find((s) => (n - 1) % s === 0 && s * 2 < n) ?? least;
  const room = Math.min(220, pace * every - 8);
  return (
    <div ref={ref} className="relative h-full min-h-0 w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="absolute inset-0 h-full w-full" aria-hidden>
        {ticks.map((t) => <line key={t} x1={plot.x} x2={plot.x + plot.w} y1={y(t)} y2={y(t)} stroke={t === bottom ? p.muted : p.line} strokeWidth={2} />)}
        {chart.type === "area" && (
          <motion.path d={`${line}L${x(n - 1)},${y(bottom)}L${x(0)},${y(bottom)}Z`} fill={p.chart[0]} fillOpacity={0.16} {...(still ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.6, delay: delayOf(order + 6, skin.energy) } })} />
        )}
        <motion.path d={line} fill="none" stroke={p.chart[0]} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" {...draw(order, 1)} />
        {values.map((v, i) => (
          <motion.circle key={i} cx={x(i)} cy={y(v)} r={10} fill={p.chart[0]} stroke={p.plate} strokeWidth={4} {...(still ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { duration: 0.2, delay: delayOf(order, skin.energy) + (i / n) * 0.9, ease: EASE_OUT } })} />
        ))}
      </svg>
      {ticks.map((t) => (
        <T key={t} as="div" size={24} floor={24} color={p.muted} face="mono" className="absolute whitespace-nowrap" style={{ ...at(0, y(t)), width: `${(((plot.x - 16) / w) * 100).toFixed(3)}%`, marginTop: "-0.7em", textAlign: "right", lineHeight: 1.4 }}>{formatChartValue(t, unit)}</T>
      ))}
      {labels.map((l, i) => (n - 1 - i) % every === 0 && (
        <T key={i} as="div" size={26} color={p.muted} className="absolute" style={{ ...at(x(i), plot.y + plot.h + 16), marginLeft: u(-room / 2), width: u(room), textAlign: "center", lineHeight: 1.2 }}>{l}</T>
      ))}
      {values.map((v, i) => labelled.has(i) && (
        <T key={i} as="div" size={30} weight={700} order={order + 5 + i} kind="fade" role="label" className="absolute whitespace-nowrap" style={i === n - 1 ? { ...at(x(i) + 22, y(v)), marginTop: "-0.7em", lineHeight: 1.4 } : i === 0 ? { ...at(x(i) - 6, y(v)), marginTop: rises ? "0.45em" : "-1.95em", lineHeight: 1.4 } : { ...at(x(i), y(v)), marginTop: "-1.95em", marginLeft: u(-100), width: u(200), textAlign: "center", lineHeight: 1.4 }}>{formatChartValue(v, unit)}</T>
      ))}
    </div>
  );
}

function Slices({ chart, order }: { chart: ChartSpec; order: number }) {
  const { p, skin } = useDeck();
  const enter = useEnter();
  const slices = slicesOf(chart, useLabels().others);
  const total = slices.reduce((s, x) => s + x.value, 0) || 1;
  const hole = chart.type === "donut" ? 112 : 0;
  let turn = -Math.PI / 2;
  const at = (r: number, a: number) => `${(200 + r * Math.cos(a)).toFixed(2)},${(200 + r * Math.sin(a)).toFixed(2)}`;
  const share = (v: number) => `${Math.round((v / total) * 100)}%`;
  const biggest = slices.reduce((a, b) => (b.value > a.value ? b : a));
  return (
    <div className="flex h-full min-h-0 w-full items-center" style={{ gap: u(56) }}>
      <div className="relative h-full min-h-0 flex-shrink-0" style={{ aspectRatio: "1 / 1", maxWidth: "52%" }}>
        <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMid meet" className="absolute inset-0 h-full w-full" aria-hidden>
          {slices.map((s, i) => {
            const from = turn, to = (turn += (s.value / total) * Math.PI * 2 * 0.99999);
            const big = to - from > Math.PI ? 1 : 0;
            const d = `M${at(196, from)}A196,196 0 ${big} 1 ${at(196, to)}L${at(hole, to)}${hole ? `A${hole},${hole} 0 ${big} 0 ${at(hole, from)}` : ""}Z`;
            return <motion.path key={i} d={d} fill={p.chart[i]} stroke={p.plate} strokeWidth={4} {...enter(order + i, "chart", "fade")} />;
          })}
        </svg>
        {hole > 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <T as="div" face="display" size={76} order={order + 2} kind="fade" style={{ lineHeight: 1 }}><Count value={share(biggest.value)} /></T>
          </div>
        )}
      </div>
      <ul className="m-0 grid min-w-0 flex-1 list-none p-0" style={{ rowGap: gap(18) }}>
        {slices.map((s, i) => (
          <motion.li key={i} {...enter(order + 1 + i, "label")} className="flex items-baseline" style={{ gap: u(18), fontSize: fs(30), lineHeight: 1.25 }}>
            <span aria-hidden style={{ width: u(24), height: u(24), borderRadius: u(5), background: p.chart[i], flexShrink: 0 }} />
            <span className="min-w-0 flex-1">{s.label}</span>
            <strong style={{ fontWeight: 700 }}>{share(s.value)}</strong>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

/** Gráfico completo: título do que se mede, desenho e fonte. */
export function ChartFigure({ chart, order = 2, bare, className = "", width = 1000 }: { chart: ChartSpec; order?: number; bare?: boolean; className?: string; width?: number }) {
  const { p, skin, dynamic, still } = useDeck();
  const shape = shapeOf(chart, width);
  // No modo dinâmico o painel chega antes, e as barras viajam por cima dele.
  const apart = dynamic && !still;
  const Plot = shape === "bar" ? Columns : shape === "horizontal-bar" ? Rows : shape === "line" || shape === "area" ? Line : Slices;
  const panel = !bare || p.plate !== p.bg;
  return (
    <Block
      data-b="" slot={panel || apart ? "plate" : undefined} order={apart ? 0 : order} role="chart" kind="fade" className={`flex min-h-0 w-full flex-col ${className}`}
      style={{ minHeight: room(400), ...(panel ? { background: p.plate === p.bg ? p.bg2 : p.plate, borderRadius: u(skin.radius), padding: `${u(32)} ${u(36)} ${u(26)}`, ...skin.cardStyle } : {}) }}
    >
      <figure role="img" aria-label={chartSummary(chart)} className="m-0 flex min-h-0 flex-1 flex-col">
        {chart.title && <T as="div" size={30} weight={600} style={{ lineHeight: 1.3, marginBottom: u(20) }}>{chart.title}</T>}
        <div className="min-h-0 flex-1"><Plot chart={chart} order={order + 1} /></div>
        {chart.source && <Source text={chart.source} order={order + 6} style={{ marginTop: u(16) }} />}
      </figure>
    </Block>
  );
}

/** O número que resume o gráfico: último ponto e variação, maior valor ou maior fatia. */
export function ChartKpi({ chart, order = 2, size = 124, color, muted }: { chart: ChartSpec; order?: number; size?: number; color?: string; muted?: string }) {
  const { p, skin } = useDeck();
  const h = chartHighlight(chart);
  if (!h) return null;
  const shown = h.share !== undefined ? `${Math.round(h.share)}%` : formatChartValue(h.value, chart.unit);
  return (
    <div className="flex flex-col" style={{ gap: gap(6) }}>
      <BigNumber value={shown} size={size} color={color ?? (skin.title.color === p.accentText ? p.ink : p.accentText)} order={order} />
      <T as="div" size={28} color={muted ?? p.muted} order={order + 1} role="label" style={{ lineHeight: 1.3 }}>
        {h.label}
        {h.delta !== undefined && Math.abs(h.delta) >= 1 && <strong style={{ fontWeight: 700, marginLeft: u(14), whiteSpace: "nowrap" }}>{h.delta >= 0 ? "▲" : "▼"} {Math.abs(h.delta).toFixed(0)}%</strong>}
      </T>
    </div>
  );
}
