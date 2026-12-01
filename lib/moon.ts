export type MoonName = 'New moon' | 'First quarter' | 'Full moon' | 'Last quarter';
export type MoonPhase = { name: MoonName; at: Date };
const NAMES: MoonName[] = ['New moon', 'First quarter', 'Full moon', 'Last quarter'];

/** Meeus, Astronomical Algorithms ch. 49, main terms: within a few minutes of almanac times. */
function phase(k: number, q: number): Date {
  const T = k / 1236.85, rad = Math.PI / 180, s = (d: number) => Math.sin(d * rad), c = (d: number) => Math.cos(d * rad);
  let jde = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T;
  const E = 1 - 0.002516 * T, M = 2.5534 + 29.1053567 * k, m = 201.5643 + 385.81693528 * k + 0.0107582 * T * T;
  const F = 160.7108 + 390.67050284 * k - 0.0016118 * T * T, O = 124.7746 - 1.56375588 * k + 0.0020672 * T * T;
  if (q === 0 || q === 2) {
    const [a, b, d] = q === 0 ? [-0.4072, 0.17241, 0.01608] : [-0.40614, 0.17302, 0.01614];
    jde += a * s(m) + b * E * s(M) + d * s(2 * m) + 0.0104 * s(2 * F) + 0.00739 * E * s(m - M) - 0.00514 * E * s(m + M) + 0.00208 * E * E * s(2 * M)
      - 0.00111 * s(m - 2 * F) - 0.00057 * s(m + 2 * F) + 0.00056 * E * s(2 * m + M) - 0.00042 * s(3 * m) + 0.00042 * E * s(M + 2 * F) + 0.00038 * E * s(M - 2 * F) - 0.00024 * E * s(2 * m - M) - 0.00017 * s(O);
  } else {
    const W = 0.00306 - 0.00038 * E * c(M) + 0.00026 * c(m) - 0.00002 * c(m - M) + 0.00002 * c(m + M) + 0.00002 * c(2 * F);
    jde += -0.62801 * s(m) + 0.17172 * E * s(M) - 0.01183 * E * s(m + M) + 0.00862 * s(2 * m) + 0.00804 * s(2 * F) + 0.00454 * E * s(m - M) + 0.00204 * E * E * s(2 * M)
      - 0.0018 * s(m - 2 * F) - 0.0007 * s(m + 2 * F) - 0.0004 * s(3 * m) - 0.00034 * E * s(2 * m - M) + 0.00032 * E * s(M + 2 * F) + 0.00032 * E * s(M - 2 * F) - 0.00028 * E * E * s(m + 2 * M) + 0.00027 * E * s(2 * m + M) - 0.00017 * s(O) + (q === 1 ? W : -W);
  }
  return new Date((jde - 2440587.5) * 86400000 - 69200); // dynamical time to UTC
}

/** Every principal phase with from <= time < to. */
export function moonPhases(from: Date, to: Date): MoonPhase[] {
  const k0 = Math.floor((from.getTime() / 86400000 + 2440587.5 - 2451550.1) / 29.530588861) - 1;
  const out: MoonPhase[] = [];
  for (let i = 0; ; i++) {
    const at = phase(k0 + i / 4, i % 4);
    if (at >= to) return out;
    if (at >= from) out.push({ name: NAMES[i % 4], at });
  }
}
