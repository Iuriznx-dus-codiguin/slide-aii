// Fila de imagens do editor e do visualizador: um slide pode ter várias fotos.
import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { settleShots, shotsOf, useProgressiveAssets, type AssetPatch, type AssetSlide } from "@/hooks/useProgressiveAssets";

const fetchSlideAsset = vi.fn();
vi.mock("@/lib/slideImage", () => ({ fetchSlideAsset: (...a: unknown[]) => fetchSlideAsset(...a) }));
let stored: unknown = null;
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: stored ? { content: stored } : null }) }) }) }) },
}));

const ask = (query: string, status = "pending") => ({ source: "pexels", status, query }) as never;
const photo = (query: string, image_url: string | null = null, status = "pending") => ({ image_query: query, image_url, asset: ask(query, status) });
const run = (slides: AssetSlide[]) => {
  const saves: [string, AssetPatch][] = [];
  const hook = renderHook(({ slides }) => useProgressiveAssets({ presentationId: "p", slides, enabled: true, onResolved: (id, patch) => { saves.push([id, patch]); } }), { initialProps: { slides } });
  return { saves, ...hook };
};

beforeEach(() => { fetchSlideAsset.mockReset(); stored = null; });

describe("fotos pendentes de um slide", () => {
  it("a principal e as da galeria chegam numa gravação só, sem repetir foto", async () => {
    let n = 0;
    // O banco de imagens devolve a mesma foto na primeira tentativa de todas.
    fetchSlideAsset.mockImplementation(async () => (n++ < 3 ? "/igual.jpg" : `/foto-${n}.jpg`));
    const { saves, result } = run([{ id: "s1", content: { image_url: null, asset: ask("horta"), gallery: [photo("rega"), photo("colheita")] } }]);
    expect(result.current.pending).toBe(3);
    await waitFor(() => expect(saves).toHaveLength(1));
    const [, patch] = saves[0];
    const urls = [patch.image_url, ...patch.gallery!.map((g) => g.image_url)];
    expect(new Set(urls).size).toBe(3);
    expect([patch.asset, ...patch.gallery!.map((g) => g.asset)].map((a) => a!.status)).toEqual(["ready", "ready", "ready"]);
    expect(patch.gallery!.map((g) => g.image_query)).toEqual(["rega", "colheita"]);
  });

  it("foto que não veio fica marcada como falha e não derruba as outras", async () => {
    fetchSlideAsset.mockImplementation(async (_asset: unknown, { query }: { query: string }) => (query.startsWith("rega") ? null : "/ok.jpg"));
    const { saves } = run([{ id: "s1", content: { gallery: [photo("rega"), photo("colheita")] } }]);
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0][1].gallery!.map((g) => [g.image_url, (g.asset as { status: string }).status])).toEqual([[null, "failed"], ["/ok.jpg", "ready"]]);
  });

  it("o que outra aba já gravou é aproveitado, sem buscar de novo", async () => {
    stored = { gallery: [photo("rega", "/da-outra-aba.jpg", "ready")] };
    fetchSlideAsset.mockResolvedValue("/nova.jpg");
    const { saves } = run([{ id: "s1", content: { gallery: [photo("rega"), photo("colheita")] } }]);
    await waitFor(() => expect(saves).toHaveLength(1));
    expect(saves[0][1].gallery!.map((g) => g.image_url)).toEqual(["/da-outra-aba.jpg", "/nova.jpg"]);
    expect(fetchSlideAsset).toHaveBeenCalledTimes(1);
  });
});

describe("settleShots", () => {
  const settled = (content: AssetSlide["content"]) => shotsOf(content).map((shot, i) => ({ shot, url: `/${i}.jpg`, asset: { ...shot.asset, status: "ready" } as never }));

  it("a troca feita pela pessoa durante a busca vale; a foto que mudou de lugar é achada", () => {
    const before = { gallery: [photo("a"), photo("b"), photo("c")] };
    const now = { gallery: [photo("c"), { ...photo("a"), image_url: "/escolhida.jpg" }, photo("b")] };
    expect(settleShots(now, settled(before))!.gallery!.map((g) => g.image_url)).toEqual(["/2.jpg", "/escolhida.jpg", "/1.jpg"]);
  });

  it("nada a gravar quando a foto saiu do slide", () => {
    expect(settleShots({ gallery: [] }, settled({ gallery: [photo("a")] }))).toBeNull();
    expect(settleShots(undefined, settled({ asset: ask("a"), image_url: null }))).toBeNull();
  });
});
