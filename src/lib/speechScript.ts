// Modelo único do roteiro de falas.
//
// Antes, cada formato (TXT, PDF, DOCX, impressão) montava o roteiro do seu
// jeito a partir de presenters_data — e todos listavam TODOS os
// apresentadores em TODO slide, com "(silêncio neste slide)" para quem não
// fala, a âncora de transição antes da própria fala e nenhuma noção de
// tempo. Aqui o roteiro é montado uma vez, já limpo, e os formatos só o
// desenham:
//   • em cada slide, só quem fala (na ordem dos apresentadores);
//   • a transição vem DEPOIS da fala, como passagem de vez para o próximo;
//   • duração estimada por fala, por slide, por apresentador e no total;
//   • recorte por apresentador ("só as minhas falas"), com a deixa de quem
//     fala antes.

export interface SpeechPresenterInput {
  id?: string;
  name?: string;
  exact_speech?: string;
  transition_anchor?: string;
}

export interface SpeechSlideInput {
  headline?: string | null;
  speaker_notes?: string | null;
  presenters_data?: SpeechPresenterInput[] | null;
}

export interface SpeechSegment {
  presenter: string;
  /** Posição do apresentador na ordem configurada (cor e numeração estáveis). */
  presenterIndex: number;
  text: string;
  /** Frase de passagem para o próximo apresentador (transition_anchor). */
  handoff?: string;
  /** Quem fala depois da passagem, quando muda de apresentador. */
  nextPresenter?: string;
  words: number;
  seconds: number;
}

export interface SpeechSlide {
  /** 1, 2, 3… */
  number: number;
  headline: string;
  segments: SpeechSegment[];
  notes?: string;
  /** Deixa: última frase de outro apresentador antes desta fala (recorte por apresentador). */
  cue?: { presenter: string; text: string };
  words: number;
  seconds: number;
  /** Minuto em que o slide começa (soma das falas anteriores). */
  startSeconds: number;
}

export interface SpeechPresenterSummary {
  name: string;
  index: number;
  slides: number[];
  words: number;
  seconds: number;
}

export interface SpeechScript {
  title: string;
  /** Recorte por apresentador, quando houver. */
  presenter?: string;
  slides: SpeechSlide[];
  presenters: SpeechPresenterSummary[];
  totalWords: number;
  totalSeconds: number;
  wordsPerMinute: number;
  hasNotes: boolean;
}

export interface BuildSpeechScriptOptions {
  title: string;
  slides: SpeechSlideInput[];
  /** Ordem configurada na apresentação; sem ela, a ordem em que aparecem. */
  presentersNames?: string[];
  /** Ritmo de fala em português (~140 palavras por minuto). */
  wordsPerMinute?: number;
  /** Só as falas deste apresentador. */
  presenter?: string;
  /** Inclui as notas do orador (speaker_notes). Padrão: true. */
  includeNotes?: boolean;
}

export const DEFAULT_WPM = 140;

export const countWords = (s?: string | null): number => (s ?? "").trim().split(/\s+/).filter(Boolean).length;

/** Limpa espaços sem perder parágrafos. */
export function cleanSpeech(s?: string | null): string {
  return (s ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 75 → "1:15"; 3725 → "1:02:05". */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** 45 → "45 s"; 80 → "1 min 20 s"; 600 → "10 min". */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  const rest = s % 60;
  return rest ? `${m} min ${rest} s` : `${m} min`;
}

export function buildSpeechScript({
  title,
  slides,
  presentersNames = [],
  wordsPerMinute = DEFAULT_WPM,
  presenter,
  includeNotes = true,
}: BuildSpeechScriptOptions): SpeechScript {
  const wpm = wordsPerMinute > 0 ? wordsPerMinute : DEFAULT_WPM;
  const secondsFor = (words: number) => Math.round((words / wpm) * 60);

  // Ordem dos apresentadores: a configurada, depois quem só aparece nos dados.
  const order: string[] = [];
  const indexOf = (name: string) => {
    let i = order.indexOf(name);
    if (i < 0) { order.push(name); i = order.length - 1; }
    return i;
  };
  presentersNames.map((n) => (n ?? "").trim()).filter(Boolean).forEach(indexOf);

  // 1) Falas de cada slide, só de quem fala.
  const full: SpeechSlide[] = slides.map((s, i) => {
    const entries = Array.isArray(s?.presenters_data) ? s.presenters_data : [];
    const segments: SpeechSegment[] = [];
    entries.forEach((p, k) => {
      const text = cleanSpeech(p?.exact_speech);
      const handoff = cleanSpeech(p?.transition_anchor);
      if (!text && !handoff) return;
      const name = (p?.name ?? "").trim() || presentersNames[k] || `Apresentador ${k + 1}`;
      const words = countWords(text);
      segments.push({ presenter: name, presenterIndex: indexOf(name), text, handoff: handoff || undefined, words, seconds: secondsFor(words) });
    });
    segments.sort((a, b) => a.presenterIndex - b.presenterIndex);
    const notes = includeNotes ? cleanSpeech(s?.speaker_notes) : "";
    const words = segments.reduce((n, x) => n + x.words, 0);
    return {
      number: i + 1,
      headline: (s?.headline ?? "").trim() || "(sem título)",
      segments,
      notes: notes || undefined,
      words,
      seconds: secondsFor(words),
      startSeconds: 0,
    };
  });

  // 2) Passagem de vez: quem fala depois de cada segmento, quando muda.
  const flat = full.flatMap((s) => s.segments);
  flat.forEach((seg, k) => {
    const after = flat.slice(k + 1).find((x) => x.text);
    if (after && after.presenter !== seg.presenter) seg.nextPresenter = after.presenter;
  });

  // 3) Início de cada slide no relógio da apresentação inteira.
  let clock = 0;
  for (const s of full) { s.startSeconds = clock; clock += s.seconds; }

  // 4) Resumo por apresentador (sempre da apresentação inteira).
  const summary = new Map<string, SpeechPresenterSummary>();
  for (const name of order) summary.set(name, { name, index: indexOf(name), slides: [], words: 0, seconds: 0 });
  for (const s of full) {
    for (const seg of s.segments) {
      const sum = summary.get(seg.presenter)!;
      if (seg.text && !sum.slides.includes(s.number)) sum.slides.push(s.number);
      sum.words += seg.words;
      sum.seconds += seg.seconds;
    }
  }

  // 5) Recorte por apresentador: só os slides em que ele fala, com a deixa.
  let out = full;
  if (presenter) {
    let lastOther: { presenter: string; text: string } | undefined;
    out = [];
    for (const s of full) {
      const mine = s.segments.filter((x) => x.presenter === presenter);
      if (mine.some((x) => x.text || x.handoff)) {
        out.push({
          ...s,
          segments: mine,
          cue: lastOther && lastOther.presenter !== presenter ? lastOther : undefined,
          words: mine.reduce((n, x) => n + x.words, 0),
          seconds: mine.reduce((n, x) => n + x.seconds, 0),
        });
      }
      // A deixa é a última coisa que outra pessoa diz: a passagem, se houver; senão o fim da fala.
      for (const seg of s.segments) {
        if (seg.presenter === presenter) { lastOther = undefined; continue; }
        const said = seg.handoff || lastSentence(seg.text);
        if (said) lastOther = { presenter: seg.presenter, text: said };
      }
    }
  }

  const totalWords = out.reduce((n, s) => n + s.words, 0);
  return {
    title: title.trim() || "Apresentação",
    presenter: presenter || undefined,
    slides: out,
    presenters: [...summary.values()].filter((p) => p.words > 0 || p.slides.length > 0).sort((a, b) => a.index - b.index),
    totalWords,
    totalSeconds: out.reduce((n, s) => n + s.seconds, 0),
    wordsPerMinute: wpm,
    hasNotes: out.some((s) => !!s.notes),
  };
}

/** Última frase de uma fala (para a deixa). */
export function lastSentence(text: string): string {
  const t = cleanSpeech(text).replace(/\s+/g, " ");
  if (!t) return "";
  // Sem lookbehind: o Safari antes do 16.4 nem carregaria o módulo.
  const re = /[.!?…]+\s+/g;
  let start = 0;
  for (let m = re.exec(t); m; m = re.exec(t)) {
    if (m.index + m[0].length < t.length) start = m.index + m[0].length;
  }
  const last = t.slice(start) || t;
  return last.length > 220 ? `…${last.slice(-217).trimStart()}` : last;
}

/** Notas do slide para o PowerPoint: falas (com passagem) e notas do orador. */
export function slideNotesText(slide: SpeechSlide | undefined, fallbackNotes?: string | null): string {
  if (!slide) return cleanSpeech(fallbackNotes);
  const parts: string[] = [];
  for (const seg of slide.segments) {
    if (seg.text) parts.push(`${seg.presenter.toUpperCase()} (~${formatDuration(seg.seconds)})\n${seg.text}`);
    if (seg.handoff) parts.push(`» Passagem${seg.nextPresenter ? ` para ${seg.nextPresenter}` : ""}: ${seg.handoff}`);
  }
  const notes = slide.notes ?? cleanSpeech(fallbackNotes);
  if (notes) parts.push(`${parts.length ? "NOTAS\n" : ""}${notes}`);
  return parts.join("\n\n");
}
