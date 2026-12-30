// Catálogo: um slide para cada modelo de página, variação, capa, gráfico e
// diagrama, com texto curto e no limite do que o compositor deixa passar. Os
// decks de content.ts mostram a apresentação real; aqui se garante que nenhum
// desenho fica sem conferência.
import { fitsBeside } from "../../supabase/functions/_shared/arrangement.ts";
import { designMark } from "../../supabase/functions/_shared/designModel.ts";
import { autoFontForContext } from "../../supabase/functions/_shared/typography.ts";
import type { BenchDeck } from "./decks.ts";
import { TYPE_DECKS, type Len } from "./content.ts";
import { PHOTO_NAMES } from "./photos.ts";

type Content = Record<string, unknown>;
const slugify = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/)[0];

const LABELS = ["Preparar o solo", "Escolher as mudas", "Regar cedo", "Cuidar em grupo", "Colher", "Repartir", "Registrar"];
const LONG_LABELS = ["Preparar o solo com adubo orgânico", "Escolher mudas adaptadas ao clima", "Regar cedo, antes do sol forte", "Dividir os cuidados entre famílias", "Colher no ponto certo de cada cultura", "Repartir a colheita com o bairro", "Registrar o que deu certo no ano"];
const DETAILS = ["Terra solta e adubada", "Hortaliças da estação", "Água no começo do dia", "Escala por semana", "No ponto certo", "Para o bairro", "Caderno da horta"];
const LONG_DETAILS = [
  "Misturar terra vegetal, composto e areia até a terra ficar solta e drenar bem depois da chuva",
  "Alface, couve e temperos crescem rápido e ajudam o grupo a ver resultado já no primeiro mês",
  "A água entra na terra antes de evaporar e a folha seca durante o dia, o que evita fungos",
  "Cada família assume um dia da semana, com uma lista de tarefas simples presa no portão",
  "Folhas novas têm mais sabor, e a planta volta a brotar quando o corte respeita o miolo",
  "O que sobra vai para a cozinha da escola e para os vizinhos que doaram terra e ferramentas",
  "Anotar datas, chuvas e pragas mostra o que repetir e o que mudar no próximo plantio",
];
const ICONS = ["Sprout", "Leaf", "Droplet", "Users", "Star", "Heart", "BookOpen"];

function slides(len: Len, photo: () => string): { slide_type: string; layout_template: string; content: Content }[] {
  const long = len === "longo";
  const t = (short: string, longer: string) => (long ? longer : short);
  const items = (n: number, icons = false) => Array.from({ length: n }, (_, i) => ({ label: t(LABELS[i], LONG_LABELS[i]), detail: t(DETAILS[i], LONG_DETAILS[i]), ...(icons ? { icon: ICONS[i] } : {}) }));
  const head = t("Horta do bairro", "Como uma horta comunitária muda a rotina de um bairro inteiro");
  const sub = t("Um terreno, muitas mãos", "O que o grupo aprendeu ao transformar um terreno vazio em comida para trinta famílias");
  const body = t("O terreno estava vazio havia dez anos.", "O terreno estava vazio havia dez anos e servia de depósito de entulho. Em três meses, um grupo de vizinhos limpou a área, montou doze canteiros e combinou uma escala de cuidados que funciona até hoje.");
  const bullets = t("Mais verde|Menos lixo|Vizinhos juntos|Comida fresca", "Mais verde: os canteiros baixam a temperatura da rua nas tardes de verão|Menos lixo: restos de cozinha viram adubo para os próprios canteiros|Vizinhos juntos: a escala de cuidados aproximou quem não se conhecia|Comida fresca: folhas e temperos colhidos no mesmo dia").split("|");
  const source = "Caderno de campo da horta, 2025";
  const aside = t("A colheita depende da chuva.", "A colheita varia com a chuva: nos meses secos, a produção cai e o grupo combina a divisão com antecedência.");
  const s = (layout: string, content: Content, type = "content") => ({ slide_type: type, layout_template: layout, content: { headline: head, ...content } });
  const both = (layout: string, content: Content, type?: string) => [s(layout, { ...content, layout_variant: "a" }, type), s(layout, { ...content, layout_variant: "b" }, type)];
  const chart = (type: string, labels: string[], values: number[], unit?: string) => ({ type, labels, values, unit, title: t("Colheita", "Quantidade colhida por canteiro ao longo do período"), source });
  const gallery = (n: number) => Array.from({ length: n }, (_, i) => ({ image_query: "garden", image_url: photo(), caption: t(LABELS[i], LONG_LABELS[i]) }));
  const out = [
    ...["split-hero", "full-bleed-image", "typographic-bold", "minimal-centered", "asymmetric-grid", "gradient-mesh"].flatMap((cover_variant, i) => [
      s("title-only", { subtitle: sub, cover_variant, layout_variant: i % 2 ? "b" : "a", image_url: photo() }, "title_slide"),
      s("title-only", { subtitle: sub, cover_variant, layout_variant: i % 2 ? "b" : "a" }, "title_slide"),
    ]),
    ...both("section", { subtitle: sub, section: 2 }), ...both("section", { subtitle: sub, section: 3, image_url: photo() }),
    ...both("statement", { subtitle: sub }), s("statement", { subtitle: sub, image_url: photo() }),
    ...both("quote", { quote_text: t("Quem planta junto volta a conversar.", "Quem planta junto volta a conversar, e quem conversa cuida melhor da rua, da escola e das pessoas que moram ao lado."), quote_author: "Moradora do bairro" }, "quote"),
    s("quote", { quote_text: "Quem planta junto volta a conversar.", quote_author: "Moradora do bairro", image_url: photo() }, "quote"),
    ...both("stat-highlight", { stat_value: t("30", "1.250 kg"), stat_label: t("famílias atendidas", "de hortaliças colhidas e divididas entre as famílias do bairro em doze meses"), source, body_text: t("", "O número soma os doze canteiros e não inclui o que foi doado para a escola.") }, "stat"),
    s("stat-highlight", { stat_value: "92%", stat_label: t("de aprovação", "das famílias querem continuar no próximo ano"), image_url: photo(), source }, "stat"),
    ...both("closing", { body_text: body, bullets: bullets.slice(0, 3), references: ["Caderno de campo da horta, 2025", "Relatório anual da associação de moradores, 2025", "Guia de hortas urbanas da prefeitura, 2024"] }, "conclusion"),
    s("closing", { body_text: body, image_url: photo() }, "conclusion"),
    ...both("full-image", { subtitle: sub, image_url: photo() }), ...both("gallery", { subtitle: sub, gallery: gallery(3) }), ...both("gallery", { gallery: gallery(4) }),
    ...both("video", { subtitle: sub, image_url: photo() }), ...both("video", { subtitle: sub, body_text: body, image_url: photo(), aside, source }),
    ...both("video", { bullets: bullets.slice(0, 3), image_url: photo() }),
    ...both("image-left", { subtitle: sub, bullets, image_url: photo() }), ...both("image-right", { body_text: body, image_url: photo(), aside, source }),
    ...both("title-content", { subtitle: sub, bullets }), ...both("title-content", { body_text: body, aside }), ...both("two-columns", { bullets, source }),
    ...both("two-columns", { body_text: body, bullets: bullets.slice(0, 3) }), ...both("centered", { body_text: body }), ...both("centered", { bullets: bullets.slice(0, 3) }),
    ...both("cards", { cards: items(3, true) }), ...both("cards", { cards: items(4), subtitle: sub }), ...both("cards", { cards: items(6, true) }),
    ...both("metrics", { metrics: [{ value: "30", label: t("famílias", "famílias participam da escala de cuidados") }, { value: "12", label: t("canteiros", "canteiros plantados em três meses de trabalho") }, { value: "R$ 4.800", label: t("em doações", "arrecadados em doações para comprar ferramentas") }], source }),
    ...both("data-chart", { chart: chart("bar", ["Alface", "Couve", "Cenoura", "Tomate"], [42, 31, 18, 25], "kg"), bullets: bullets.slice(0, 2) }, "data_chart"),
    ...both("data-chart", { chart: chart("bar", ["2022", "2023", "2024", "2025"], [-12, 8, 24, 31], "%") }, "data_chart"),
    ...both("data-chart", { chart: chart("horizontal-bar", ["Ferramentas e equipamentos", "Terra e adubo", "Mudas", "Água", "Cercas"], [1900, 1300, 900, 420, 280], "R$"), body_text: body }, "data_chart"),
    ...both("data-chart", { chart: chart("line", ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"], [20, 24, 22, 30, 41, 38, 44, 52, 49, 61, 70, 66], "kg"), bullets: bullets.slice(0, 3) }, "data_chart"),
    ...both("data-chart", { chart: chart("area", ["2021", "2022", "2023", "2024", "2025"], [3, 9, 17, 26, 30], "famílias") }, "data_chart"),
    ...both("data-chart", { chart: chart("pie", ["Consumo das famílias", "Escola", "Vizinhos", "Troca"], [58, 22, 14, 6]) }, "data_chart"),
    s("data-chart", { chart: chart("donut", ["Consumo", "Escola", "Vizinhos"], [58, 27, 15]), subtitle: sub }, "data_chart"),
  ];
  const visual = (command: string, n: number, extra: Content = {}, list?: Content[]) => {
    const block = { command, intent: "SHOW_PROCESS" as const, items: (list ?? items(n)) as never, render_mode: "native" as const, ...extra };
    return (fitsBeside(block) ? ["diagram-full", "visual-hero"] : ["diagram-full"]).map((layout) => s(layout, { visual: block, engine_version: 2 }));
  };
  const valued = (n: number, values: number[], unit?: string) => items(n).map((it, i) => ({ ...it, value: values[i], unit }));
  const grouped = items(5).map((it, i) => ({ ...it, group: ["Associação", "Famílias", "Escola"][i % 3] }));
  const features = ["Custo", "Manutenção", "Colheita", "Convívio"].flatMap((label, i) => ["Horta individual", "Horta coletiva"].map((group, g) => ({ label, group, detail: g ? t(DETAILS[i], LONG_DETAILS[i].slice(0, 70)) : t("Por família", "Cada família resolve por conta própria") })));
  out.push(
    ...visual("TIMELINE", 4, {}, items(4).map((it, i) => ({ label: t(["Jan", "Mar", "Jun", "Set"][i], ["Janeiro de 2025", "Março de 2025", "Junho de 2025", "Setembro de 2025"][i]), detail: it.detail }))),
    ...visual("TIMELINE", 6), ...visual("PROCESS_FLOW", 3), ...visual("PROCESS_FLOW", 4, {}, items(4, true)), ...visual("PROCESS_FLOW", 6), ...visual("STEP_BY_STEP", 4), ...visual("STEP_BY_STEP", 6),
    ...visual("SEQUENCE", 3), ...visual("SEQUENCE", 5, {}, items(5, true)), ...visual("PIPELINE", 4), ...visual("PIPELINE", 5), ...visual("WORKFLOW", 5, {}, grouped),
    ...visual("CYCLE", 3, { subject: "Horta" }), ...visual("CYCLE", 4, { subject: t("Horta", "Ciclo da horta") }), ...visual("CYCLE", 5), ...visual("CYCLE", 6), ...visual("LOOP", 3), ...visual("LOOP", 4), ...visual("EVOLUTION", 4), ...visual("EVOLUTION", 5), ...visual("PROGRESSION", 4), ...visual("PROGRESSION", 6),
    ...visual("SIDE_BY_SIDE", 2), ...visual("SIDE_BY_SIDE", 3, {}, items(3, true)), ...visual("BEFORE_AFTER", 2), ...visual("FEATURE_COMPARISON", 8, {}, features), ...visual("SCALE_COMPARISON", 3, {}, valued(3, [120, 45, 12], "kg")),
    ...visual("FUNNEL", 4, {}, valued(4, [320, 180, 90, 30])), ...visual("FUNNEL", 5), ...visual("PYRAMID", 3), ...visual("PYRAMID", 5), ...visual("CONCEPTUAL_MODEL", 4, { subject: "Horta" }), ...visual("CONCEPTUAL_MODEL", 6, { subject: t("Horta", "Horta comunitária do bairro") }), ...visual("LAYERED_VIEW", 3), ...visual("LAYERED_VIEW", 5),
  );
  return out;
}

/**
 * Slides cheios, como os que a edição à mão ou o chat podem deixar: cada bloco
 * com foto, texto, lista, recado, fonte e referências ao mesmo tempo. A letra
 * pode diminuir, mas nada pode ser cortado, sair do slide ou cobrir outro texto.
 */
function crowded(len: Len, photo: () => string): ReturnType<typeof slides> {
  const pick = (test: (c: Content) => boolean) => slides(len, photo).find(({ content }) => test(content))!.content;
  const text = pick((c) => !!c.body_text && !!c.bullets);
  const extra = { subtitle: "O que o grupo aprendeu em um ano", body_text: text.body_text, bullets: text.bullets, aside: pick((c) => !!c.aside).aside, source: "Caderno de campo da horta, 2025", references: ["Guia de hortas urbanas da prefeitura, 2024"] };
  // De cada diagrama, em cada modelo de página, o que tem mais itens.
  const visuals = new Map<string, Content>();
  const size = (c?: Content) => (c?.visual as { items: unknown[] } | undefined)?.items.length ?? 0;
  for (const { layout_template, content } of slides(len, photo)) {
    if (!content.visual) continue;
    const key = `${layout_template}|${(content.visual as { command: string }).command}`;
    if (size(content) > size(visuals.get(key))) visuals.set(key, content);
  }
  const blocks: [string, Content][] = [
    ["gallery", { gallery: pick((c) => !!c.gallery).gallery }],
    ["cards", { cards: pick((c) => !!c.cards).cards }],
    ["video", {}],
    ["metrics", { metrics: pick((c) => !!c.metrics).metrics }],
    ["data-chart", { chart: pick((c) => !!c.chart).chart }],
    ["stat-highlight", { stat_value: "92%", stat_label: "das famílias querem continuar no próximo ano" }],
    ["quote", { quote_text: "Quem planta junto volta a conversar.", quote_author: "Moradora do bairro" }],
    ["closing", {}], ["statement", {}], ["section", { section: 2 }], ["image-left", {}],
  ];
  const page = (layout: string, block: Content, layout_variant: string) => [null, photo()].map((image_url) => ({
    slide_type: layout === "closing" ? "conclusion" : "content", layout_template: layout,
    content: { headline: "Como uma horta comunitária muda a rotina do bairro", ...extra, ...block, layout_variant, image_url },
  }));
  return [
    ...blocks.flatMap(([layout, block]) => [...page(layout, block, "a"), ...page(layout, block, "b")]),
    ...[...visuals].flatMap(([key, { visual }]) => page(key.split("|")[0], { visual, engine_version: 2 }, "a")),
  ];
}

export async function buildCatalog(opts: { models: string[]; types?: string[]; lens: Len[]; themes: string[]; crowded?: boolean }): Promise<BenchDeck[]> {
  let photo = 0;
  const next = () => `/__bench-photos/${PHOTO_NAMES[photo++ % PHOTO_NAMES.length]}`;
  const { studioPalette } = await import("../../supabase/functions/_shared/typeIdentity.ts");
  const out: BenchDeck[] = [];
  for (const model of opts.models) for (const deck of TYPE_DECKS) {
    if (opts.types?.length && !opts.types.includes(slugify(deck.type))) continue;
    for (const len of opts.lens) for (const theme of opts.themes) {
      const mark = designMark(model as never, deck.type, deck.title);
      const dynamicTheme = theme !== "auto" ? null : model === "studio" ? { ...studioPalette(mark.identity, deck.domain, mark.seed) } : { name: "bancada", ...deck.palette };
      out.push({
        slug: ["cat", model, slugify(deck.type), len, theme].join("_"), type: deck.type, model, images: true, len, dynamic: true, theme, dynamicTheme,
        fontId: autoFontForContext(deck.type, theme, deck.title, model as never), report: {},
        slides: (opts.crowded ? crowded : slides)(len, next).map((s) => ({ ...s, content: { ...s.content, design: mark, visual_accents: ["dot-grid", "orbital-rings"] } })),
      });
    }
  }
  return out;
}
