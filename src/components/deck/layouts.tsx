// Decide o que o slide mostra e em que lugar, igual para todos os modelos.
//
// O modelo de página pedido só vale quando o conteúdo sustenta: sem cartões,
// `cards` vira texto; sem foto, `full-image` também. E o que o slide tem nunca
// some: foto, número, citação e lista aparecem em qualquer modelo de página.
import { useMemo, type ReactNode } from "react";
import { sanitizeChart, type ChartSpec } from "../../../supabase/functions/_shared/chartSpec.ts";
import type { CardItem } from "../../../supabase/functions/_shared/deckFields.ts";
import { Body, Bullets, CardGrid, galleryOf, MetricGrid, openingOf, Photo, photoOf, splitBullet } from "./blocks";
import { ChartFigure, ChartKpi } from "./chart";
import { canDraw, Diagram, drawsBeside } from "./diagrams";
import { BigNumber, Enter, gap, T, Title, u, useDeck, volumeOf, type Deck } from "./kit";
import { useLook, type SceneName } from "./look";
import { Foot, Lead } from "./scenes";

/**
 * Cena de slide inteiro deste slide, ou null quando ele usa o esqueleto comum.
 * A cena só vale quando mostra tudo o que o slide tem.
 */
export function sceneOf({ type, layout, c }: Pick<Deck, "type" | "layout" | "c">): SceneName | null {
  if (type === "title_slide" || layout === "title-only" || layout === "split-hero") return "cover";
  if (layout === "gallery" && galleryOf(c).length >= 2) return "gallery";
  if (canDraw(c.visual) || c.chart || c.cards?.length || c.metrics?.length) return null;
  const list = !!c.bullets?.length, stat = !!c.stat_value, quote = !!c.quote_text;
  if (layout === "stat-highlight" && stat && !quote) return "stat";
  if (layout === "quote" && quote && !stat && !list) return "quote";
  if (stat || quote) return null;
  if (layout === "full-image" && photoOf(c)) return "full-image";
  if (layout === "closing") return "closing";
  if (list) return null;
  if (layout === "section" || layout === "statement") return layout;
  return c.body_text || photoOf(c) ? null : "statement";
}

/** Título e linha de apoio; embaixo dele vem o miolo, então o texto vai ao lado. */
function HeadRow({ aside }: { aside?: ReactNode }) {
  const { Eyebrow } = useLook();
  return (
    <div className="grid items-end" style={{ gridTemplateColumns: aside ? "minmax(0, 1.15fr) minmax(0, 1fr)" : "minmax(0, 1fr)", columnGap: u(80) }}>
      <div className="flex min-w-0 flex-col" style={{ gap: gap(16) }}>
        <Eyebrow />
        <Title size={66} lines={2} />
        <Lead size={33} />
      </div>
      {aside}
    </div>
  );
}

function HeadColumn({ children, size = 76, center }: { children?: ReactNode; size?: number; center?: boolean }) {
  const { Eyebrow } = useLook();
  return (
    <div className={`flex min-w-0 flex-col ${center ? "items-center" : ""}`} style={{ gap: gap(24) }}>
      <Eyebrow />
      <Title size={size} lines={5} />
      <Lead size={35} />
      {children}
    </div>
  );
}

/** Número e citação que o slide traz num modelo de página que não é o deles. */
function Extras({ order = 5 }: { order?: number }) {
  const { c, p } = useDeck();
  return (
    <>
      {c.stat_value && (
        <div className="flex flex-col" style={{ gap: gap(8) }}>
          <BigNumber value={c.stat_value} size={130} order={order} />
          {c.stat_label && <T size={32} color={p.muted} order={order + 1} role="label">{c.stat_label}</T>}
        </div>
      )}
      {c.quote_text && (
        <Enter order={order} role="quote" style={{ borderLeft: `${u(8)} solid ${p.accent}`, paddingLeft: u(34) }}>
          <T face="display" size={38} style={{ lineHeight: 1.3 }}>{c.quote_text}</T>
          {c.quote_author && <T size={28} color={p.muted} style={{ marginTop: gap(8) }}>{c.quote_author}</T>}
        </Enter>
      )}
    </>
  );
}

/** Lista curta vira cartão: mais visual e mais fácil de ler de longe. */
export function cardsFrom(bullets: string[]): CardItem[] | null {
  if (bullets.length < 2 || bullets.length > 6 || bullets.some((b) => b.length > 110)) return null;
  return bullets.map(splitBullet);
}

const columnsFor = (n: number) => (n <= 4 ? n : 3);

export function Framed() {
  const { c, layout, p } = useDeck();
  const { Frame } = useLook();
  const variant = c.layout_variant ?? "a";
  const chartKey = c.chart ? JSON.stringify(c.chart) : "";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const chart = useMemo<ChartSpec | null>(() => sanitizeChart(c.chart), [chartKey]);
  const photo = photoOf(c);
  const bullets = c.bullets ?? [];
  const foot = <Foot />;
  const text = !!c.body_text || bullets.length > 0;
  // Texto que acompanha um desenho: fica na coluna do título ou ao lado dele.
  const notes = (size = 30) => (
    <>
      <Body size={size} order={2} />
      {bullets.length > 0 && <Bullets items={bullets} size={size} order={3} />}
    </>
  );
  const drawn = (main: ReactNode, beside: boolean) => (
    <Frame
      place={photo ? "photo-right" : beside ? "beside" : "under"} fill
      photo={photo && <Photo url={photo.url} className="h-full" />}
      head={beside && !photo
        ? <HeadColumn>{notes()}<Extras /></HeadColumn>
        : <HeadRow aside={text && !photo ? <div className="flex flex-col" style={{ gap: gap(12) }}>{notes(29)}</div> : undefined} />}
      main={main} foot={foot}
    />
  );

  if (canDraw(c.visual)) {
    const beside = !!photo || drawsBeside(c.visual, variant);
    return drawn(<Diagram visual={c.visual} tall={beside} />, beside);
  }
  if (chart) {
    if (variant === "a" || photo) {
      return (
        <Frame
          place={photo ? "photo-right" : "beside"} fill foot={foot}
          photo={photo && <Photo url={photo.url} className="h-full" />}
          head={<HeadColumn size={70}><ChartKpi chart={chart} order={2} />{notes()}</HeadColumn>}
          main={<ChartFigure chart={chart} width={980} className="h-full" />}
        />
      );
    }
    return (
      <Frame
        place="under" fill foot={foot}
        head={<HeadRow aside={<div className="justify-self-end"><ChartKpi chart={chart} order={2} size={92} /></div>} />}
        main={(
          <div className="grid h-full min-h-0" style={{ gridTemplateColumns: text ? "minmax(0, 2.1fr) minmax(0, 1fr)" : "minmax(0, 1fr)", columnGap: u(64) }}>
            <ChartFigure chart={chart} width={text ? 1120 : 1700} className="h-full" />
            {text && <div data-box="" className="flex min-h-0 flex-col justify-center" style={{ gap: gap(22) }}>{notes(32)}</div>}
          </div>
        )}
      />
    );
  }
  if (c.metrics?.length) return drawn(<MetricGrid items={c.metrics} feature={variant === "b" && c.metrics.length > 1} />, false);
  if (c.cards?.length) {
    const beside = variant === "b" && c.cards.length <= 4;
    return drawn(<CardGrid items={c.cards} columns={photo || beside ? (c.cards.length > 3 ? 2 : 1) : columnsFor(c.cards.length)} />, beside);
  }

  if (photo) {
    return (
      <Frame
        place={layout === "image-left" ? "photo-left" : "photo-right"} bleed={variant === "b"} foot={foot}
        photo={<Photo url={photo.url} radius={variant === "b" ? 0 : undefined} className="h-full" />}
        head={<HeadColumn size={78} />}
        main={text || c.stat_value || c.quote_text ? <>{notes(volumeOf(c) > 60 ? 31 : 36)}<Extras /></> : undefined}
      />
    );
  }

  const cards = !c.body_text && !c.stat_value && !c.quote_text ? cardsFrom(bullets) : null;
  const words = (
    <>
      <Body />
      {bullets.length > 0 && <Bullets items={bullets} columns={variant === "a" && bullets.length >= 4 && !c.body_text ? 2 : 1} order={3} />}
      <Extras />
    </>
  );
  if (layout === "centered" && variant === "a") return <Frame place="center" foot={foot} head={<HeadColumn size={92} center />} main={words} />;
  if (cards && layout !== "title-content") {
    return variant === "a" || cards.length > 4
      ? <Frame place="under" fill foot={foot} head={<HeadRow />} main={<CardGrid items={cards} columns={columnsFor(cards.length)} numbered />} />
      : <Frame place="beside" fill foot={foot} head={<HeadColumn />} main={<CardGrid items={cards} columns={cards.length > 3 ? 2 : 1} numbered />} />;
  }
  if (variant === "b") return <Frame place="beside" foot={foot} head={<HeadColumn size={84} />} main={words} />;
  // Texto corrido com lista, ou só texto corrido: um bloco de cada lado, sem
  // linha longa demais nem metade do slide vazia.
  const more = bullets.length > 0 || !!c.stat_value || !!c.quote_text;
  const opening = more ? null : openingOf(c.body_text);
  // Uma frase só ocupa o lugar de destaque em vez de sobrar no meio do vazio.
  if (!more && !opening && c.body_text && c.body_text.length <= 150) {
    return <Frame place="under" foot={foot} head={<HeadRow />} main={<T face="display" size={c.body_text.length <= 80 ? 78 : 64} order={2} style={{ lineHeight: 1.2, maxWidth: u(1420), textWrap: "balance" }}>{c.body_text}</T>} />;
  }
  return (
    <Frame
      place="under" foot={foot} head={<HeadRow />}
      main={(c.body_text && more) || opening ? (
        <div className="grid items-center" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: u(88) }}>
          {opening ? <T face="display" size={56} order={2} style={{ lineHeight: 1.22, textWrap: "balance" }}>{opening[0]}</T> : <Body />}
          {opening ? <T size={36} order={3} color={p.muted} style={{ lineHeight: 1.48 }}>{opening[1]}</T> : <div className="flex flex-col" style={{ gap: gap(24) }}>{bullets.length > 0 && <Bullets items={bullets} order={3} />}<Extras /></div>}
        </div>
      ) : words}
    />
  );
}
