/* Лупер: четыре петли, привязанные к такту, три звука, пэды и кольцевая визуализация. */
/* ---------- looper: four loops locked to the bar, recorded from pads, keys or the field ---------- */
const LCOL = ["#ff5aa8", "#3fe0ff", "#c9ea3e", "#ff8a3d"];
const LP = {
  len: 2,
  inst: "bell",
  slots: LCOL.map((c, i) => ({ i, col: c, st: "empty", notes: [], L: 32, start: 0, inst: "bell" })),
};
const ST_TXT = { empty: "пусто", armed: "ждёт такт", rec: "запись", play: "играет", mute: "тишина" };
function bellAt(m, t, pan, dest) {
  const { ctx } = A,
    g = ctx.createGain();
  let d = dest || A.user;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1) * 0.8;
    p.connect(d);
    d = p;
  }
  g.connect(d);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.42, t + 0.01);
  g.gain.setTargetAtTime(0, t + 0.02, 0.5);
  osc("sine", hz(m), t, t + 3, g);
  osc("triangle", hz(m) * 2, t, t + 3, g, 0.18);
}
function bassAt(m, t) {
  const { ctx } = A,
    g = ctx.createGain(),
    f = ctx.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.setValueAtTime(1400, t);
  f.frequency.exponentialRampToValueAtTime(260, t + 0.35);
  f.Q.value = 6;
  f.connect(g);
  g.connect(A.master);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.5, t + 0.01);
  g.gain.setTargetAtTime(0, t + 0.18, 0.12);
  osc("sawtooth", hz(m - 24), t, t + 1, f);
  osc("square", hz(m - 24) * 1.004, t, t + 1, f, 0.5);
}
function drumAt(m, t) {
  const { ctx, nb } = A,
    i = SC.indexOf(m),
    g = ctx.createGain();
  g.connect(A.master);
  if (i < 4) {
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(160 - i * 14, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    g.gain.setValueAtTime(0.9, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    o.connect(g);
    o.start(t);
    o.stop(t + 0.45);
    return;
  }
  const s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter();
  s.buffer = nb;
  if (i < 8) {
    f.type = "bandpass";
    f.frequency.value = 1500 + i * 120;
    f.Q.value = 0.8;
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    const o = ctx.createOscillator();
    o.frequency.value = 190;
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.3, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(og);
    og.connect(A.master);
    o.start(t);
    o.stop(t + 0.12);
  } else {
    f.type = "highpass";
    f.frequency.value = 6500 + i * 200;
    g.gain.setValueAtTime(0.28, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + (i === 10 ? 0.3 : 0.06));
  }
  s.connect(f);
  f.connect(g);
  s.start(t, Math.random() * 0.3);
  s.stop(t + 0.35);
}
function instAt(inst, m, t, pan = 0) {
  if (inst === "bass") bassAt(m, t);
  else if (inst === "drum") drumAt(m, t);
  else bellAt(m, t, pan);
}
const nowStep = () => {
  if (!A || !playing) return Math.floor(curX * TOTAL);
  return (((step - Math.round((nextT - A.ctx.currentTime) / sd())) % TOTAL) + TOTAL) % TOTAL;
};
/* live note from field, keys or pads: plays the looper's sound and lands in the loop being recorded */
function liveNote(m, pan, mark) {
  if (!A) initAudio();
  userN++;
  userFlash = 1;
  instAt(LP.inst, m, A.ctx.currentTime + 0.01, pan);
  const r = LP.slots.find((s) => s.st === "rec");
  if (r) {
    const p = nowStep() % r.L;
    r.notes.push({ p, m, i: LP.inst });
    r.flash = 1;
  }
  if (mark) {
    addNote({ c: "u", x: curX, y: (SC.indexOf(m) + 0.5) / SC.length, r: 9, life: 3 });
    if (playing) tlAdd(4, curX, 0.8 / TOTAL);
  }
}
function loopTick(s, t) {
  for (const sl of LP.slots) {
    if (sl.st === "armed" && s % sl.L === 0) {
      sl.st = "rec";
      sl.start = s;
      sl.notes = [];
      EV.push({ t, f: renderSlots });
    } else if (sl.st === "rec" && s % sl.L === 0 && s !== sl.start) {
      sl.st = sl.notes.length ? "play" : "empty";
      EV.push({ t, f: renderSlots });
    }
    if (sl.st === "play" || (sl.st === "rec" && s !== sl.start)) {
      const pos = s % sl.L;
      for (const n of sl.notes)
        if (n.p === pos && sl.st === "play") {
          instAt(n.i, n.m, t, 0);
          const nn = n;
          EV.push({
            t,
            f: () => {
              nn.hit = performance.now();
              userFlash = Math.max(userFlash, 0.5);
            },
          });
        }
    }
  }
}
function tapSlot(i) {
  const sl = LP.slots[i];
  if (sl.st === "empty") {
    sl.L = 16 * LP.len;
    sl.inst = LP.inst;
    sl.st = "armed";
    if (!playing) start();
  } else if (sl.st === "armed") sl.st = "empty";
  else if (sl.st === "rec") sl.st = sl.notes.length ? "play" : "empty";
  else if (sl.st === "play") sl.st = "mute";
  else if (sl.st === "mute") sl.st = "play";
  renderSlots();
}
function clearSlot(i) {
  const sl = LP.slots[i];
  sl.st = "empty";
  sl.notes = [];
  renderSlots();
}
$("slots").innerHTML = LP.slots
  .map(
    (s) =>
      `<div class="slot" data-st="empty" style="--c:${s.col}"><button class="glass" data-i="${s.i}"><i></i><span>Петля ${s.i + 1}</span><small>пусто</small></button><button class="x" data-x="${s.i}" aria-label="Стереть петлю ${s.i + 1}">✕</button></div>`,
  )
  .join("");
function renderSlots() {
  document.querySelectorAll(".slot").forEach((el, i) => {
    const s = LP.slots[i];
    el.dataset.st = s.st;
    el.querySelector("small").textContent =
      s.st === "play" || s.st === "mute" ? `${ST_TXT[s.st]} · ${s.notes.length}` : ST_TXT[s.st];
  });
  const r = LP.slots.find((s) => s.st === "rec"),
    a = LP.slots.find((s) => s.st === "armed"),
    n = LP.slots.filter((s) => s.st === "play").length;
  $("lstate").textContent = r
    ? "Запись"
    : a
      ? "Готовься"
      : n
        ? `${n} ${n === 1 ? "петля" : "петли"}`
        : "Лупер";
  $("lsub").textContent = r
    ? "играй: пэды, клавиши A–L или поле"
    : a
      ? "запись начнётся с нового такта"
      : n
        ? "нажми петлю — заглушить, ✕ — стереть"
        : "нажми петлю, чтобы записать";
}
$("slots").onclick = (e) => {
  const x = e.target.closest("[data-x]");
  if (x) {
    clearSlot(+x.dataset.x);
    return;
  }
  const b = e.target.closest("[data-i]");
  if (b) tapSlot(+b.dataset.i);
};
const segPick = (id, fn) => {
  $(id).onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    $(id)
      .querySelectorAll("button")
      .forEach((t) => t.setAttribute("aria-pressed", String(t === b)));
    fn(b.dataset.v);
  };
};
segPick("llen", (v) => (LP.len = +v));
segPick("linst", (v) => (LP.inst = v));
const KEYL = ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'"];
$("pads").innerHTML = SC.map(
  (m, i) => `<button class="glass" data-k="${i}" aria-label="Нота ${i + 1}">${KEYL[i]}</button>`,
).join("");
function padHit(i) {
  const b = document.querySelector(`#pads [data-k="${i}"]`);
  if (!b) return;
  b.classList.add("hit");
  setTimeout(() => b.classList.remove("hit"), 160);
}
$("pads").addEventListener("pointerdown", (e) => {
  const b = e.target.closest("[data-k]");
  if (!b) return;
  e.preventDefault();
  const i = +b.dataset.k;
  if (!playing) start();
  liveNote(SC[i], (i / 10) * 2 - 1, true);
  padHit(i);
});
renderSlots();
const lcv = $("lc"),
  lx = lcv.getContext("2d");
function drawLoop() {
  const d = devicePixelRatio || 1,
    S = Math.round(lcv.clientWidth * d);
  if (!S) return;
  if (lcv.width !== S) {
    lcv.width = lcv.height = S;
  }
  const c = lx,
    cx0 = S / 2,
    now = performance.now(),
    cur = nowStep();
  c.clearRect(0, 0, S, S);
  LP.slots.forEach((sl, k) => {
    const R = S * (0.46 - k * 0.065),
      P = hx(sl.col),
      act = sl.st !== "empty",
      dim = sl.st === "mute" ? 0.35 : 1;
    for (let j = 0; j < 64; j++) {
      const a = (j / 64) * TAU - Math.PI / 2;
      c.fillStyle = `rgba(255,255,255,${act ? 0.16 : 0.07})`;
      c.beginPath();
      c.arc(cx0 + Math.cos(a) * R, cx0 + Math.sin(a) * R, 1.1 * d, 0, TAU);
      c.fill();
    }
    if (!act) return;
    const ph = (cur % sl.L) / sl.L,
      ha = ph * TAU - Math.PI / 2;
    if (sl.st === "rec" || sl.st === "play") {
      c.strokeStyle = rgba(sl.st === "rec" ? [1, 0.25, 0.35] : P, 0.55 * dim);
      c.lineWidth = 3 * d;
      c.lineCap = "round";
      c.beginPath();
      c.arc(cx0, cx0, R, -Math.PI / 2, ha);
      c.stroke();
    }
    for (const n of sl.notes) {
      const a = (n.p / sl.L) * TAU - Math.PI / 2,
        hit = n.hit ? Math.max(0, 1 - (now - n.hit) / 500) : 0,
        r = (4 + hit * 7) * d,
        x = cx0 + Math.cos(a) * R,
        y = cx0 + Math.sin(a) * R;
      const g = c.createRadialGradient(x, y, 0, x, y, r * 2.6);
      g.addColorStop(0, rgba([1, 1, 1], dim));
      g.addColorStop(0.35, rgba(P, 0.9 * dim));
      g.addColorStop(1, rgba(P, 0));
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r * 2.6, 0, TAU);
      c.fill();
    }
    const hx0 = cx0 + Math.cos(ha) * R,
      hy = cx0 + Math.sin(ha) * R,
      g = c.createRadialGradient(hx0, hy, 0, hx0, hy, 12 * d);
    g.addColorStop(0, "#fff");
    g.addColorStop(0.4, rgba(P, 0.8 * dim));
    g.addColorStop(1, rgba(P, 0));
    c.fillStyle = g;
    c.beginPath();
    c.arc(hx0, hy, 12 * d, 0, TAU);
    c.fill();
  });
}
