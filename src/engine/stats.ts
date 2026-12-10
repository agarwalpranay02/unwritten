/** Small, dependency-free statistics used by the successor score and the benchmark. */

/** Wilson score interval for a proportion k/n. */
export function wilson(k: number, n: number, z = 1.96): { p: number; low: number; high: number } {
  if (n === 0) return { p: 0, low: 0, high: 0 };
  const p = k / n;
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / denom;
  return { p, low: Math.max(0, center - half), high: Math.min(1, center + half) };
}

/**
 * Cohen's kappa: agreement between two raters beyond what chance would give.
 * 1 is perfect agreement, 0 is chance level.
 */
export function cohenKappa(a: string[], b: string[]): number {
  const n = a.length;
  if (n === 0) return 0;
  let agree = 0;
  const ca: Record<string, number> = {};
  const cb: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    if (a[i] === b[i]) agree++;
    ca[a[i]] = (ca[a[i]] ?? 0) + 1;
    cb[b[i]] = (cb[b[i]] ?? 0) + 1;
  }
  const po = agree / n;
  let pe = 0;
  for (const k of new Set([...Object.keys(ca), ...Object.keys(cb)])) pe += ((ca[k] ?? 0) / n) * ((cb[k] ?? 0) / n);
  if (pe === 1) return po === 1 ? 1 : 0;
  return (po - pe) / (1 - pe);
}

/** Plain-language reading of kappa, following Landis and Koch (1977). */
export function kappaLabel(k: number): string {
  if (k < 0) return 'worse than chance';
  if (k < 0.2) return 'slight';
  if (k < 0.4) return 'fair';
  if (k < 0.6) return 'moderate';
  if (k < 0.8) return 'substantial';
  return 'almost perfect';
}

export function mean(xs: number[]): number {
  return xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
}

export function std(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) * (x - m), 0) / (xs.length - 1));
}

/** 95% confidence interval for a mean, using the normal approximation. */
export function meanCI(xs: number[]): { mean: number; low: number; high: number } {
  const m = mean(xs);
  const half = xs.length > 1 ? (1.96 * std(xs)) / Math.sqrt(xs.length) : 0;
  return { mean: m, low: m - half, high: m + half };
}
