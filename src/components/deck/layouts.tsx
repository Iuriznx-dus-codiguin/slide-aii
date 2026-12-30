// Desenha o miolo do slide no esqueleto comum, igual para todos os modelos. O
// que vira protagonista e onde ele fica vem de _shared/arrangement.ts, a mesma
// conta que o compositor usa para não repetir o slide anterior.
import { useMemo, type ReactNode } from "react";
import { arrangementOf, canDraw, cardsFrom, photoOf, type Place } from "../../../supabase/functions/_shared/arrangement.ts";
import { sanitizeChart, type ChartSpec } from "../../../supabase/functions/_shared/chartSpec.ts";
import { Body, Bullets, CardGrid, MetricGrid, openingOf, Photo } from "./blocks";
import { ChartFigure, ChartKpi } from "./chart";
import { Diagram } from "./diagrams";
import { BigNumber, Enter, gap, T, tie, Title, u, useDeck, volumeOf } from "./kit";
import { useLook } from "./look";
import { Lead } from "./words";

/** Título e linha de apoio; embaixo dele vem o miolo, então o texto vai ao lado. */
function HeadRow({ aside }: { aside?: ReactNode }) {
  const { c } = useDeck();
  const { Eyebrow } = useLook();
  return (
    <div className={`grid ${aside && volumeOf(c) > 40 ? "items-start" : "items-end"}`} style={{ gridTemplateColumns: aside ? "minmax(0, 1.15fr) minmax(0, 1fr)" : "minmax(0, 1fr)", columnGap: u(80) }}>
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
function Extras({ order = 5, small }: { order?: number; /** Ao lado de um desenho. */ small?: boolean }) {
  const { c, p } = useDeck();
  return (
    <>
      {c.stat_value && (
        <div className="flex flex-col" style={{ gap: gap(8) }}>
          <BigNumber value={c.stat_value} size={small ? 84 : 130} order={order} />
          {c.stat_label && <T size={32} color={p.muted} order={order + 1} role="label">{c.stat_label}</T>}
        </div>
      )}
      {c.quote_text && (
        <Enter order={order} role="quote" style={{ borderLeft: `${u(8)} solid ${p.accent}`, paddingLeft: u(34) }}>
          <T face="display" size={small ? 32 : 38} style={{ lineHeight: 1.3 }}>{c.quote_text}</T>
          {c.quote_author && <T size={28} color={p.muted} style={{ marginTop: gap(8) }}>{c.quote_author}</T>}
        </Enter>
      )}
    </>
  );
}

const columnsFor = (n: number) => (n <= 4 ? n : 3);

export function Framed() {
  const deck = useDeck();
  const { c, p } = deck;
  const { Frame } = useLook();
  const { block, place: where } = arrangementOf(deck);
  const place = where as Place;
  const chartKey = c.chart ? JSON.stringify(c.chart) : "";
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const chart = useMemo<ChartSpec | null>(() => sanitizeChart(c.chart), [chartKey]);
  const photo = photoOf(c);
  // Com a foto ao lado, a coluna do texto é estreita.
  const narrow = place === "photo-left" || place === "photo-right";
  const bullets = c.bullets ?? [];
  const more = bullets.length > 0 || !!c.stat_value || !!c.quote_text;
  const text = !!c.body_text || more;
  // Texto que acompanha um desenho: fica na coluna do título ou ao lado dele.
  const notes = (size = 30, small = true) => (
    <>
      <Body size={size} order={2} />
      {bullets.length > 0 && <Bullets items={bullets} size={size} order={3} />}
      <Extras small={small} />
    </>
  );
  const beside = text && <div className="flex min-w-0 flex-col" style={{ gap: gap(narrow ? 20 : 12) }}>{narrow && <HeadRow />}{notes(29)}</div>;
  const drawn = (main: ReactNode, flush = false) => (
    <Frame
      place={place} fill flush={flush}
      photo={photo && <Photo url={photo.image_url} className="h-full" />}
      // Na coluna estreita, o texto vem embaixo do título, não ao lado.
      head={place === "beside" ? <HeadColumn>{notes()}</HeadColumn> : narrow && beside ? beside : <HeadRow aside={beside || undefined} />}
      main={main}
    />
  );

  if (canDraw(c.visual)) return drawn(<Diagram visual={c.visual} tall={place !== "under"} />);
  if (chart) {
    if (place !== "under") {
      return (
        <Frame
          place={place} fill
          photo={photo && <Photo url={photo.image_url} className="h-full" />}
          // Com foto e texto a coluna já está cheia, e o número está no gráfico.
          head={<HeadColumn size={70}>{!(photo && text) && <ChartKpi chart={chart} order={2} />}{notes()}</HeadColumn>}
          main={<ChartFigure chart={chart} width={980} className="h-full" />}
        />
      );
    }
    return (
      <Frame
        place="under" fill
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
  if (c.metrics?.length) return drawn(<MetricGrid items={c.metrics} feature={block === "metrics-lead"} />, true);
  if (c.cards?.length) return drawn(<CardGrid items={c.cards} columns={place === "under" ? columnsFor(c.cards.length) : c.cards.length > 3 ? 2 : 1} />, true);

  if (photo && block === "video") {
    // Ao lado do título, a tela tem a proporção do vídeo; embaixo, é de cinema.
    return drawn(place === "beside"
      ? <div className="flex h-full flex-col justify-center"><Photo url={photo.image_url} style={{ width: "100%", aspectRatio: "16 / 9", maxHeight: "100%" }} /></div>
      : <Photo url={photo.image_url} className="h-full" />);
  }
  if (photo) {
    const bleed = c.layout_variant === "b";
    return (
      <Frame
        place={place} bleed={bleed}
        photo={<Photo url={photo.image_url} radius={bleed ? 0 : undefined} className="h-full" />}
        head={<HeadColumn size={78} />}
        main={text ? notes(volumeOf(c) > 60 ? 31 : 36, false) : undefined}
      />
    );
  }
  if (block === "cards") {
    const cards = cardsFrom(bullets)!;
    return place === "under"
      ? <Frame place="under" fill flush head={<HeadRow />} main={<CardGrid items={cards} columns={columnsFor(cards.length)} numbered />} />
      : <Frame place="beside" fill flush head={<HeadColumn />} main={<CardGrid items={cards} columns={cards.length > 3 ? 2 : 1} numbered />} />;
  }

  const words = (
    <>
      <Body />
      {bullets.length > 0 && <Bullets items={bullets} columns={place === "under" && bullets.length >= 4 && !c.body_text ? 2 : 1} order={3} />}
      <Extras />
    </>
  );
  if (place === "center") return <Frame place="center" head={<HeadColumn size={92} center />} main={words} />;
  if (place === "beside") return <Frame place="beside" head={<HeadColumn size={84} />} main={words} />;
  // Texto corrido com lista, ou só texto corrido: um bloco de cada lado, sem
  // linha longa demais nem metade do slide vazia.
  const opening = more ? null : openingOf(c.body_text);
  // Uma frase só ocupa o lugar de destaque em vez de sobrar no meio do vazio.
  if (!more && !opening && c.body_text && c.body_text.length <= 150) {
    return <Frame place="under" head={<HeadRow />} main={<T face="display" size={c.body_text.length <= 80 ? 78 : 64} order={2} style={{ lineHeight: 1.2, maxWidth: u(1420), textWrap: "balance" }}>{tie(c.body_text)}</T>} />;
  }
  return (
    <Frame
      place="under" head={<HeadRow />}
      main={(c.body_text && more) || opening ? (
        <div className="grid items-center" style={{ gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)", columnGap: u(88) }}>
          {opening ? <T face="display" size={56} order={2} style={{ lineHeight: 1.22, textWrap: "balance" }}>{tie(opening[0])}</T> : <Body />}
          {opening ? <T size={36} order={3} color={p.muted} style={{ lineHeight: 1.48 }}>{opening[1]}</T> : <div className="flex flex-col" style={{ gap: gap(24) }}>{bullets.length > 0 && <Bullets items={bullets} order={3} />}<Extras /></div>}
        </div>
      ) : words}
    />
  );
}
