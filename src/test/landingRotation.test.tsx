import { act, render, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AutoProgress } from "@/components/landing/AutoRotateControls";
import type { AutoRotate } from "@/components/landing/useAutoRotate";
import { DEMO_SLIDE_MS, useHeroDemo } from "@/components/landing/useHeroDemo";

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
      for (let slide = 0; slide < 4; slide++) {
        act(() => { vi.advanceTimersByTime(DEMO_SLIDE_MS); });
      }
      expect(result.current.example).toBe(next);
      act(() => { vi.advanceTimersByTime(2500); });
      expect(result.current.ready).toBe(true);
    }
    act(() => result.current.toggle());
    const current = result.current.example;
    act(() => { vi.advanceTimersByTime(30000); });
    expect(result.current.example).toBe(current);
    expect(result.current.running).toBe(false);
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