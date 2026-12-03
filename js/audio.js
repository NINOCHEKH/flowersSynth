/* Звук: Web Audio, четыре голоса (бас, пад, мелодия, ритм), эффекты и планировщик шагов композиции. */
let A = null,
  playing = false,
  step = 0,
  nextT = 0,
  bpm = 92,
  chaos = 0.35,
  timer = null;
const EV = [];
const sd = () => 60 / bpm / 4;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
const secAt = (bar) => SEC.find((s) => bar >= s.a && bar < s.b) || SEC[0];
const chordKey = (S, bar) => S.ch[Math.floor((bar - S.a) / S.hold) % S.ch.length];
const chordName = (k) => k.replace("Bb", "B♭");
function initAudio() {
  const ctx = new (window.AudioContext || window.webkitAudioContext)();
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  const out = ctx.createGain();
  out.gain.value = 0.85;
  comp.connect(out);
  out.connect(ctx.destination);
  const recDest = ctx.createMediaStreamDestination();
  out.connect(recDest);
  const an = ctx.createAnalyser();
  an.fftSize = 1024;
  out.connect(an);
  const master = ctx.createGain();
  master.connect(comp);
  const rv = ctx.createConvolver(),
    len = ctx.sampleRate * 3,
    ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = ir.getChannelData(c);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  rv.buffer = ir;
  const rvG = ctx.createGain();
  rvG.gain.value = 0.32;
  rv.connect(rvG);
  rvG.connect(comp);
  const dl = ctx.createDelay(2),
    fb = ctx.createGain(),
    dlf = ctx.createBiquadFilter(),
    dlG = ctx.createGain();
  dlf.type = "lowpass";
  dlf.frequency.value = 2600;
  fb.gain.value = 0.38;
  dlG.gain.value = 0.3;
  dl.delayTime.value = sd() * 3;
  dl.connect(dlf);
  dlf.connect(fb);
  fb.connect(dl);
  dlf.connect(dlG);
  dlG.connect(master);
  const bus = (type, f) => {
    const g = ctx.createGain(),
      fl = ctx.createBiquadFilter();
    g.gain.value = 0;
    fl.type = type;
    fl.frequency.value = f;
    g.connect(fl);
    fl.connect(master);
    return { g, fl };
  };
  const B = {
    r: bus("lowpass", 400),
    g: bus("lowpass", 900),
    b: bus("lowpass", 3000),
    m: bus("highpass", 30),
  };
  B.g.fl.connect(rv);
  B.b.fl.connect(rv);
  B.b.fl.connect(dl);
  const user = ctx.createGain();
  user.gain.value = 0.5;
  user.connect(master);
  user.connect(dl);
  user.connect(rv);
  const nb = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate),
    nd = nb.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  A = { ctx, B, dl, user, nb, recDest, an, master };
}
function osc(type, f, t, end, dest, gain = 1, det = 0) {
  const o = A.ctx.createOscillator();
  o.type = type;
  o.frequency.value = f;
  o.detune.value = det;
  if (gain !== 1) {
    const g = A.ctx.createGain();
    g.gain.value = gain;
    o.connect(g);
    g.connect(dest);
  } else o.connect(dest);
  o.start(t);
  o.stop(end);
}
function bassNote(m, t, dur, vel) {
  const g = A.ctx.createGain();
  g.connect(A.B.r.g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.012);
  g.gain.setTargetAtTime(vel * 0.55, t + 0.012, 0.12);
  g.gain.setTargetAtTime(0, t + dur, 0.06);
  osc("sawtooth", hz(m), t, t + dur + 0.6, g);
  osc("square", hz(m) * 1.003, t, t + dur + 0.6, g, 0.4);
}
function padChord(ns, t, dur) {
  for (const m of ns) {
    const g = A.ctx.createGain();
    g.connect(A.B.g.g);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + Math.min(0.9, dur * 0.4));
    g.gain.setTargetAtTime(0, t + dur, 0.5);
    for (const dt of [-8, 8]) osc("sawtooth", hz(m), t, t + dur + 3, g, 1, dt);
  }
}
function leadNote(m, t, vel) {
  const g = A.ctx.createGain();
  g.connect(A.B.b.g);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vel, t + 0.006);
  g.gain.setTargetAtTime(0, t + 0.01, 0.2);
  osc("triangle", hz(m), t, t + 1.6, g);
  osc("sine", hz(m) * 2, t, t + 1.6, g, 0.25);
}
function kick(t, v) {
  const { ctx, B } = A,
    o = ctx.createOscillator(),
    g = ctx.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  o.connect(g);
  g.connect(B.m.g);
  o.start(t);
  o.stop(t + 0.4);
}
function hat(t, v) {
  const { ctx, B, nb } = A,
    s = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  s.buffer = nb;
  f.type = "highpass";
  f.frequency.value = 7000;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
  s.connect(f);
  f.connect(g);
  g.connect(B.m.g);
  s.start(t, Math.random() * 0.4);
  s.stop(t + 0.08);
}
function tick() {
  const ct = A.ctx.currentTime;
  while (nextT < ct + 0.12) {
    sched(step, nextT);
    nextT += sd();
    step = (step + 1) % TOTAL;
  }
}
function sched(s, t) {
  const bar = s >> 4,
    pos = s & 15,
    x = s / TOTAL,
    S = secAt(bar),
    key = chordKey(S, bar),
    ch = CH[key],
    B = A.B;
  const r = val("r", x),
    g = val("g", x),
    b = val("b", x),
    m = val("m", x),
    d = sd();
  B.r.g.gain.setTargetAtTime(0.06 + r * 0.5, t, 0.1);
  B.r.fl.frequency.setTargetAtTime(90 + r * r * 2600, t, 0.1);
  B.g.g.gain.setTargetAtTime(0.04 + g * 0.9, t, 0.25);
  B.g.fl.frequency.setTargetAtTime(250 + g * g * 4200, t, 0.25);
  B.b.g.gain.setTargetAtTime(0.08 + b * 0.6, t, 0.1);
  B.b.fl.frequency.setTargetAtTime(700 + b * b * 6500, t, 0.1);
  B.m.g.gain.setTargetAtTime(0.3 + 0.7 * m, t, 0.1);
  EV.push({
    t,
    f: () => {
      curX = x;
      if (s === 0) resetCycle();
    },
  });
  if (pos === 0 && (bar - S.a) % S.hold === 0) {
    padChord(ch.n, t, d * 16 * S.hold);
    EV.push({
      t,
      f: () => {
        chordN++;
        addNote({ c: "g", x, y: val("g", x), r: 30, dash: 1, tag: chordN + " " + chordName(key), life: 5 });
        tlAdd(2 - 1, x, (16 * S.hold) / TOTAL);
      },
    });
  }
  if (r > 0.06 && S.bass.includes(pos)) {
    const oct = S.id === "climax" && (pos === 6 || pos === 14) ? 12 : 0,
      dur = S.bass.length > 3 ? d * 2.2 : S.bass.length > 1 ? d * 4 : d * 14,
      bn = ch.b + oct;
    bassNote(bn, t, dur, 0.5 + r * 0.5);
    EV.push({
      t,
      f: () => {
        thump = 1;
        addNote({ c: "r", x, y: clamp(val("r", x) + (bn - 42) * 0.008, 0.03, 0.97), r: 10, life: 2.5 });
        tlAdd(0, x, dur / d / TOTAL);
      },
    });
  }
  if (b > 0.06 && pos % S.lead === 0) {
    const mo = MO[S.id][Math.floor(s / S.lead) % 8];
    let note = null;
    if (mo) note = ch.n[mo.i] + 12 + 12 * mo.o;
    else if (Math.random() < chaos * 0.4) note = ch.n[Math.floor(Math.random() * 4)] + 12;
    if (note && Math.random() < 0.3 + 0.7 * b) {
      const q = Math.random();
      if (q < chaos * 0.5) {
        let i = 0,
          best = 99;
        SCL.forEach((n, j) => {
          if (Math.abs(n - note) < best) {
            best = Math.abs(n - note);
            i = j;
          }
        });
        note = SCL[clamp(i + Math.floor(Math.random() * 5) - 2, 0, SCL.length - 1)];
      } else if (q < chaos * 0.65) note = clamp(note + (Math.random() < 0.5 ? 12 : -12), 64, 93);
      leadNote(note, t, 0.16 + 0.22 * b);
      const n2 = note;
      EV.push({
        t,
        f: () => {
          addNote({
            c: "b",
            x,
            y: clamp(val("b", x) + (n2 - 77) * 0.012, 0.03, 0.97),
            r: 4 + b * 5,
            life: 2.2,
          });
          tlAdd(2, x, (S.lead * 0.55) / TOTAL);
        },
      });
    }
  }
  const busy = S.id === "climax";
  if (m > 0.3 && pos % (busy ? 1 : 2) === 0 && Math.random() < m * (pos % 4 === 2 ? 1 : 0.7)) {
    hat(t, (0.04 + m * 0.18) * (pos % 4 === 2 ? 1 : 0.55));
    EV.push({ t, f: () => tlAdd(3, x, 0.3 / TOTAL) });
  }
  if (m > 0.5 && pos % 4 === 0 && (busy || pos % 8 === 0)) {
    kick(t, 0.55 + 0.4 * m);
    EV.push({
      t,
      f: () => {
        thump = Math.max(thump, 0.6);
        addNote({ c: "m", x, y: val("m", x), r: 5, life: 1.6 });
        tlAdd(3, x, 1.1 / TOTAL);
      },
    });
  }
  loopTick(s, t);
}
function start() {
  if (!A) initAudio();
  A.ctx.resume();
  if (playing) return;
  playing = true;
  step = Math.floor(curX * TOTAL) % TOTAL;
  nextT = A.ctx.currentTime + 0.06;
  A.dl.delayTime.setTargetAtTime(sd() * 3, A.ctx.currentTime, 0.05);
  timer = setInterval(tick, 25);
  tick();
  document.body.classList.add("playing");
  setPB();
}
function stop() {
  playing = false;
  clearInterval(timer);
  EV.length = 0;
  document.body.classList.remove("playing");
  setPB();
}
