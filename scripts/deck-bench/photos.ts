// Fotos sintéticas (SVG) para a bancada: cobrem fundo claro, escuro, poluído,
// meio a meio e quente sem guardar imagens no repositório.
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${body}</svg>`;

/** Sequência repetível de pseudoaleatórios (a mesma foto em toda execução). */
const series = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

const busy = () => {
  const r = series(7);
  const colors = ["#D94F30", "#F2C14E", "#3E7CB1", "#81A4CD", "#1B1B1E", "#F7F7F2", "#5B8E7D"];
  return Array.from({ length: 260 }, () =>
    `<rect x="${(r() * 1600).toFixed(0)}" y="${(r() * 900).toFixed(0)}" width="${(20 + r() * 150).toFixed(0)}" height="${(20 + r() * 120).toFixed(0)}" fill="${colors[Math.floor(r() * colors.length)]}"/>`).join("");
};

export const PHOTOS: Record<string, string> = {
  "clara.svg": svg(`<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#F4F8FB"/><stop offset="1" stop-color="#C9DCE8"/></linearGradient></defs><rect width="1600" height="900" fill="url(#a)"/><path d="M0 640Q420 520 820 630T1600 590V900H0Z" fill="#9DBCA5"/><circle cx="1180" cy="240" r="90" fill="#FFF3CF"/>`),
  "escura.svg": svg(`<defs><linearGradient id="a" x2="1" y2="1"><stop stop-color="#0B1220"/><stop offset="1" stop-color="#1F2F46"/></linearGradient></defs><rect width="1600" height="900" fill="url(#a)"/><path d="M0 700L380 430L700 690L1040 380L1600 720V900H0Z" fill="#05080E"/><circle cx="1240" cy="190" r="56" fill="#D7DEE8"/>`),
  "poluida.svg": svg(`<rect width="1600" height="900" fill="#B8B8AA"/>${busy()}`),
  "meio.svg": svg(`<rect width="800" height="900" fill="#F1EDE4"/><rect x="800" width="800" height="900" fill="#14262B"/><circle cx="800" cy="450" r="210" fill="#C8553D"/>`),
  "quente.svg": svg(`<defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="#F9B36B"/><stop offset="1" stop-color="#8E2F3B"/></linearGradient></defs><rect width="1600" height="900" fill="url(#a)"/><circle cx="520" cy="420" r="150" fill="#FFE3AE"/><path d="M0 720Q800 600 1600 740V900H0Z" fill="#3C1320"/>`),
};

export const PHOTO_NAMES = Object.keys(PHOTOS);
