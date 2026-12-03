/* Поле-диаграмма: капли-метаболы голосов, цветы, кривые, теги, мотив/случайность и хронология. */
/* ---------- visuals ---------- */
const FF = 'TTD,"TT Days Sans",Manrope,sans-serif';
const field = $("field"),
  fc = $("fc"),
  fx = fc.getContext("2d"),
  bc = $("bc"),
  bx = bc.getContext("2d", { willReadFrequently: true });
const tc = $("tc"),
  tx = tc.getContext("2d"),
  mc = $("mc"),
  mx = mc.getContext("2d"),
  ccv = $("cc"),
  cx = ccv.getContext("2d");
let FD = 1,
  TD = 1,
  SD = 1,
  curX = 0,
  sec = SEC[0],
  thump = 0,
  T = 0,
  act = "r",
  drag = -1,
  mode = "edit",
  chordN = 0,
  userN = 0;
let notes = [],
  tlEv = [];
const counts = [0, 0, 0, 0, 0];
const V = { r: 0, g: 0, b: 0, m: 0 };
const rgba = (c, a = 1) =>
  `rgba(${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)},${a})`;
const toHex = (c) =>
  "#" +
  c
    .map((v) =>
      Math.round(clamp(v) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")
    .toUpperCase();
const BK = 0.25; /* metaball buffer: quarter of CSS pixels */
function geo() {
  const d = FD,
    W = fc.width,
    H = fc.height,
    cw = W / d,
    narrow = cw < 700,
    pl = Math.max(20, cw * 0.03) * d,
    pt = (narrow ? 62 : 52) * d,
    pb = 26 * d;
  return {
    d,
    W,
    H,
    pt,
    pb,
    pl,
    narrow,
    X: (t) => pl + t * (W - 2 * pl),
    Y: (v) => pt + (1 - v) * (H - pt - pb),
  };
}
function addNote(n) {
  n.t0 = performance.now();
  notes.push(n);
  if (notes.length > 900) notes.shift();
}
function resetCycle() {
  notes = [];
  tlEv = [];
  chordN = 0;
  counts.fill(0);
  drawTL();
  if (rec && performance.now() - recT0 > 3000) stopRec(true);
}
function tagW(c, text, d) {
  c.font = `700 ${12 * d}px ${FF}`;
  return c.measureText(text).width + 12 * d;
}
function tag(c, text, x, y, d) {
  const w = tagW(c, text, d),
    h = 20 * d;
  c.fillStyle = "rgba(255,255,255,.92)";
  c.beginPath();
  c.roundRect ? c.roundRect(x, y - h / 2, w, h, h / 2) : c.rect(x, y - h / 2, w, h);
  c.fill();
  c.fillStyle = "#050608";
  c.textBaseline = "middle";
  c.fillText(text, x + 6 * d, y + 0.5 * d);
  c.textBaseline = "alphabetic";
}
/* metaballs: soft colour fields drawn small, then the alpha is thresholded so touching drops melt together */
function gblob(x, y, r, P, a) {
  const g = bx.createRadialGradient(x, y, 0, x, y, r * 1.7);
  g.addColorStop(0, rgba(P[0], a));
  g.addColorStop(0.33, rgba(P[1], a * 0.96));
  g.addColorStop(0.6, rgba(P[2], a * 0.56));
  g.addColorStop(1, rgba(P[2], 0));
  bx.fillStyle = g;
  bx.beginPath();
  bx.arc(x, y, r * 1.7, 0, TAU);
  bx.fill();
}
function drawBlobs(now, G) {
  const w = bc.width,
    h = bc.height,
    k = w / G.W;
  bx.clearRect(0, 0, w, h);
  for (const n of notes) {
    const age = (now - n.t0) / 1000;
    if (age >= n.life) continue;
    const f = 1 - age / n.life;
    if (n.c === "g") gblob(G.X(n.x) * k, G.Y(n.y) * k, n.r * 1.6 * G.d * k, PR.g, 0.5 * f);
    else gblob(G.X(n.x) * k, G.Y(n.y) * k, (n.r * 1.5 + 5) * (0.5 + 0.5 * f) * G.d * k, PR[n.c], f);
  }
  CHN.forEach((ch, i) => {
    const v = V[ch.id],
      P = PR[ch.id],
      x = G.X(curX) * k,
      y = G.Y(v) * k,
      r = (26 + v * 78) * (1 + (ch.id === "r" || ch.id === "m" ? thump * 0.08 : 0)) * G.d * k;
    for (let j = 0; j < 3; j++) {
      const an = T * (0.35 + 0.17 * j) * (j % 2 ? -1 : 1) + i * 2 + j * 2.1,
        dd = r * (0.5 + 0.12 * Math.sin(T * 0.8 + j));
      gblob(
        x + Math.cos(an) * dd,
        y + Math.sin(an) * dd * 0.85,
        r * 0.6,
        [P[(j + 1) % 3], P[(j + 2) % 3], P[j % 3]],
        0.9,
      );
    }
    gblob(x, y, r, P, 1);
  });
  const im = bx.getImageData(0, 0, w, h),
    D = im.data;
  for (let i = 3; i < D.length; i += 4) {
    const a = D[i] / 255;
    D[i] =
      a < 0.16 ? 0 : a < 0.4 ? 86 * Math.min(1, (a - 0.16) / 0.06) : 86 + 156 * Math.min(1, (a - 0.4) / 0.07);
  }
  bx.putImageData(im, 0, 0);
}
/* flowers: closed buds like a starfield; loud music opens their petals and lights a glow behind them */
let loud = 0,
  fdt = 0;
const abuf = new Float32Array(1024);
function measure(dt) {
  let tg = 0;
  if (A && playing) {
    A.an.getFloatTimeDomainData(abuf);
    let s = 0;
    for (let i = 0; i < abuf.length; i++) s += abuf[i] * abuf[i];
    tg = clamp((Math.sqrt(s / abuf.length) - 0.03) * 3.6);
  }
  loud += (tg - loud) * (tg > loud ? 1 - Math.exp(-dt * 12) : 1 - Math.exp(-dt * 2.2));
}
const rnd = (() => {
  let s = 7;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
})();
const FL = Array.from({ length: 130 }, (_, i) => ({
  x: rnd(),
  y: 0.04 + rnd() * 0.92,
  c: "rgbm"[Math.floor(rnd() * 4)],
  th: 0.12 + rnd() * 0.62,
  sz: 6 + rnd() * 10,
  n: 5 + Math.floor(rnd() * 3),
  rot: rnd() * TAU,
  spin: (rnd() - 0.5) * 0.5,
  sa: Math.PI / 2 + (rnd() - 0.5) * 1.4,
  sl: 5 + rnd() * 18,
  o: 0,
}));
const DUST = Array.from({ length: 180 }, () => [rnd(), rnd(), 0.4 + rnd() * 0.8, 0.04 + rnd() * 0.1]);
function drawFlowers(c, G) {
  const { d, W, H, X, Y } = G,
    dt = fdt;
  for (const p of DUST) {
    c.fillStyle = `rgba(255,255,255,${p[3]})`;
    c.fillRect(p[0] * W, p[1] * H, p[2] * d, p[2] * d);
  }
  for (const f of FL) {
    const near = Math.exp(-(((f.x - curX) * 5) ** 2));
    const tg = clamp(clamp((loud - f.th) / 0.22) * (0.55 + 0.45 * V[f.c]) + loud * near * 0.45);
    f.o += (tg - f.o) * (tg > f.o ? 1 - Math.exp(-dt * 6) : 1 - Math.exp(-dt * 1.6));
    const x = X(f.x),
      y = Y(f.y),
      o = f.o,
      P = PR[f.c],
      s = f.sz * d;
    c.strokeStyle = `rgba(255,255,255,${0.12 - 0.06 * o})`;
    c.lineWidth = d;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(f.sa) * f.sl * d * (1 - 0.5 * o), y + Math.sin(f.sa) * f.sl * d * (1 - 0.5 * o));
    c.stroke();
    if (o > 0.02) {
      c.globalCompositeOperation = "lighter";
      const gl = c.createRadialGradient(x, y, 0, x, y, s * 3.4 * o);
      gl.addColorStop(0, rgba(P[1], 0.55 * o));
      gl.addColorStop(0.5, rgba(P[2], 0.18 * o));
      gl.addColorStop(1, rgba(P[2], 0));
      c.fillStyle = gl;
      c.beginPath();
      c.arc(x, y, s * 3.4 * o, 0, TAU);
      c.fill();
      c.globalCompositeOperation = "source-over";
      const pg = c.createRadialGradient(x, y, 0, x, y, s * 1.25 * o + 1);
      pg.addColorStop(0, rgba(P[1]));
      pg.addColorStop(0.55, rgba(P[1]));
      pg.addColorStop(1, rgba(P[2]));
      c.fillStyle = pg;
      c.globalAlpha = 0.4 + 0.55 * o;
      c.beginPath();
      for (let k = 0; k < f.n; k++) {
        const a = f.rot + T * f.spin + (k * TAU) / f.n,
          dd = s * 0.55 * o;
        c.moveTo(x + Math.cos(a) * dd + s * 0.6 * o, y + Math.sin(a) * dd);
        c.ellipse(
          x + Math.cos(a) * dd,
          y + Math.sin(a) * dd,
          s * 0.6 * o + 0.5,
          s * 0.25 * o + 0.4,
          a,
          0,
          TAU,
        );
      }
      c.fill();
      c.globalAlpha = 1;
    }
    c.fillStyle = `rgba(255,255,255,${0.16 + 0.3 * o})`;
    c.beginPath();
    c.arc(x, y, (0.8 + 0.5 * o) * d, 0, TAU);
    c.fill();
  }
}
function drawField(now) {
  const G = geo(),
    { d, W, H, pt, pb, X, Y } = G,
    c = fx;
  if (!W) return;
  drawBlobs(now, G);
  c.clearRect(0, 0, W, H);
  c.fillStyle = "rgba(255,255,255,.025)";
  c.fillRect(X(sec.a / BARS), pt, ((sec.b - sec.a) / BARS) * (W - 2 * G.pl), H - pt - pb);
  drawFlowers(c, G);
  c.font = `700 ${12 * d}px ${FF}`;
  SEC.forEach((S, i) => {
    c.fillStyle = S === sec ? "#fff" : "rgba(255,255,255,.45)";
    c.fillText(S.name.toUpperCase(), X(S.a / BARS), (G.narrow && i % 2 ? 44 : 26) * d);
  });
  const px = X(curX),
    pg = c.createLinearGradient(0, pt, 0, H);
  pg.addColorStop(0, "rgba(255,255,255,0)");
  pg.addColorStop(0.35, "rgba(255,255,255,.45)");
  pg.addColorStop(0.65, "rgba(255,255,255,.45)");
  pg.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = pg;
  c.fillRect(px - d * 0.75, pt, 1.5 * d, H - pt);
  for (const ch of CHN) {
    c.beginPath();
    for (let i = 0; i <= 180; i++) {
      const t = i / 180,
        v = val(ch.id, t);
      i ? c.lineTo(X(t), Y(v)) : c.moveTo(X(t), Y(v));
    }
    const on = ch.id === act && mode === "edit";
    c.strokeStyle = on ? ch.col : ch.col + "60";
    c.lineWidth = (on ? 2.2 : 1.3) * d;
    c.lineCap = "round";
    c.stroke();
  }
  for (const n of notes) {
    const age = (now - n.t0) / 1000,
      a = age < n.life ? 0.95 - (0.6 * age) / n.life : 0.32;
    c.fillStyle = `rgba(255,255,255,${a})`;
    c.beginPath();
    c.arc(X(n.x), Y(n.y), (n.c === "g" ? 2.6 : 1.8) * d, 0, TAU);
    c.fill();
  }
  // подписываем только последние аккорды, чтобы теги не наслаивались; у старых остаётся точка
  const tagged = notes.filter((n) => n.tag).slice(G.narrow ? -3 : -5);
  for (const n of tagged) {
    const x = X(n.x),
      y = Y(n.y) - 14 * d,
      w = tagW(c, n.tag, d);
    tag(c, n.tag, clamp(x - w / 2, 0, W - w), y, d);
  }
  const mk = CHN.map((ch) => ({ ch, v: V[ch.id], y: Y(V[ch.id]) })).sort((a, b) => a.y - b.y);
  let ly = -1e9;
  for (const m of mk) {
    const r = (26 + m.v * 78) * d;
    c.fillStyle = "#fff";
    c.beginPath();
    c.arc(px, m.y, 2.6 * d, 0, TAU);
    c.fill();
    const txt = `${m.ch.tab} ${Math.round(m.v * 100)}`,
      w = tagW(c, txt, d),
      ty = Math.max(m.y, ly + 24 * d);
    ly = ty;
    let tx0 = px + r * 1.15 + 8 * d;
    if (tx0 + w > W) tx0 = px - r * 1.15 - 8 * d - w;
    tag(c, txt, tx0, ty, d);
  }
  if (mode === "edit") {
    const ac = CHN.find((q) => q.id === act);
    C[act].forEach((q, i) => {
      const x = X(q[0]),
        y = Y(q[1]);
      c.fillStyle = i === drag ? ac.col : BG;
      c.strokeStyle = ac.col;
      c.lineWidth = 2 * d;
      c.beginPath();
      c.arc(x, y, 7 * d, 0, TAU);
      c.fill();
      c.stroke();
      c.fillStyle = "#fff";
      c.beginPath();
      c.arc(x, y, 1.8 * d, 0, TAU);
      c.fill();
    });
  }
}
const soft = (c, x, y, r, P, a = 1) => {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(P[0], a));
  g.addColorStop(0.5, rgba(P[1], a * 0.85));
  g.addColorStop(1, rgba(P[2], 0));
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};
function drawSide() {
  const S = sec,
    W = mc.width,
    H = mc.height,
    d = SD,
    s = Math.floor(curX * TOTAL),
    k = Math.floor(s / S.lead) % 8;
  mx.clearRect(0, 0, W, H);
  MO[S.id].forEach((mo, i) => {
    const x = 12 * d + (i * (W - 24 * d)) / 7;
    if (!mo) {
      mx.fillStyle = "rgba(255,255,255,.3)";
      mx.beginPath();
      mx.arc(x, H - 12 * d, 2.5 * d, 0, TAU);
      mx.fill();
      return;
    }
    const y = H - 12 * d - ((mo.i + 4 * mo.o) / 7) * (H - 24 * d);
    soft(mx, x, y, (i === k && playing ? 15 : 10) * d, PR.b);
  });
  const W2 = ccv.width,
    H2 = ccv.height,
    n = 3 + Math.round(chaos * 34);
  cx.clearRect(0, 0, W2, H2);
  for (let i = 0; i < n; i++) {
    const p = CL[i],
      j = chaos * 5 * d;
    soft(
      cx,
      p[0] * W2 + Math.sin(T * 1.7 + i) * j,
      p[1] * H2 + Math.cos(T * 1.3 + i * 2) * j,
      p[2] * 1.4 * d,
      PR.m,
    );
  }
}
const CL = Array.from({ length: 40 }, (_, i) => {
  const a = i * 2.39996,
    r = Math.sqrt(i / 40) * 0.42;
  return [0.5 + Math.cos(a) * r * 1.15, 0.5 + Math.sin(a) * r, 5 + ((i * 37) % 7)];
});
function tlX(x) {
  return 6 * TD + x * (tc.width - 12 * TD);
}
function drawTLev(e) {
  const d = TD,
    y = 30 * d + e.row * 20 * d;
  tx.fillStyle = LINE[ROWS[e.row][0]];
  tx.fillRect(tlX(e.x), y, Math.max(1.5 * d, e.w * (tc.width - 12 * d)), 14 * d);
}
function drawTL() {
  const W = tc.width,
    H = tc.height,
    d = TD;
  if (!W) return;
  tx.clearRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) {
    tx.fillStyle = "rgba(255,255,255,.05)";
    tx.beginPath();
    tx.roundRect
      ? tx.roundRect(0, 30 * d + i * 20 * d, W, 14 * d, 7 * d)
      : tx.rect(0, 30 * d + i * 20 * d, W, 14 * d);
    tx.fill();
  }
  tx.font = `700 ${12 * d}px ${FF}`;
  tx.fillStyle = "rgba(255,255,255,.6)";
  SEC.forEach((S) => {
    const t = S.name.toUpperCase(),
      room = tlX(S.b / BARS) - tlX(S.a / BARS) - 8 * d;
    if (tx.measureText(t).width > room) return;
    tx.fillText(t, tlX(S.a / BARS), 16 * d);
  });
  tlEv.forEach(drawTLev);
  ROWS.forEach((r, i) => ($("cn" + i).textContent = counts[i]));
}
function tlAdd(row, x, w) {
  const e = { row, x, w };
  tlEv.push(e);
  counts[row]++;
  drawTLev(e);
  $("cn" + row).textContent = counts[row];
}
