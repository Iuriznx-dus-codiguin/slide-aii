// Apresentações de exemplo das telas da home.
//
// O conteúdo abaixo ocupa o lugar da resposta da IA; layout, elementos
// visuais e movimento saem do mesmo motor da geração (composeDeck). Assim as
// telas mostram o que o produto monta, sem usar apresentação de cliente.
// Números de empresas e pesquisas são fictícios e estão marcados como exemplo
// no próprio slide.
import { composeDeck, type ComposeOptions } from "../../supabase/functions/_shared/deckComposer.ts";

type AiSlide = Record<string, unknown>;

interface DeckSource {
  slug: string;
  title: string;
  theme: string;
  font: string;
  palette?: { bg: string; text: string; accent: string; accent2?: string; gradient?: string };
  /** Foto local (scripts/landing-screens/photos) usada na capa e nos slides com imagem. */
  photo?: string;
  presenters?: string[];
  views?: number;
  published?: boolean;
  slides: AiSlide[];
}

const speech = (name: string, text: string) => ({ id: `p-${name}`, name, exact_speech: text, transition_anchor: "" });

export const DECKS: DeckSource[] = [
  {
    slug: "sistema-solar",
    title: "Sistema Solar",
    theme: "auto",
    font: "space-editorial",
    palette: { bg: "#0B1026", text: "#F4F6FF", accent: "#FFC145", accent2: "#5BC0EB" },
    photo: "hubble.jpg",
    presenters: ["Ana", "Pedro"],
    published: true,
    slides: [
      { cover_variant: "full-bleed-image", subtitle: "Oito planetas, uma estrela e muito espaço vazio", image_query: "galaxy stars" },
      {
        headline: "Rochosos e gigantes: dois tipos de planeta",
        visual: {
          command: "SIDE_BY_SIDE",
          items: [
            { label: "Rochosos", detail: "Mercúrio, Vênus, Terra e Marte: superfície sólida, menores e mais próximos do Sol" },
            { label: "Gigantes", detail: "Júpiter, Saturno, Urano e Netuno: enormes, sem superfície sólida e com muitos satélites" },
          ],
        },
        presenters_data: [speech("Ana", "Esta é a divisão que vocês precisam guardar para a prova."), speech("Pedro", "")],
      },
      {
        headline: "Júpiter tem 11 vezes o diâmetro da Terra",
        chart: {
          type: "horizontal-bar", title: "Diâmetro dos planetas",
          labels: ["Júpiter", "Saturno", "Urano", "Netuno", "Terra", "Vênus", "Marte", "Mercúrio"],
          values: [142984, 120536, 51118, 49528, 12756, 12104, 6792, 4879], unit: "km", source: "NASA, Planetary Fact Sheet",
        },
        bullets: ["Os quatro gigantes ficam depois do cinturão de asteroides", "A Terra é o maior dos planetas rochosos", "Mercúrio é pouco maior que a Lua"],
        speaker_notes: "Comece pela comparação com a Terra: ela dá escala para a turma.",
        presenters_data: [
          speech("Ana", "Olhem para o tamanho da barra de Júpiter. O diâmetro dele é onze vezes o da Terra: se a Terra fosse uma bola de gude, Júpiter teria quase o tamanho de uma bola de futebol. Agora procurem Mercúrio no fim da lista: ele é só um pouco maior que a nossa Lua."),
          speech("Pedro", ""),
        ],
      },
      {
        headline: "Como chegamos até lá",
        visual: {
          command: "TIMELINE",
          items: [
            { label: "1957", detail: "Sputnik 1, o primeiro satélite artificial" },
            { label: "1969", detail: "Apollo 11 pousa na Lua" },
            { label: "1977", detail: "As sondas Voyager partem rumo aos gigantes" },
            { label: "1990", detail: "O telescópio Hubble entra em órbita" },
            { label: "2021", detail: "O robô Perseverance pousa em Marte" },
          ],
        },
        speaker_notes: "Peça para a turma escolher o marco mais importante.",
        presenters_data: [speech("Ana", ""), speech("Pedro", "Em menos de setenta anos, saímos do primeiro satélite para um robô que procura sinais de vida em Marte.")],
      },
      {
        headline: "Para fixar",
        bullets: ["Quais planetas são rochosos?", "Por que Plutão deixou de ser planeta em 2006?", "Qual sonda já chegou ao espaço interestelar?", "O que faz a Terra ser habitável?"],
        presenters_data: [speech("Ana", ""), speech("Pedro", "Agora é com vocês: respondam em dupla.")],
      },
    ],
  },
  {
    slug: "cafe-do-bairro",
    title: "Plano de Negócios: Café do Bairro",
    theme: "auto",
    font: "fraunces-warm",
    palette: { bg: "#21130D", text: "#FFF6EA", accent: "#F2A65A", accent2: "#7FB69E" },
    photo: "coffee.jpg",
    published: false,
    slides: [
      { cover_variant: "split-hero", subtitle: "Cafeteria de bairro com café especial e clube de assinatura", image_query: "coffee cup" },
      {
        headline: "Do primeiro café ao cliente assinante",
        visual: {
          command: "FUNNEL",
          items: [
            { label: "Passa na porta", detail: "Vitrine e aroma chamam quem caminha na rua" },
            { label: "Prova", detail: "Degustação do café da semana" },
            { label: "Volta", detail: "Cartão fidelidade a partir da segunda visita" },
            { label: "Assina", detail: "Clube mensal com entrega em casa" },
          ],
        },
      },
      {
        headline: "Receita cresce com o clube de assinatura",
        chart: { type: "bar", title: "Receita mensal projetada", labels: ["Mês 1", "Mês 3", "Mês 6", "Mês 9", "Mês 12"], values: [18, 26, 37, 48, 61], unit: "mil", source: "projeção de exemplo" },
        bullets: ["O salão paga a operação a partir do mês 6", "O clube traz receita previsível", "Os valores são um exemplo e devem ser trocados pelos seus"],
      },
      {
        headline: "Abrir em quatro etapas",
        visual: {
          command: "PROCESS_FLOW",
          items: [
            { label: "Ponto", detail: "Contrato e licenças" },
            { label: "Obra", detail: "Balcão, elétrica e hidráulica" },
            { label: "Equipe", detail: "Dois baristas e um atendente" },
            { label: "Abertura", detail: "Semana de degustação" },
          ],
        },
      },
    ],
  },
  {
    slug: "defesa-tcc",
    title: "Hábitos de Estudo no Ensino Superior",
    theme: "auto",
    font: "dm-editorial",
    palette: { bg: "#F7F5EF", text: "#1D2B28", accent: "#0E6B5C", accent2: "#D9713C" },
    published: false,
    slides: [
      { cover_variant: "asymmetric-grid", subtitle: "Trabalho de Conclusão de Curso em Pedagogia" },
      {
        headline: "Como a pesquisa foi feita",
        visual: {
          command: "PROCESS_FLOW",
          items: [
            { label: "Revisão", detail: "Artigos sobre rotina e desempenho" },
            { label: "Questionário", detail: "Perguntas fechadas a estudantes" },
            { label: "Análise", detail: "Comparação entre grupos de estudo" },
            { label: "Discussão", detail: "Limites e recomendações" },
          ],
        },
      },
      {
        headline: "Quem planeja a semana estuda mais",
        chart: { type: "bar", title: "Horas de estudo por semana", labels: ["Sem rotina", "Rotina parcial", "Com planejamento"], values: [6, 9, 14], unit: "h", source: "dados de exemplo" },
        bullets: ["Planejar a semana aparece ligado a mais horas de estudo", "A diferença se mantém entre os períodos do curso", "Correlação não prova causa: é o limite do estudo"],
      },
      {
        headline: "O que a pesquisa conclui",
        bullets: ["Rotina curta e frequente funciona melhor que maratona", "Planejamento semanal pode ser ensinado no primeiro período", "O estudo deve ser repetido com uma amostra maior", "Próximo passo: acompanhar os estudantes por um ano"],
      },
    ],
  },
  {
    slug: "resultados-trimestre",
    title: "Resultados do 3º Trimestre",
    theme: "auto",
    font: "modern-sans",
    palette: { bg: "#FFFFFF", text: "#14213D", accent: "#1E5BD7", accent2: "#F59E0B" },
    published: true,
    slides: [
      { cover_variant: "typographic-bold", subtitle: "Receita, clientes e próximos passos" },
      {
        headline: "Receita avançou nos três meses",
        chart: { type: "area", title: "Receita por mês", labels: ["Abr", "Mai", "Jun", "Jul", "Ago", "Set"], values: [410, 432, 428, 465, 498, 540], unit: "mil", source: "dados de exemplo" },
        bullets: ["Setembro foi o melhor mês do ano", "Renovações puxaram o resultado", "Meta do 4º trimestre: manter o ritmo sem contratar"],
      },
    ],
  },
  {
    slug: "lancamento-app",
    title: "Lançamento do Aplicativo",
    theme: "auto",
    font: "unbounded-pop",
    palette: { bg: "#2B0A3D", text: "#FFF2FB", accent: "#FF5DA2", accent2: "#FFD166" },
    published: false,
    slides: [
      { cover_variant: "gradient-mesh", subtitle: "Plano de campanha em quatro semanas" },
      {
        headline: "Quatro semanas até o lançamento",
        visual: {
          command: "STEP_BY_STEP",
          items: [
            { label: "Lista de espera", detail: "Página com cadastro antecipado" },
            { label: "Bastidores", detail: "Vídeos curtos do produto" },
            { label: "Lançamento", detail: "Oferta para os primeiros cadastros" },
            { label: "Avaliação", detail: "Métricas e ajustes da campanha" },
          ],
        },
      },
    ],
  },
  {
    slug: "portfolio-design",
    title: "Portfólio de Design Gráfico",
    theme: "auto",
    font: "syne-editorial",
    palette: { bg: "#F4EDE4", text: "#211A1D", accent: "#E4572E", accent2: "#2E86AB" },
    published: true,
    slides: [
      { cover_variant: "typographic-bold", subtitle: "Marcas, cartazes e livros" },
      { slide_type: "content", headline: "Toda marca começa por uma pergunta", bullets: ["Para quem é?", "O que muda na vida da pessoa?", "Onde ela vai encontrar a marca?", "O que não pode faltar?"] },
    ],
  },
  {
    slug: "luz-e-crescimento",
    title: "Efeito da Luz no Crescimento do Feijão",
    theme: "auto",
    font: "mono-technical",
    palette: { bg: "#0F1F1C", text: "#EAF7F1", accent: "#6BE39B", accent2: "#F4D35E" },
    published: false,
    slides: [
      { cover_variant: "minimal-centered", subtitle: "Experimento de 15 dias" },
      {
        headline: "Mais luz, brotos mais altos até o 15º dia",
        chart: { type: "line", title: "Altura média dos brotos", labels: ["Dia 3", "Dia 6", "Dia 9", "Dia 12", "Dia 15"], values: [2, 5, 9, 14, 18], unit: "cm", source: "dados de exemplo" },
        bullets: ["Hipótese: a planta cresce mais com 12 h de luz", "Resultado acompanha a hipótese", "Limite: um único tipo de solo"],
      },
    ],
  },
];

const FALLBACK = { bg: "#0B0B12", text: "#F8FAFC", accent: "#6C47FF" };

/** Linhas de `presentations` e `slides` como o servidor grava, para o backend simulado da captura. */
export function buildDatabase(userId: string, photoUrl: (file: string) => string) {
  const presentations: Record<string, unknown>[] = [];
  const slides: Record<string, unknown>[] = [];
  DECKS.forEach((d, di) => {
    const options: ComposeOptions = {
      title: d.title, includeImages: !!d.photo, includeCharts: true, preferDynamic: true,
      budgetMode: "balanced", textDepth: "balanced", palette: d.palette ?? FALLBACK,
    };
    const beats = d.slides.map((_, i) => ({ narrative_act: (i === 0 ? "hook" : i === d.slides.length - 1 ? "climax" : "journey") as "hook" | "journey" | "climax" }));
    const { slides: composed } = composeDeck({ aiSlides: d.slides, beats, brief: { element_density: "moderate" }, options });
    const id = `00000000-0000-4000-8000-0000000000${String(di + 10)}`;
    presentations.push({
      id, user_id: userId, title: d.title, slug: d.slug, description: null, theme: d.theme, font_style: d.font,
      include_speeches: !!d.presenters, presenters_names: d.presenters ?? [], presenters_count: d.presenters?.length ?? 1,
      dynamic_theme: d.palette ?? null, creative_brief: null, engine_version: 1, is_published: !!d.published, is_owner: true,
      deleted_at: null, offline_since: null, hosting_expires_at: null, slides_count: composed.length, view_count: 0,
      created_at: new Date(Date.UTC(2026, 10, 20 - di)).toISOString(),
    });
    composed.forEach((s, i) => {
      const content = { ...s.content } as Record<string, unknown>;
      // A foto entra como o editor a grava depois de resolver a busca.
      if (content.asset && d.photo) {
        content.image_url = photoUrl(d.photo);
        content.asset = { ...(content.asset as object), status: "ready", url: photoUrl(d.photo) };
      }
      slides.push({
        id: `${id.slice(0, -4)}${di}${String(i).padStart(3, "0")}`, presentation_id: id, position: i, slide_type: s.slide_type,
        layout_template: s.layout_template, animation_transition: "dynamic", speaker_notes: s.speaker_notes,
        content, presenters_data: d.slides[i].presenters_data ?? [],
      });
    });
  });
  return { presentations, slides };
}
