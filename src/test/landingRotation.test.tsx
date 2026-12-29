import { act, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AutoProgress } from "@/components/landing/AutoRotateControls";
import type { AutoRotate } from "@/components/landing/useAutoRotate";
import { echoOf, HERO_EXAMPLES, HERO_HOLD_MS, useHeroDemo } from "@/components/landing/useHeroDemo";

describe("landing rotation clock", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it("pauses with the section and resumes only the remaining time", () => {
    const done = vi.fn();
    const auto = { enabled: true, running: true } as AutoRotate;
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const view = render(<AutoProgress auto={auto} ms={7000} onDone={done} />);
    act(() => { vi.advanceTimersByTime(3000); });
    now = 3000;
    view.rerender(<AutoProgress auto={{ ...auto, running: false }} ms={7000} onDone={done} />);
    act(() => { vi.advanceTimersByTime(20000); });
    expect(done).not.toHaveBeenCalled();
    view.rerender(<AutoProgress auto={auto} ms={7000} onDone={done} />);
    act(() => { vi.advanceTimersByTime(3999); });
    expect(done).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("starts the hero without waiting for every external resource and cycles all three examples", () => {
    const { result } = renderHook(() => useHeroDemo());
    act(() => { vi.advanceTimersByTime(1600); });
    expect(result.current.running).toBe(true);
    for (const next of [1, 2, 0]) {
      act(() => { vi.advanceTimersByTime(HERO_HOLD_MS); });
      expect(result.current.example).toBe(next);
      expect(result.current.open).toBe(false);
      act(() => { vi.advanceTimersByTime(2000); });
      expect(result.current.typed).toBe(HERO_EXAMPLES[next].theme);
      expect(result.current.open).toBe(true);
    }
    act(() => result.current.toggle());
    const current = result.current.example;
    act(() => { vi.advanceTimersByTime(30000); });
    expect(result.current.example).toBe(current);
    expect(result.current.running).toBe(false);
  });

  it("waits while the visitor writes, repeats their theme and brings the example back when it is cleared", () => {
    const { result } = renderHook(() => useHeroDemo());
    act(() => { vi.advanceTimersByTime(1600); });
    act(() => { result.current.setWriting(true); result.current.hear("Revolução Francesa"); });
    expect(result.current.open).toBe(false);
    act(() => { vi.advanceTimersByTime(500); });
    expect(result.current.echo).toBe("Francesa! Francesa!");
    act(() => result.current.setWriting(false));
    act(() => { vi.advanceTimersByTime(HERO_HOLD_MS * 4); });
    expect(result.current.example).toBe(0);
    act(() => result.current.hear(""));
    expect(result.current.open).toBe(true);
    act(() => { vi.advanceTimersByTime(HERO_HOLD_MS); });
    expect(result.current.example).toBe(1);
  });

  it("keeps the theme on screen when the visitor writes during a change of example", () => {
    const { result } = renderHook(() => useHeroDemo());
    act(() => result.current.pick(2));
    act(() => { vi.advanceTimersByTime(400); });
    act(() => result.current.hear("Vendas"));
    act(() => { vi.advanceTimersByTime(3000); });
    expect([result.current.open, result.current.echo]).toEqual([false, "Vendas! Vendas!"]);
    act(() => result.current.hear(""));
    expect([result.current.open, result.current.typed]).toEqual([true, HERO_EXAMPLES[2].theme]);
  });

  it("repeats the last word and never overflows the balloon", () => {
    expect(echoOf("Por que o céu é azul?")).toBe("Azul! Azul!");
    expect(echoOf("Guerra Fria, 1947 a 1991")).toBe("1991! 1991!");
    expect(echoOf("Internacionalização")).toBe("Anotado! Anotado!");
    expect(echoOf("  ?! ")).toBe("");
  });

  it("starts a fresh interval when automatic rotation is explicitly resumed", () => {
    const done = vi.fn();
    const auto = { enabled: true, running: true } as AutoRotate;
    let now = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const view = render(<AutoProgress auto={auto} ms={7000} onDone={done} />);
    act(() => { vi.advanceTimersByTime(5000); });
    now = 5000;
    view.rerender(<AutoProgress auto={{ ...auto, enabled: false, running: false }} ms={7000} onDone={done} />);
    view.rerender(<AutoProgress auto={auto} ms={7000} onDone={done} />);
    act(() => { vi.advanceTimersByTime(6999); });
    expect(done).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(done).toHaveBeenCalledTimes(1);
  });
});