// Gera os slides do leque no topo da home (src/assets/landing/topo-*.webp).
//
// São três apresentações de exemplo, uma por público (aula, negócio e TCC), no
// visual do modelo de design "Estúdio": cores, fontes e formas das identidades
// Escolar, Pitch e Acadêmico. Os textos são de exemplo e os números vêm
// marcados assim no próprio slide.
//
//   node --experimental-strip-types scripts/landing-screens/hero-slides.ts
//
// Opção: `--out pasta`. Precisa de internet (Google Fonts) e do Playwright, que
// não é dependência do projeto (veja capture.ts).
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const at = process.argv.indexOf("--out");
const OUT = resolve(root, at > 0 ? process.argv[at + 1] : "src/assets/landing");
const WIDTHS = [400, 800];

/** Texto posicionado num slide de 1600 x 900. `\n` quebra a linha. */
const t = (x: number, y: number, size: number, text: string, style = "") =>
  `<p style="left:${x}px;top:${y}px;font-size:${size}px;${style}">${text.replace(/\n/g, "<br>")}</p>`;
const box = (x: number, y: number, w: number, h: number, fill: string, style = "", inner = "") =>
  `<div style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:${fill};${style}">${inner}</div>`;
const art = (inner: string) => `<svg viewBox="0 0 1600 900" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

// ── Escolar: céu, colinas e cartões coloridos ───────────────────────────────
const E = { ink: "#14402B", sky: "#CDEBFC", cream: "#FFFDF0", sun: "#FFC93C", tree: "#1F8A45", hill: "#6FB597", ground: "#429A68", mint: "#D3F0CF", sand: "#FFE39A" };
const rays = (cx: number, cy: number, r: number, n = 16) => Array.from({ length: n }, (_, i) => {
  const a = (i * 2 * Math.PI) / n, long = i % 2 ? 48 : 62;
  const p = (d: number) => `${(cx + Math.cos(a) * d).toFixed(1)} ${(cy + Math.sin(a) * d).toFixed(1)}`;
  return `M${p(r + 34)}L${p(r + 34 + long)}`;
}).join("");
const sun = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${E.sun}"/><path d="${rays(cx, cy, r)}" stroke="${E.sun}" stroke-width="15"/>`;
const tree = (x: number, y: number, r: number, fill: string) =>
  `<path d="M${x} ${y}V${y + r * 2.25}M${x} ${y + r * 1.4}l${r * 0.5} ${-r * 0.5}" stroke="${E.ink}" stroke-width="${r * 0.18}"/><circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const hills = `<path d="M0 706C260 610 640 600 1000 720S1440 720 1600 668V900H0Z" fill="${E.hill}"/><path d="M0 792C420 735 1100 745 1600 808V900H0Z" fill="${E.ground}"/>`;
const iconSun = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/></svg>`;
const iconWind = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17.7 7.7a2.5 2.5 0 1 1 1.8 4.3H2M9.6 4.6A2 2 0 1 1 11 8H2M12.6 19.4A2 2 0 1 0 14 16H2"/></svg>`;
const iconEye = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>`;
const schoolCard = (x: number, fill: string, icon: string, label: string, detail: string) =>
  box(x, 310, 450, 450, fill, "border-radius:44px", `<i style="left:40px;top:40px;width:104px;height:104px">${icon}</i>${t(40, 190, 66, label, "font-weight:600")}${t(40, 276, 47, detail, "font:700 47px/1.2 Nunito;width:380px")}`);
const step = (n: number, x: number, y: number, text: string, shift = -20) =>
  box(x, y, 130, 130, E.tree, "border-radius:50%;display:grid;place-items:center;color:#fff;font-size:76px;font-weight:600", String(n)) + t(x + shift, y + 158, 54, text, "font:800 52px/1.16 Nunito;width:430px");

const escolar = [
  [E.sky, art(`${sun(1300, 250, 142)}<path d="M985 212a58 58 0 0 1 8-114 86 86 0 0 1 152-12 66 66 0 0 1 24 126Z" fill="#F4FBFF"/>${hills}${tree(1082, 552, 90, E.tree)}${tree(1206, 626, 62, E.sun)}${tree(1300, 652, 48, E.tree)}`) + t(100, 232, 150, "Por que o\ncéu é azul?")],
  [E.cream, art(`<path d="M1390 0H1600V190A210 210 0 0 1 1390 0Z" fill="${E.sky}"/>`) + t(100, 84, 112, "Três peças do céu") + schoolCard(100, E.mint, iconSun, "Luz do Sol", "junta todas\nas cores") + schoolCard(575, E.sand, iconWind, "Ar", "espalha uma\nparte da luz") + schoolCard(1050, E.sky, iconEye, "Olhos", "recebem o azul\nde todo lado")],
  [E.sky, art(`<path d="M195 415C400 250 560 640 800 470S1200 300 1405 430" stroke="${E.sun}" stroke-width="22" stroke-dasharray="2 46"/><path d="M0 850C420 800 1100 805 1600 862V900H0Z" fill="${E.ground}"/>`) + t(100, 84, 112, "O caminho da luz") + step(1, 130, 350, "A luz branca\nsai do Sol") + step(2, 735, 405, "O ar espalha\nmais o azul") + step(3, 1270, 365, "O azul chega\nde todo lado", -80)],
  [E.sand, art(`<path d="M0 742C260 640 560 660 860 730S1380 790 1600 700V900H0Z" fill="${E.hill}"/><path d="M170 90H1330a44 44 0 0 1 44 44V600a44 44 0 0 1-44 44H470L230 800 330 644H170a44 44 0 0 1-44-44V134a44 44 0 0 1 44-44Z" fill="${E.cream}"/>`) + t(200, 250, 122, "A luz azul se\nespalha mais no ar")],
  ["#FFB067", art(`<rect width="800" height="900" fill="${E.sky}"/>${sun(400, 270, 104)}<circle cx="1200" cy="690" r="150" fill="#FF7A3D"/><path d="M0 720C260 640 540 640 800 712S1340 760 1600 690V900H0Z" fill="${E.ground}"/>`) + t(90, 470, 92, "Meio-dia") + t(890, 100, 92, "Pôr do sol") + t(890, 220, 56, "A luz cruza mais ar\ne sobra o laranja", "font:800 56px/1.2 Nunito") + t(90, 745, 56, "Pouco ar, céu azul", "font:800 56px/1.2 Nunito;color:#fff")],
  [E.tree, art(`<circle cx="1600" cy="0" r="330" fill="${E.sun}"/><path d="M0 800C420 740 1100 750 1600 820V900H0Z" fill="${E.ink}"/>`) + t(100, 84, 112, "Para revisar", "color:#fff") + ["Que cor o ar espalha mais?", "De onde vem a luz do dia?", "Por que o pôr do sol muda de cor?"].map((q, i) => box(100, 270 + i * 160, 1230, 134, [E.cream, E.sand, E.sky][i], "border-radius:40px") + t(140, 300 + i * 160, 60, q, "font:800 60px/1.2 Nunito")).join("")],
];

// ── Pitch: letra larga e uma rota que avança ────────────────────────────────
const P = { bg: "#0F2A23", mint: "#3DDC97", amber: "#FFB627", deep: "#1B5642", ink: "#F3FFF8" };
const sora = (size: number, weight = 600) => `font:${weight} ${size}px/1.24 Sora`;
const route = (progress: number) => art(`<path d="M0 858C560 862 1120 858 1600 776" stroke="${P.mint}" stroke-width="9"/><circle cx="${progress}" cy="857" r="17" fill="${P.amber}"/>`);
const rule = (x: number, y: number) => box(x, y, 84, 11, P.amber);
const pitchCard = (x: number, fill: string, ink: string, label: string, detail: string) =>
  box(x, 300, 450, 440, fill, `border-radius:16px;color:${ink}`, t(38, 40, 50, label) + t(38, 196, 48, detail, `${sora(48)};width:390px`));

const pitch = [
  [P.bg, art(`<path d="M0 826C360 830 660 820 940 762S1440 590 1600 478" stroke="${P.mint}" stroke-width="15"/><circle cx="560" cy="815" r="25" fill="${P.amber}"/><g stroke="${P.amber}" stroke-width="14"><circle cx="900" cy="716" r="46"/><circle cx="1204" cy="612" r="72"/><circle cx="1470" cy="450" r="102"/></g>`) + t(88, 92, 168, "Rota Verde") + t(94, 312, 60, "Entregas de bicicleta\nno mesmo dia", sora(60, 400))],
  [P.bg, route(300) + rule(100, 92) + t(98, 122, 88, "Em três partes") + pitchCard(100, P.mint, P.bg, "Problema", "Van parada\nno trânsito") + pitchCard(575, P.amber, P.bg, "Solução", "Ciclistas perto\nde cada loja") + pitchCard(1050, P.deep, P.ink, "Pedido", "Um piloto\nde 12 meses")],
  [P.amber, t(98, 92, 64, "O pedido", `color:${P.bg}`) + t(90, 180, 188, "R$ 600 mil", `color:${P.bg}`) + box(100, 480, 690, 220, P.bg, "border-radius:14px", t(38, 40, 48, "Ciclistas e bases", `${sora(50, 700)};color:${P.ink}`) + t(38, 118, 44, "metade", `${sora(44)};color:${P.mint}`)) + box(806, 480, 450, 220, P.deep, "border-radius:14px", t(38, 40, 48, "Tecnologia", `${sora(50, 700)};color:${P.ink}`) + t(38, 118, 44, "um terço", `${sora(44)};color:${P.ink}`)) + box(1272, 480, 228, 220, P.ink, "border-radius:14px", t(26, 40, 48, "Vendas", `${sora(46, 700)};color:${P.bg}`) + t(26, 118, 44, "o resto", `${sora(42)};color:${P.bg}`)) + t(100, 760, 42, "Dados de exemplo", `${sora(42)};color:${P.bg}`)],
  [P.mint, art(`<circle cx="1600" cy="900" r="430" fill="${P.amber}"/><circle cx="1600" cy="900" r="250" fill="${P.bg}"/>`) + box(100, 150, 84, 13, P.bg) + t(96, 206, 118, "Entregas de\nbicicleta no\nmesmo dia", `color:${P.bg}`)],
  [P.bg, box(800, 0, 800, 900, P.mint) + t(90, 110, 60, "Hoje", `color:${P.amber}`) + t(90, 220, 92, "Van no\ntrânsito") + t(890, 110, 60, "Depois", `color:${P.bg}`) + t(890, 220, 92, "Bicicleta\nna ciclovia", `color:${P.bg}`) + art(`<path d="M90 740H330M390 740H560M610 740H700" stroke="${P.deep}" stroke-width="26"/><path d="M890 740H1500M1420 660L1500 740 1420 820" stroke="${P.bg}" stroke-width="26"/>`)],
  [P.bg, art(`<path d="M0 700C420 690 760 640 1010 520S1420 300 1600 180" stroke="${P.mint}" stroke-width="15"/><g fill="${P.amber}"><circle cx="230" cy="688" r="30"/><circle cx="800" cy="604" r="30"/><circle cx="1310" cy="372" r="30"/></g>`) + rule(100, 92) + t(98, 122, 88, "Próximos 12 meses") + t(150, 750, 52, "Piloto no centro", sora(52)) + t(720, 672, 52, "Cinco bairros", sora(52)) + t(1170, 470, 52, "Segunda\ncidade", sora(52))],
];

// ── Acadêmico: página de livro, margem e fios finos ─────────────────────────
const A = { paper: "#FCFCFA", ink: "#1B1F24", soft: "#4A535D", wine: "#7A1F2B", line: "#CBCFD3" };
const source = (size: number, weight = 400) => `font:${weight} ${size}px/1.26 'Source Sans 3'`;
const margin = (x = 330) => art(`<path d="M${x} 0V900" stroke="${A.line}" stroke-width="3"/>`);
const mark = (x: number, y: number) => box(x, y, 128, 9, A.wine);
const bar = (y: number, label: string, value: number) =>
  t(420, y + 8, 50, label, source(50)) + box(740, y, value * 13, 76, A.wine) + t(740 + value * 13 + 26, y + 4, 54, `${value}%`, source(54, 600));

const academico = [
  [A.paper, margin(350) + art(Array.from({ length: 7 }, (_, i) => `<path d="M425 ${706 + i * 18}q275 ${-122 + i * 6} 545 ${8 - i}q275 ${-130 + i * 7} 545 ${-8 + i}" stroke="${A.wine}" stroke-width="4" opacity="${1 - i * 0.11}"/>`).join("")) + mark(425, 200) + t(420, 226, 128, "Hábitos de leitura\nna graduação")],
  [A.paper, margin() + t(80, 414, 48, "Quatro\netapas", `${source(48, 600)};color:${A.wine}`) + mark(420, 110) + t(415, 136, 124, "Método") + art(`<path d="M436 470H1520" stroke="${A.wine}" stroke-width="6"/><g fill="${A.wine}"><circle cx="440" cy="470" r="19"/><circle cx="725" cy="470" r="19"/><circle cx="1010" cy="470" r="19"/><circle cx="1295" cy="470" r="19"/></g>`) + ([["Revisão", "de artigos"], ["Pesquisa", "por formulário"], ["Entrevista", "em grupo"], ["Análise", "por curso"]].map(([a, b], i) => t(422 + i * 285, 520, 54, a, "font-weight:600") + t(422 + i * 285, 602, 44, b, `${source(43)};color:${A.soft}`)).join(""))],
  [A.paper, margin() + t(80, 384, 46, "Dados de\nexemplo", `${source(46, 600)};color:${A.wine}`) + mark(420, 92) + t(415, 118, 104, "Onde a turma lê") + bar(330, "Celular", 46) + bar(470, "Papel", 31) + bar(610, "Computador", 23)],
  [A.wine, art(`<path d="M330 0V900" stroke="#fff" stroke-opacity=".3" stroke-width="3"/>`) + box(425, 210, 128, 9, "#fff") + t(420, 240, 136, "O que leva\nalguém a ler\npor escolha?", "color:#fff")],
  [A.paper, margin() + mark(420, 92) + t(415, 118, 112, "Três objetivos") + ["Mapear o que se lê", "Comparar cursos e turnos", "Sugerir ações à biblioteca"].map((o, i) => t(420, 316 + i * 158, 96, String(i + 1), `color:${A.wine}`) + t(530, 344 + i * 158, 60, o, source(60)) + box(420, 454 + i * 158, 1080, 3, i < 2 ? A.line : "transparent")).join("")],
  ["#EFE9E1", art(`<path d="M330 0V900" stroke="#CFC6BA" stroke-width="3"/>`) + t(80, 414, 48, "Notas", `${source(48, 600)};color:${A.wine}`) + mark(420, 92) + t(415, 118, 112, "Limites do estudo") + ["Uma só instituição participou", "As respostas são declaradas", "O estudo não aponta causa"].map((o, i) => box(424, 370 + i * 140, 22, 22, A.wine) + t(490, 340 + i * 140, 60, o, source(60))).join("")],
];

const DECKS = [
  { name: "topo-aula", font: "600 1px/1.1 Fredoka", ink: E.ink, slides: escolar },
  { name: "topo-negocio", font: "700 1px/1.16 Unbounded", ink: P.ink, slides: pitch },
  { name: "topo-tcc", font: "500 1px/1.1 Newsreader", ink: A.ink, slides: academico },
];

const FONTS = "https://fonts.googleapis.com/css2?family=Fredoka:wght@600&family=Nunito:wght@700;800&family=Unbounded:wght@700&family=Sora:wght@400;600;700&family=Newsreader:opsz,wght@6..72,500;6..72,600&family=Source+Sans+3:wght@400;600&display=block";
const html = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${FONTS}"><style>
body{margin:0}.s{position:relative;width:1600px;height:900px;overflow:hidden;letter-spacing:-.012em}
.s p,.s div,.s i,.s>svg{position:absolute;margin:0}.s>svg{inset:0;width:1600px;height:900px}.s p{white-space:nowrap}.s i svg{width:100%;height:100%}
</style>${DECKS.flatMap((d) => d.slides.map(([bg, inner], i) => `<div class="s" id="${d.name}-${i + 1}" style="font:${d.font};color:${d.ink};background:${bg}">${inner}</div>`)).join("")}`;

const { chromium } = createRequire(import.meta.url)("playwright") as typeof import("playwright");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
mkdirSync(OUT, { recursive: true });
for (const d of DECKS) {
  for (let i = 1; i <= d.slides.length; i++) {
    const png = await page.locator(`#${d.name}-${i}`).screenshot();
    const files = await page.evaluate(async ({ src, widths }) => {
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
    for (const f of files) writeFileSync(join(OUT, `${d.name}-${i}-${f.w}.webp`), Buffer.from(f.data, "base64"));
  }
}
await browser.close();
