// Captura as 14 capas do topo da home (src/assets/landing/capa-*.webp): uma de
// cada tipo de apresentação nos dois modelos de design, Original e Estúdio.
//
// As capas são do próprio produto: o motor (composeDeck) monta o slide e o
// componente do app o desenha, pela bancada scripts/deck-bench. Títulos são
// exemplos; nada vem do banco nem de cliente.
//
//   NODE_PATH=$(npm root -g) node --experimental-strip-types --no-warnings scripts/landing-screens/hero-covers.ts
//
// Opções: `--motor pasta` (cópia do projeto com a bancada; padrão: esta) e
// `--out pasta`.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "../..");
const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const MOTOR = resolve(arg("motor", root));
const OUT = resolve(root, arg("out", "src/assets/landing"));
const WIDTHS = [400, 800, 1200];

interface Cover {
  file: string;
  type: string;
  title: string;
  subtitle: string;
  domain: string;
  /** Desenho da capa, entre os que o tipo sorteia. */
  cover: string;
  photo?: string;
  /** No Original, as cores acompanham o assunto; no Estúdio, o tipo. */
  palette?: { bg: string; text: string; accent: string; accent2: string };
}

const ORIGINAL: Cover[] = [
  { file: "escolar", type: "Escolar", title: "Sistema Solar", subtitle: "Oito planetas, uma estrela e muito espaço vazio", domain: "science", cover: "full-bleed-image", photo: "hubble.jpg", palette: { bg: "#0B1026", text: "#F4F6FF", accent: "#FFC145", accent2: "#5BC0EB" } },
  { file: "pitch", type: "Pitch de negócios", title: "Café do Bairro", subtitle: "Café especial e clube de assinatura", domain: "business", cover: "split-hero", photo: "coffee.jpg", palette: { bg: "#21130D", text: "#FFF6EA", accent: "#F2A65A", accent2: "#7FB69E" } },
  { file: "academico", type: "Acadêmico", title: "Hábitos de Estudo no Ensino Superior", subtitle: "Trabalho de conclusão de curso", domain: "general", cover: "split-hero", palette: { bg: "#F7F5EF", text: "#1D2B28", accent: "#0E6B5C", accent2: "#D9713C" } },
  { file: "marketing", type: "Marketing", title: "Lançamento da Linha Verão", subtitle: "Plano de campanha em seis semanas", domain: "marketing", cover: "gradient-mesh", palette: { bg: "#2B0A3D", text: "#FFF2FB", accent: "#FF5DA2", accent2: "#FFD166" } },
  { file: "corporativo", type: "Corporativo", title: "Resultados do 3º Trimestre", subtitle: "Receita, clientes e próximos passos", domain: "business", cover: "split-hero", palette: { bg: "#FFFFFF", text: "#14213D", accent: "#1E5BD7", accent2: "#F59E0B" } },
  { file: "criativo", type: "Criativo", title: "Portfólio de Design Gráfico", subtitle: "Marcas, cartazes e livros", domain: "arts", cover: "gradient-mesh", palette: { bg: "#F4EDE4", text: "#211A1D", accent: "#E4572E", accent2: "#2E86AB" } },
  { file: "cientifico", type: "Científico", title: "Energia do Vento", subtitle: "Como uma turbina gera eletricidade", domain: "science", cover: "split-hero", palette: { bg: "#0C1F14", text: "#F1FAF3", accent: "#4CAF50", accent2: "#F4C542" } },
];

const STUDIO: Cover[] = [
  { file: "escolar", type: "Escolar", title: "Por que o céu é azul?", subtitle: "Aula de Ciências", domain: "science", cover: "gradient-mesh" },
  { file: "pitch", type: "Pitch de negócios", title: "Rota Verde", subtitle: "Entregas de bicicleta no mesmo dia", domain: "business", cover: "typographic-bold" },
  { file: "academico", type: "Acadêmico", title: "Hábitos de Leitura na Graduação", subtitle: "Defesa de TCC", domain: "general", cover: "typographic-bold" },
  { file: "marketing", type: "Marketing", title: "Festival de Inverno", subtitle: "Campanha de divulgação", domain: "marketing", cover: "typographic-bold" },
  { file: "corporativo", type: "Corporativo", title: "Plano de Vendas 2027", subtitle: "Metas por região", domain: "business", cover: "asymmetric-grid" },
  { file: "criativo", type: "Criativo", title: "Cidades Que Desenhei", subtitle: "Cadernos, ruas e gente", domain: "arts", cover: "typographic-bold" },
  { file: "cientifico", type: "Científico", title: "Como o Feijão Cresce", subtitle: "Experimento de 15 dias", domain: "science", cover: "typographic-bold" },
];

const from = (path: string) => import(pathToFileURL(join(MOTOR, path)).href);
const { composeDeck } = await from("supabase/functions/_shared/deckComposer.ts");
const { designMark } = await from("supabase/functions/_shared/designModel.ts");
const { studioPalette, TYPE_IDENTITIES } = await from("supabase/functions/_shared/typeIdentity.ts");
const { autoFontForContext } = await from("supabase/functions/_shared/typography.ts");
const { resolveTheme } = await from("supabase/functions/_shared/themes.ts");
const bench = await from("scripts/deck-bench/lib.ts");

/** A capa sai de um sorteio repetível: procura o sorteio que dá o desenho pedido. */
function markFor(model: string, c: Cover) {
  for (let salt = 0; salt < 400; salt++) {
    const mark = designMark(model, c.type, c.title, { salt: String(salt) });
    const { covers } = TYPE_IDENTITIES[mark.identity];
    if (!covers.includes(c.cover)) throw new Error(`${c.type} não usa a capa ${c.cover} (${covers.join(", ")})`);
    if (covers[mark.seed % covers.length] === c.cover) return mark;
  }
  throw new Error(`capa ${c.cover} não encontrada`);
}

function compose(model: string, c: Cover) {
  const design = markFor(model, c);
  const dynamicTheme = model === "studio" ? studioPalette(design.identity, c.domain, design.seed) : { name: "exemplo", ...c.palette };
  const { slides } = composeDeck({
    aiSlides: [{ subtitle: c.subtitle, image_query: "photo" }, { slide_type: "content", headline: "Resumo", bullets: ["Um", "Dois"] }],
    beats: [{ narrative_act: "hook" }, { narrative_act: "climax" }],
    brief: { domain: c.domain, element_density: "moderate" },
    options: { title: c.title, includeImages: !!c.photo, includeCharts: false, preferDynamic: true, budgetMode: "balanced", textDepth: "short", palette: resolveTheme("auto", dynamicTheme), design },
  });
  const content = structuredClone(slides[0].content);
  if (c.photo) Object.assign(content, { image_url: `/__landing-photos/${c.photo}`, asset: { ...content.asset, status: "ready" } });
  return { slide: { ...slides[0], content }, themeId: "auto", fontId: autoFontForContext(c.type, "auto", c.title, model), dynamicTheme, index: 0 };
}

const { server, url } = await bench.serve(MOTOR, "capas");
const browser = await bench.launch();
try {
  mkdirSync(OUT, { recursive: true });
  const { page, context } = await bench.openPage(browser, url, 1);
  await context.route("**/__landing-photos/*", (r: import("playwright").Route) =>
    r.fulfill({ contentType: "image/jpeg", body: readFileSync(join(here, "photos", new URL(r.request().url()).pathname.split("/").pop()!)) }));
  for (const [model, covers] of [["original", ORIGINAL], ["studio", STUDIO]] as const) for (const c of covers) {
    await bench.show(page, compose(model, c));
    const png = await page.screenshot();
    const files = await page.evaluate(async ({ src, widths }: { src: string; widths: number[] }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      return widths.map((w) => {
        const canvas = Object.assign(document.createElement("canvas"), { width: w, height: (w * 9) / 16 });
        const ctx = canvas.getContext("2d")!;
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        return { w, data: canvas.toDataURL("image/webp", 0.82).split(",")[1] };
      });
    }, { src: `data:image/png;base64,${png.toString("base64")}`, widths: WIDTHS });
    for (const f of files) writeFileSync(join(OUT, `capa-${model === "studio" ? "estudio" : "original"}-${c.file}-${f.w}.webp`), Buffer.from(f.data, "base64"));
  }
} finally {
  await browser.close();
  await server.close();
}
