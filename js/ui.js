/* Интерфейс: плитки голосов, переключатели, ползунки, главный цикл анимации и управление полем. */
/* ---------- UI ---------- */
const TILES = [
  { id: "r", name: "Бас", sub: "канал R" },
  { id: "g", name: "Пад", sub: "канал G" },
  { id: "b", name: "Мелодия", sub: "канал B" },
  { id: "m", name: "Ритм", sub: "канал RGB" },
  { id: "u", name: "Ты", sub: "игра поверх" },
];
const TC = {
  r: ["#ff8a4f", "#e8455a", "#2a3d0e"],
  g: ["#c9ea3e", "#3fcf7a", "#0e3a1c"],
  b: ["#2f78ff", "#0b2bb0", "#020413"],
  m: ["#ff3d8a", "#9b3dff", "#3a0a2a"],
  u: ["#ff5aa8", "#ff8a2e", "#3a0f22"],
};
$("tiles").innerHTML = TILES.map((t) => {
  const P = TC[t.id];
  return `<button class="tile" data-c="${t.id}" style="--o1:${P[0]};--o2:${P[1]};--in:${P[2]}" aria-pressed="${t.id === act}"><canvas></canvas><span class="tt">${t.name}<span>${t.sub}</span></span><span class="tbig" id="v-${t.id}">0</span><span class="tb" id="w-${t.id}"></span></button>`;
}).join("");
const tileC = [...document.querySelectorAll(".tile canvas")];
const word = (v) => (v > 0.66 ? "громко" : v > 0.33 ? "ровно" : "тихо");
function drawTiles() {
  tileC.forEach((cv, i) => {
    const id = TILES[i].id,
      c = cv.getContext("2d"),
      W = cv.width,
      H = cv.height,
      d = devicePixelRatio || 1;
    if (!W) return;
    c.clearRect(0, 0, W, H);
    const pl = W * 0.11,
      pr = W * 0.89,
      pt = H * 0.64,
      pb = H * 0.84,
      X = (t) => pl + t * (pr - pl),
      Y = (v) => pt + (1 - v) * (pb - pt);
    if (id === "u") {
      c.strokeStyle = "rgba(255,255,255,.6)";
      c.lineWidth = 1.2 * d;
      c.lineCap = "round";
      const n = 28;
      for (let j = 0; j < n; j++) {
        const x = pl + (j * (pr - pl)) / (n - 1),
          amp =
            (0.15 + 0.85 * Math.abs(Math.sin(T * 2 + j * 0.7)) * (j % 5 === 2 ? 1 : 0.45)) * (pb - pt) * 0.5;
        c.beginPath();
        c.moveTo(x, (pt + pb) / 2 - amp);
        c.lineTo(x, (pt + pb) / 2 + amp);
        c.stroke();
      }
      return;
    }
    c.strokeStyle = "rgba(255,255,255,.92)";
    c.lineWidth = 1.5 * d;
    c.lineCap = "round";
    c.beginPath();
    for (let j = 0; j <= 48; j++) {
      const t = j / 48,
        v = val(id, t);
      j ? c.lineTo(X(t), Y(v)) : c.moveTo(X(t), Y(v));
    }
    c.stroke();
    const hx0 = X(curX),
      hy = Y(V[id]);
    c.fillStyle = "#fff";
    c.beginPath();
    c.moveTo(hx0, hy - 4 * d);
    c.lineTo(hx0 - 4 * d, hy - 10 * d);
    c.lineTo(hx0 + 4 * d, hy - 10 * d);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(hx0, hy, 2.4 * d, 0, TAU);
    c.fill();
  });
}
$("tll").innerHTML = ROWS.map((r) => `<div>${r[1]}</div>`).join("");
$("tlr").innerHTML = ROWS.map((r, i) => `<div id="cn${i}">0</div>`).join("");
const setSlider = (id, v) => $(id).style.setProperty("--v", v + "%");
setSlider("slb", ((92 - 70) / 70) * 100);
setSlider("slc", 35);
function setPB() {
  $("pb").textContent = playing ? "❚❚ Пауза" : "▶ Играть";
}
setPB();
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const txt = {};
const put = (id, v) => {
  if (txt[id] !== v) {
    txt[id] = v;
    $(id).textContent = v;
  }
};
function ui() {
  $("ph").style.left = `calc(6px + ${curX} * (100% - 12px))`;
  {
    const tot = TOTAL * sd();
    $("knob").style.left = curX * 100 + "%";
    $("tip").style.left = clamp(curX, 0.1, 0.9) * 100 + "%";
    put("tip", `${fmt(curX * tot)} · ${sec.name}`);
    put("tend", fmt(tot));
    $("trk").setAttribute("aria-valuenow", Math.round(curX * 100));
  }
  for (const c of CHN) {
    put("v-" + c.id, String(Math.round(V[c.id] * 100)));
    put("w-" + c.id, word(V[c.id]));
  }
  put("v-u", "+" + userN);
  put("w-u", mode === "play" ? "играешь" : "нажми");
  const tot = TOTAL * sd(),
    bar = Math.floor(curX * BARS);
  put("nsec", sec.name);
  put("ntime", `${fmt(curX * tot)} / ${fmt(tot)} · ${chordName(chordKey(sec, bar))}`);
}
let last = performance.now();
const RMq = matchMedia("(prefers-reduced-motion: reduce)");
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  T += dt * (RMq.matches ? 0.3 : 1);
  if (A && playing) {
    const ct = A.ctx.currentTime;
    while (EV.length && EV[0].t <= ct) EV.shift().f();
  }
  sec = secAt(Math.floor(curX * BARS));
  thump *= Math.exp(-dt * 5);
  for (const c of "rgbm") V[c] = val(c, curX);
  fdt = dt;
  measure(dt);
  drawField(now);
  drawSide();
  drawTiles();
  ui();
  if (!$("view-loop").hidden) drawLoop();
  const M = updateMood(dt);
  if (rec) drawRec(M);
  requestAnimationFrame(frame);
}
const fit = (cv, el, scale = 1, dpr = true) => {
  const d = dpr ? devicePixelRatio || 1 : 1;
  if (!el.clientWidth) return d;
  cv.width = Math.max(1, Math.round(el.clientWidth * d * scale));
  cv.height = Math.max(1, Math.round(el.clientHeight * d * scale));
  return d;
};
const roF = new ResizeObserver(() => {
  FD = fit(fc, field);
  fit(bc, field, BK, false);
});
roF.observe(field);
const roT = new ResizeObserver(() => {
  TD = fit(tc, tc);
  drawTL();
});
roT.observe(tc);
const roS = new ResizeObserver(() => {
  SD = fit(mc, mc);
  fit(ccv, ccv);
});
roS.observe(mc);
const roTi = new ResizeObserver(() => tileC.forEach((c) => fit(c, c)));
roTi.observe($("tiles"));
document.fonts && document.fonts.ready.then(drawTL);

function seek(x) {
  curX = clamp(x, 0, 0.9999);
  if (playing) {
    step = Math.floor(curX * TOTAL);
    nextT = A.ctx.currentTime + 0.05;
    EV.length = 0;
  }
  notes = notes.filter((n) => n.x <= curX);
  tlEv = tlEv.filter((e) => e.x <= curX);
  counts.fill(0);
  tlEv.forEach((e) => counts[e.row]++);
  drawTL();
}
$("pb").onclick = () => (playing ? stop() : start());
$("go").onclick = (e) => {
  e.stopPropagation();
  start();
};
$("tiles").onclick = (e) => {
  const b = e.target.closest(".tile");
  if (!b) return;
  const id = b.dataset.c;
  if (id === "u") mode = "play";
  else {
    act = id;
    mode = "edit";
  }
  document.querySelectorAll(".tile").forEach((t) => t.setAttribute("aria-pressed", t === b));
};
{
  const trk = $("trk");
  let sd0 = false,
    lt = 0;
  const go = (e) => {
    const r = trk.getBoundingClientRect();
    seek((e.clientX - r.left) / r.width);
  };
  trk.addEventListener("pointerdown", (e) => {
    sd0 = true;
    trk.setPointerCapture(e.pointerId);
    go(e);
  });
  trk.addEventListener("pointermove", (e) => {
    if (sd0 && performance.now() - lt > 60) {
      lt = performance.now();
      go(e);
    }
  });
  trk.addEventListener("pointerup", () => (sd0 = false));
  trk.addEventListener("pointercancel", () => (sd0 = false));
  trk.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      seek(curX + (e.key === "ArrowRight" ? 0.025 : -0.025));
    }
  });
}
tc.addEventListener("pointerdown", (e) => {
  const r = tc.getBoundingClientRect();
  seek((e.clientX - r.left - 6) / (r.width - 12));
});
$("bpm").oninput = (e) => {
  bpm = +e.target.value;
  put("bo", bpm + " BPM");
  setSlider("slb", ((bpm - 70) / 70) * 100);
  if (A) A.dl.delayTime.setTargetAtTime(sd() * 3, A.ctx.currentTime, 0.1);
};
$("chaos").oninput = (e) => {
  chaos = e.target.value / 100;
  put("co", e.target.value + "%");
  setSlider("slc", +e.target.value);
};
let preset = null;
try {
  preset =
    localStorage.getItem("curves-nino-preset") || (localStorage.getItem("curves-nino-v1") ? null : "arka");
} catch (e) {
  preset = "arka";
}
function setPreset(p) {
  preset = p;
  document
    .querySelectorAll("#pre [data-p]")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.p === p)));
  try {
    p ? localStorage.setItem("curves-nino-preset", p) : localStorage.removeItem("curves-nino-preset");
  } catch (e) {}
}
setPreset(preset);
document.querySelectorAll("#pre [data-p]").forEach(
  (b) =>
    (b.onclick = () => {
      const p = b.dataset.p;
      setCurves(PRE[p]());
      if (p === "rnd") newMotifs();
      setPreset(p);
    }),
);
/* views: colour of music / looper / timeline */
function showView(v) {
  document
    .querySelectorAll("#views button")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  ["mood", "loop", "tl"].forEach((k) => ($("view-" + k).hidden = k !== v));
  if (v === "tl") requestAnimationFrame(drawTL);
}
$("views").onclick = (e) => {
  const b = e.target.closest("button");
  if (b) showView(b.dataset.v);
};

/* field: edit curves or play on top */
function loc(e) {
  const r = fc.getBoundingClientRect(),
    G = geo();
  const x = (e.clientX - r.left) * G.d,
    y = (e.clientY - r.top) * G.d;
  return {
    ...G,
    x,
    y,
    t: (x - G.pl) / (G.W - 2 * G.pl),
    v: 1 - (y - G.pt) / (G.H - G.pt - G.pb),
    fx: clamp((e.clientX - r.left) / r.width),
  };
}
function nearest(g) {
  let idx = -1,
    best = 16 * g.d;
  C[act].forEach((q, i) => {
    const dd = Math.hypot(g.X(q[0]) - g.x, g.Y(q[1]) - g.y);
    if (dd < best) {
      best = dd;
      idx = i;
    }
  });
  return idx;
}
let down = false,
  lastU = 0;
function playAt(g) {
  lastU = performance.now();
  const v = clamp(g.v, 0, 0.999),
    n = SC[Math.floor(v * SC.length)];
  liveNote(n, g.fx * 2 - 1, false);
  addNote({ c: "u", x: clamp(g.t), y: clamp(g.v, 0.02, 0.98), r: 9, life: 3 });
  if (playing) tlAdd(4, curX, 0.8 / TOTAL);
}
fc.addEventListener("pointerdown", (e) => {
  const g = loc(e);
  fc.setPointerCapture(e.pointerId);
  if (mode === "play") {
    down = true;
    if (!playing) start();
    playAt(g);
    return;
  }
  if (tw) {
    C = clone(C);
    tw = null;
  }
  const P = C[act];
  let i = nearest(g);
  if (i < 0 || true) setPreset(null);
  if (i < 0) {
    if (P.length >= 12) return;
    const nx = clamp(g.t, 0.01, 0.99),
      ny = clamp(g.v);
    i = P.findIndex((q) => q[0] > nx);
    if (i < 0) i = P.length - 1;
    P.splice(i, 0, [nx, ny]);
  }
  drag = i;
});
fc.addEventListener("pointermove", (e) => {
  if (mode === "play") {
    if (down && performance.now() - lastU > 110) playAt(loc(e));
    return;
  }
  if (drag < 0) return;
  const g = loc(e),
    P = C[act],
    n = P.length;
  let nx = clamp(g.t);
  if (drag === 0) nx = 0;
  else if (drag === n - 1) nx = 1;
  else nx = clamp(nx, P[drag - 1][0] + 0.012, P[drag + 1][0] - 0.012);
  P[drag] = [nx, clamp(g.v)];
});
const end = () => {
  down = false;
  if (drag >= 0) {
    drag = -1;
    save();
  }
};
fc.addEventListener("pointerup", end);
fc.addEventListener("pointercancel", end);
fc.addEventListener("dblclick", (e) => {
  if (mode !== "edit") return;
  const i = nearest(loc(e)),
    P = C[act];
  if (i > 0 && i < P.length - 1) {
    P.splice(i, 1);
    save();
  }
});
const KEYS = ["KeyA", "KeyS", "KeyD", "KeyF", "KeyG", "KeyH", "KeyJ", "KeyK", "KeyL", "Semicolon", "Quote"];
addEventListener("keydown", (e) => {
  if (e.target.matches("input,textarea")) return;
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    playing ? stop() : start();
    return;
  }
  const i = KEYS.indexOf(e.code);
  if (i < 0 || e.repeat || e.metaKey || e.ctrlKey) return;
  if (!playing) start();
  liveNote(SC[i], (i / 10) * 2 - 1, true);
  padHit(i);
});
requestAnimationFrame(frame);
