// Avisa os buscadores que usam o IndexNow (Bing, Yandex, Seznam, Naver e
// outros) de que as páginas do site mudaram. O Bing também alimenta a busca
// do ChatGPT e do Copilot. O Google não usa IndexNow: para ele, reenvie o
// sitemap no Search Console.
//
// Uso, depois de publicar o site (precisa de acesso à internet):
//
//   node --experimental-strip-types scripts/indexnow.ts            # todas as URLs do sitemap
//   node --experimental-strip-types scripts/indexnow.ts /slides-com-ia /guias   # só estas
//
// A chave é pública por definição do protocolo: o arquivo
// public/<chave>.txt prova que o site é nosso (https://www.indexnow.org).
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const INDEXNOW_KEY = "f54d13931ae31af76ef589129a7d7fc3";
const HOST = "slideai.com.br";
const SITE = `https://${HOST}`;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** URLs do sitemap gerado por scripts/help-center.ts. */
export function sitemapUrls(xml: string): string[] {
  return Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
}

export function buildPayload(urls: string[]) {
  return { host: HOST, key: INDEXNOW_KEY, keyLocation: `${SITE}/${INDEXNOW_KEY}.txt`, urlList: urls };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(ROOT, "scripts/indexnow.ts");
if (isMain) {
  const args = process.argv.slice(2);
  const urls = args.length
    ? args.map((p) => (p.startsWith("http") ? p : `${SITE}${p.startsWith("/") ? p : `/${p}`}`))
    : sitemapUrls(readFileSync(join(ROOT, "public/sitemap.xml"), "utf8"));
  // O protocolo aceita até 10.000 URLs por chamada.
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(buildPayload(urls.slice(0, 10_000))),
  });
  // 200 = recebido; 202 = recebido, chave ainda em verificação; 403 = chave não encontrada no site.
  console.log(`IndexNow: HTTP ${res.status} para ${urls.length} URLs`);
  if (res.status >= 400) process.exit(1);
}
