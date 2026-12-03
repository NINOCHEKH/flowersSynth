/* Кривые автоматизации (по одной на голос), пресеты, сглаженная интерполяция и изинг между пресетами. */
const ev11 = (f) => Array.from({ length: 11 }, (_, i) => [i / 10, +clamp(f(i / 10)).toFixed(3)]);
const PRE = {
  arka: () => ({
    r: [
      [0, 0.15],
      [0.15, 0.4],
      [0.38, 0.55],
      [0.5, 0.9],
      [0.72, 0.85],
      [0.86, 0.35],
      [1, 0.1],
    ],
    g: [
      [0, 0.7],
      [0.3, 0.5],
      [0.45, 0.35],
      [0.6, 0.8],
      [0.85, 0.75],
      [1, 0.6],
    ],
    b: [
      [0, 0.1],
      [0.15, 0.45],
      [0.35, 0.3],
      [0.5, 0.9],
      [0.7, 0.95],
      [0.82, 0.4],
      [1, 0.15],
    ],
    m: [
      [0, 0.05],
      [0.15, 0.3],
      [0.35, 0.4],
      [0.47, 0.78],
      [0.72, 0.92],
      [0.8, 0.3],
      [1, 0],
    ],
  }),
  volna: () => ({
    r: ev11((x) => 0.5 + 0.35 * Math.sin(x * 12.57)),
    g: ev11((x) => 0.55 + 0.3 * Math.sin(x * 12.57 + 2)),
    b: ev11((x) => 0.5 + 0.4 * Math.sin(x * 18.85 + 1)),
    m: ev11((x) => 0.45 + 0.4 * Math.sin(x * 12.57 + 4)),
  }),
  pulse: () => {
    const p = (lo, hi, o) => Array.from({ length: 11 }, (_, i) => [i / 10, (i + o) % 2 ? hi : lo]);
    return { r: p(0.2, 0.85, 0), g: p(0.75, 0.35, 0), b: p(0.3, 0.9, 1), m: p(0.15, 0.95, 1) };
  },
  shtil: () => ({
    r: [
      [0, 0.25],
      [0.5, 0.35],
      [1, 0.2],
    ],
    g: [
      [0, 0.8],
      [0.5, 0.65],
      [1, 0.75],
    ],
    b: [
      [0, 0.2],
      [0.5, 0.4],
      [1, 0.15],
    ],
    m: [
      [0, 0],
      [0.5, 0.12],
      [1, 0],
    ],
  }),
  rnd: () => {
    const o = {};
    for (const c of "rgbm") {
      const n = 5 + Math.floor(Math.random() * 3),
        p = [];
      for (let i = 0; i < n; i++) {
        let x = i / (n - 1);
        if (i && i < n - 1) x = clamp(x + (Math.random() - 0.5) * 0.08, 0.02, 0.98);
        const base = x < 0.6 ? x / 0.6 : 1 - ((x - 0.6) / 0.4) * 0.85;
        p.push([x, +clamp(0.12 + base * 0.5 + (Math.random() - 0.5) * 0.55).toFixed(3)]);
      }
      o[c] = p;
    }
    return o;
  },
};
const clone = (o) => JSON.parse(JSON.stringify(o));
let C;
try {
  const s = JSON.parse(localStorage.getItem("curves-nino-v1"));
  if (s && "rgbm".split("").every((c) => Array.isArray(s[c]) && s[c].length >= 2)) C = s;
} catch (e) {}
if (!C) C = PRE.arka();
const save = () => {
  try {
    localStorage.setItem("curves-nino-v1", JSON.stringify(C));
  } catch (e) {}
};
function ev(p, x) {
  const n = p.length;
  if (x <= p[0][0]) return p[0][1];
  if (x >= p[n - 1][0]) return p[n - 1][1];
  const d = [],
    m = [];
  for (let k = 0; k < n - 1; k++) d.push((p[k + 1][1] - p[k][1]) / Math.max(1e-4, p[k + 1][0] - p[k][0]));
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let k = 1; k < n - 1; k++) m[k] = d[k - 1] * d[k] <= 0 ? 0 : (d[k - 1] + d[k]) / 2;
  for (let k = 0; k < n - 1; k++) {
    if (d[k] === 0) {
      m[k] = m[k + 1] = 0;
      continue;
    }
    const a = m[k] / d[k],
      b = m[k + 1] / d[k],
      s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[k] = t * a * d[k];
      m[k + 1] = t * b * d[k];
    }
  }
  let i = 0;
  while (x > p[i + 1][0]) i++;
  const h = p[i + 1][0] - p[i][0],
    t = (x - p[i][0]) / h,
    t2 = t * t,
    t3 = t2 * t;
  return clamp(
    (2 * t3 - 3 * t2 + 1) * p[i][1] +
      (t3 - 2 * t2 + t) * h * m[i] +
      (-2 * t3 + 3 * t2) * p[i + 1][1] +
      (t3 - t2) * h * m[i + 1],
  );
}
let tw = null;
function val(c, x) {
  const v = ev(C[c], x);
  if (!tw) return v;
  const k = Math.min(1, (performance.now() - tw.t0) / 1400);
  if (k >= 1) {
    tw = null;
    return v;
  }
  const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2;
  return ev(tw.from[c], x) * (1 - e) + v * e;
}
function setCurves(n) {
  tw = { from: clone(C), t0: performance.now() };
  C = n;
  save();
}
let MO = {};
function newMotifs() {
  for (const s of SEC)
    MO[s.id] = Array.from({ length: 8 }, () =>
      Math.random() < 0.22 ? null : { i: Math.floor(Math.random() * 4), o: Math.random() < 0.25 ? 1 : 0 },
    );
}
newMotifs();
