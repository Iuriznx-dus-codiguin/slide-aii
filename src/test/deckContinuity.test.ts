import { describe, expect, it } from "vitest";
import { heirs, itemSlot, labelsOf, MAX_ITEMS, Thread } from "@/components/deck/continuity";
import type { DeckContent } from "@/components/deck/kit";

const cards = (headline: string, ...labels: string[]) => ({ headline, cards: labels.map((label) => ({ label })) }) as unknown as DeckContent;
/** Reserva os lugares de um slide e devolve a identidade de cada um. */
const draw = (thread: Thread, ...slots: string[]) => Object.fromEntries(slots.map((s) => [s, thread.claim(s, `dono-${s}`)]));

describe("continuidade das formas entre slides", () => {
  it("itens com o mesmo nome continuam sendo a mesma forma, em qualquer ordem", () => {
    const a = new Thread("a", cards("Etapas", "Plantio", "Rega", "Colheita"), null);
    const before = draw(a, "item-0", "item-1", "item-2");
    const b = new Thread("b", cards("Custos", "COLHEITA", "Plantio"), a);
    const after = draw(b, "item-0", "item-1");
    expect(after["item-0"].id).toBe(before["item-2"].id);
    expect(after["item-1"].id).toBe(before["item-0"].id);
    expect(after["item-0"].kept).toBe(true);
  });

  it("o item que vira assunto cresce e ocupa o painel ou a foto do slide seguinte; na volta, retorna ao lugar", () => {
    const list = cards("Etapas", "Plantio", "Rega", "Colheita");
    const detail = { headline: "A colheita em junho", body_text: "Texto" } as unknown as DeckContent;
    const a = new Thread("a", list, null);
    const before = draw(a, "item-0", "item-1", "item-2");
    const b = new Thread("b", detail, a);
    const photo = draw(b, "photo").photo;
    expect(photo.id).toBe(before["item-2"].id);
    const back = new Thread("c", list, b);
    expect(draw(back, "item-2")["item-2"].id).toBe(photo.id);
  });

  it("os demais herdam na ordem de leitura e nenhuma forma tem dois donos", () => {
    const a = new Thread("a", cards("Um", "A1", "B1", "C1"), null);
    const before = draw(a, "panel", "item-0", "item-1", "item-2");
    const b = new Thread("b", cards("Dois", "X1", "Y1", "Z1", "W1"), a);
    const after = draw(b, "panel", "item-0", "item-1", "item-2", "item-3");
    expect(after.panel.id).toBe(before.panel.id);
    expect(after["item-0"].id).toBe(before["item-0"].id);
    expect(after["item-3"].kept).toBe(false);
    const ids = Object.values(after).map((l) => l.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("dois desenhos no mesmo lugar: só o primeiro é ligado, e pedir de novo não muda nada", () => {
    const t = new Thread("a", cards("Um", "A1"), null);
    const first = t.claim("line", "x");
    expect(t.claim("line", "x")).toBe(first);
    expect(t.claim("line", "y").id).toBeUndefined();
  });

  it("linha só vira linha, e o limite de formas ligadas vale para listas longas", () => {
    const accepts = heirs({ title: "", labels: [] }, { title: "", labels: [] });
    expect(accepts("line")).toEqual(["line"]);
    expect(accepts("rule")).toEqual(["rule"]);
    expect(itemSlot(MAX_ITEMS - 1)).toBe(`item-${MAX_ITEMS - 1}`);
    expect(itemSlot(MAX_ITEMS)).toBeUndefined();
    expect(labelsOf(cards("Muitos", ..."ABCDEFGHIJ")).length).toBe(MAX_ITEMS);
  });

  it("não segura os slides antigos na memória", () => {
    const a = new Thread("a", cards("Um", "A1"), null);
    const b = new Thread("b", cards("Dois", "A1"), a);
    new Thread("c", cards("Tres", "A1"), b);
    expect((b as unknown as { prev: unknown }).prev).toBeNull();
  });

  it("o texto espera o título e as formas chegarem, menos no primeiro slide", () => {
    const a = new Thread("a", cards("Um", "A1"), null);
    expect(a.arrival).toBe(0);
    draw(a, "item-0");
    const b = new Thread("b", cards("Dois", "B1"), a);
    const c = new Thread("c", { headline: "Fim" } as unknown as DeckContent, b);
    expect(b.arrival).toBeGreaterThan(c.arrival);
    expect(c.arrival).toBeGreaterThan(0);
  });
});
