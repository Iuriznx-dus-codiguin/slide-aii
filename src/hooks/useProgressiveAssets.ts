// Resolução PROGRESSIVA e RETOMÁVEL dos ativos de um deck.
//
// Antes, a geração só gravava o deck depois que TODAS as imagens resolviam no
// cliente (Generate.tsx) — fechar a aba nesse intervalo perdia uma
// apresentação já cobrada. Agora o servidor grava o deck com os ativos
// pendentes (content.asset.status = "pending") e é o Editor que os resolve:
//   • pega os slides pendentes e chama fetch-image com a concorrência atual (5);
//   • grava cada slide assim que as fotos dele chegam (não espera o lote inteiro);
//   • um slide pode ter várias (a principal e as da galeria): buscam juntas e
//     são gravadas de uma vez, para uma não apagar a outra;
//   • se a aba fechar, o que faltou continua "pending" no banco e é retomado
//     na próxima abertura.
// Visuais nativos já aparecem completos; mídia pendente usa o placeholder do
// próprio comando até a imagem chegar.
import { useCallback, useEffect, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fetchSlideAsset, fetchSlideVideo } from "@/lib/slideImage";
import type { GalleryPhoto, SlideVideo } from "../../supabase/functions/_shared/deckFields.ts";
import { imageUrlsOf, type SlideAsset } from "../../supabase/functions/_shared/sceneMedia.ts";

export interface AssetSlide {
  id: string;
  content: any;
}

/** O que mudou no `content` do slide: a foto principal, a galeria ou as duas. */
export interface AssetPatch {
  image_url?: string | null;
  asset?: SlideAsset;
  video?: SlideVideo;
  gallery?: GalleryPhoto[];
}

/** Uma foto do slide com pedido de mídia; `at` é a posição na galeria (-1 = principal). */
interface Shot { at: number; asset: SlideAsset; url: string | null; query?: string; video?: SlideVideo }
interface Settled { shot: Shot; url: string | null; asset: SlideAsset; video?: SlideVideo }

/** Identidade do pedido de mídia (sem o estado da resolução). */
const assetKey = (a: SlideAsset) => JSON.stringify({ ...a, status: undefined, attempts: undefined });

export function shotsOf(content: AssetSlide["content"]): Shot[] {
  const gallery: GalleryPhoto[] = Array.isArray(content?.gallery) ? content.gallery : [];
  return [
    ...(content?.asset ? [{ at: -1, asset: content.asset, url: content.image_url ?? null, query: content.asset.query ?? content.image_query, video: content.video ?? undefined }] : []),
    ...gallery.flatMap((g, at) => (g?.asset ? [{ at, asset: g.asset, url: g.image_url ?? null, query: g.asset.query ?? g.image_query }] : [])),
  ];
}
const pendingOf = (content: AssetSlide["content"]) => shotsOf(content).filter((s) => s.asset.status === "pending");

/**
 * Leva as fotos resolvidas ao conteúdo atual do slide. Se a pessoa trocou a
 * imagem ou o pedido enquanto a busca rodava, a escolha dela vale; foto que só
 * mudou de lugar na galeria é achada pelo pedido.
 */
export function settleShots(content: AssetSlide["content"], settled: Settled[]): AssetPatch | null {
  const open = shotsOf(content);
  const patch: AssetPatch = {};
  for (const { shot, url, asset, video } of settled) {
    const i = open.findIndex((s) => (s.at < 0) === (shot.at < 0) && s.url === shot.url && assetKey(s.asset) === assetKey(shot.asset));
    if (i < 0) continue;
    const [{ at }] = open.splice(i, 1);
    if (at < 0) Object.assign(patch, { image_url: url, asset, ...(video ? { video } : {}) });
    else (patch.gallery ??= [...content.gallery])[at] = { ...content.gallery[at], image_url: url, asset };
  }
  return Object.keys(patch).length ? patch : null;
}

/**
 * Uma aba por vez resolve cada slide. Editor e visualizador do dono abertos
 * juntos buscavam as mesmas imagens em paralelo: custo de IA em dobro e cota
 * da apresentação esgotada. Quem chega depois espera e encontra o resultado
 * já gravado no banco.
 */
const withSlideLock = <T,>(slideId: string, fn: () => Promise<T>): Promise<T> => {
  const locks = typeof navigator !== "undefined" ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  return locks ? locks.request(`slideai-asset:${slideId}`, fn) as Promise<T> : fn();
};

/** Fotos já resolvidas no banco para o slide (outra aba pode ter chegado antes). */
const storedShots = async (slideId: string): Promise<Shot[]> => {
  const { data } = await supabase.from("slides").select("content").eq("id", slideId).maybeSingle();
  return shotsOf(data?.content).filter((s) => s.asset.status !== "pending");
};

const CONCURRENCY = 5;
const MAX_ATTEMPTS = 2;
const QUERY_SUFFIXES = ["wide angle", "close up", "different perspective", "alternative", "minimal", "cinematic"];

export function useProgressiveAssets(opts: {
  presentationId?: string;
  slides: AssetSlide[];
  enabled: boolean;
  onResolved: (slideId: string, patch: AssetPatch) => void | Promise<void>;
}) {
  const { presentationId, slides, enabled, onResolved } = opts;
  const queued = useRef(new Set<string>());
  // Pedidos novos feitos nesta aba ("gerar de novo", chat): resolvem sempre,
  // sem reaproveitar o que está gravado (que é justamente o que se quer trocar).
  const fresh = useRef(new Set<string>());
  const inflight = useRef(0);
  const queue = useRef<string[]>([]);
  const usedUrls = useRef(new Set<string>());
  const usedQueries = useRef(new Set<string>());
  const slidesRef = useRef(slides);
  const onResolvedRef = useRef(onResolved);

  useEffect(() => { slidesRef.current = slides; onResolvedRef.current = onResolved; });

  // URLs já exibidas no deck entram no "evitar" da Pexels.
  useEffect(() => {
    for (const s of slides) for (const url of imageUrlsOf(s.content)) usedUrls.current.add(url);
  }, [slides]);

  /** Busca (ou gera) uma foto. Nunca lança: sem resultado, ela fica como falha. */
  const resolve = useCallback(async (shot: Shot, content: AssetSlide["content"]): Promise<Settled> => {
    const { asset } = shot;
    // Cena em vídeo: a capa dele é a foto do slide. Sem vídeo, segue a busca da foto.
    const video = asset.video && shot.query ? await fetchSlideVideo(shot.query) : null;
    if (video && !usedUrls.current.has(video.poster)) {
      usedUrls.current.add(video.poster);
      return { shot, url: video.poster, video, asset: { ...asset, status: "ready", attempts: (asset.attempts ?? 0) + 1 } };
    }
    // Query desduplicada no deck: a mesma busca não traz a mesma foto duas vezes.
    let query = shot.query;
    if (query) {
      const key = query.toLowerCase();
      if (usedQueries.current.has(key)) query = `${query} ${QUERY_SUFFIXES[usedQueries.current.size % QUERY_SUFFIXES.length]}`;
      usedQueries.current.add(query.toLowerCase());
    }
    let url: string | null = null;
    let tries = 0;
    for (; tries < MAX_ATTEMPTS && !url; tries++) {
      url = await fetchSlideAsset(asset, {
        presentationId,
        avoidUrls: Array.from(usedUrls.current),
        query,
        legacy: shot.at < 0 ? { ai_image_prompt: content?.ai_image_prompt, image_style: content?.image_style, image_query: content?.image_query } : undefined,
      });
      if (url && usedUrls.current.has(url) && asset.source === "pexels") url = null;
    }
    // Marcada já aqui: as outras fotos do mesmo slide estão sendo buscadas agora.
    if (url) usedUrls.current.add(url);
    return { shot, url, asset: { ...asset, status: url ? "ready" : "failed", attempts: (asset.attempts ?? 0) + tries } };
  }, [presentationId]);

  const pump = useCallback(() => {
    while (inflight.current < CONCURRENCY && queue.current.length) {
      const id = queue.current.shift()!;
      const content = slidesRef.current.find((s) => s.id === id)?.content;
      const shots = pendingOf(content);
      if (!shots.length) continue;
      inflight.current += shots.length;
      const reuseStored = !fresh.current.delete(id);
      (async () => {
        try {
          const settled = await withSlideLock(id, async () => {
            const stored = reuseStored ? await storedShots(id).catch(() => []) : [];
            return Promise.all(shots.map((shot) => {
              const i = stored.findIndex((s) => assetKey(s.asset) === assetKey(shot.asset));
              const [done] = i < 0 ? [] : stored.splice(i, 1);
              return done ? { shot, url: done.url, asset: done.asset, video: done.video } : resolve(shot, content);
            }));
          });
          const patch = settleShots(slidesRef.current.find((s) => s.id === id)?.content, settled);
          if (patch) await onResolvedRef.current(id, patch);
        } finally {
          inflight.current -= shots.length;
          pump();
        }
      })();
    }
  }, [resolve]);

  // Enfileira todo ativo pendente ainda não visto nesta sessão (inclui os
  // criados depois, por troca de comando no painel Visual ou pelo chat).
  useEffect(() => {
    if (!enabled || !presentationId) return;
    let added = false;
    for (const s of slides) {
      if (pendingOf(s.content).length && !queued.current.has(s.id)) {
        queued.current.add(s.id);
        queue.current.push(s.id);
        added = true;
      }
    }
    if (added) pump();
  }, [slides, enabled, presentationId, pump]);

  /** Recoloca um slide na fila (ex.: "gerar de novo" no painel Visual). */
  const requeue = useCallback((slideId: string) => {
    queued.current.delete(slideId);
    fresh.current.add(slideId);
  }, []);

  const pending = slides.reduce((n, s) => n + pendingOf(s.content).length, 0);
  return { pending, requeue };
}
