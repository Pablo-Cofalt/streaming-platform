export interface FrameStats {
  frames: number;
  avgFps: number;
  /** 95th percentile time between frames, in ms. */
  p95FrameMs: number;
  /** Share of frames that missed at least one vsync (interval > 1.5 × budget). */
  jankyPct: number;
}

/** Stats from requestAnimationFrame timestamps (ms). */
export function frameStats(timestamps: readonly number[], budgetMs = 1000 / 60): FrameStats {
  const intervals: number[] = [];
  for (let i = 1; i < timestamps.length; i++) {
    intervals.push(timestamps[i]! - timestamps[i - 1]!);
  }
  if (intervals.length === 0) return { frames: 0, avgFps: 0, p95FrameMs: 0, jankyPct: 0 };

  const total = intervals.reduce((a, b) => a + b, 0);
  const sorted = [...intervals].sort((a, b) => a - b);
  const p95 = sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)]!;
  const janky = intervals.filter((ms) => ms > budgetMs * 1.5).length;

  return {
    frames: intervals.length,
    avgFps: round((intervals.length * 1000) / total),
    p95FrameMs: round(p95),
    jankyPct: round((janky / intervals.length) * 100),
  };
}

const round = (n: number) => Math.round(n * 10) / 10;
