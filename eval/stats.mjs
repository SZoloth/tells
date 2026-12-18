// Small statistics helpers for the eval scripts. No dependencies.

// Wilson score interval for k successes in n trials, 95% by default. Returns percentages.
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 100];
  const p = k / n;
  const d = 1 + z * z / n;
  const mid = (p + z * z / (2 * n)) / d;
  const half = (z / d) * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, mid - half) * 100, Math.min(1, mid + half) * 100];
}

// Exact two-sided McNemar test on the discordant pairs: b = only A caught, c = only B caught.
export function mcnemar(b, c) {
  const n = b + c;
  if (!n) return 1;
  const k = Math.min(b, c);
  let tail = 0;
  let choose = 1; // C(n, 0)
  for (let i = 0; i <= k; i++) {
    if (i > 0) choose = choose * (n - i + 1) / i;
    tail += choose;
  }
  return Math.min(1, 2 * tail / 2 ** n);
}

// Nearest-rank percentile, q in [0, 1].
export function percentile(xs, q) {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(q * s.length) - 1))];
}
