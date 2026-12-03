/* «Цвет твоей музыки»: 3D-шар на WebGL, настроение трека и запись видео. */
/* ---------- colour of your music ---------- */
const MOODS = {
  глубокая: ["#0b1a4a", "#2a3fd1", "#6a5cff", "#3fd1ff", "#c9ecff"],
  задумчивая: ["#08242a", "#1aa7a0", "#4f8dff", "#b48cff", "#d8f7ff"],
  ночная: ["#12062a", "#7a2bd6", "#ff3d8a", "#4f8dff", "#e8d6ff"],
  нежная: ["#3a1d5a", "#b48cff", "#ff9ad5", "#ffd1e8", "#fff2f7"],
  тёплая: ["#5a1a0a", "#ff5a2e", "#ff9a3d", "#ffd25a", "#fff3c4"],
  яркая: ["#0a2a3a", "#2fd47a", "#c9ea3e", "#3fe0ff", "#f2fff0"],
  тревожная: ["#2a0610", "#c4123a", "#ff3d6e", "#ff8a3d", "#ffd0a8"],
};
const MR = {};
for (const k in MOODS) MR[k] = MOODS[k].map(hx);
let moodKey = "глубокая",
  userFlash = 0,
  wt = 0;
const moodP = MR[moodKey].map((c) => [...c]);
function moodTarget() {
  const key = chordKey(sec, Math.floor(curX * BARS)),
    E = (V.r + V.b + V.m) / 3;
  if (key === "A" || key === "Asus") return "тревожная";
  if (key === "Dm7" || key === "Gm7") return E < 0.4 ? "глубокая" : E < 0.7 ? "задумчивая" : "ночная";
  return E < 0.4 ? "нежная" : E < 0.7 ? "тёплая" : "яркая";
}
function waves(c, S, t, P, amp) {
  c.fillStyle = rgba(P[0]);
  c.fillRect(0, 0, S, S);
  const cx0 = S / 2,
    cy0 = S / 2;
  for (let k = 0; k < 7; k++) {
    const base = S * (0.8 - k * 0.1),
      col = P[1 + (k % 4)],
      ox = Math.sin(t * 0.4 + k * 1.7) * S * 0.045,
      oy = Math.cos(t * 0.33 + k * 2.3) * S * 0.045;
    c.beginPath();
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * TAU,
        r =
          base *
          0.5 *
          (1 +
            amp *
              (0.12 * Math.sin(3 * a + t * 0.9 + k) +
                0.07 * Math.sin(5 * a - t * 1.3 + k * 2) +
                0.05 * Math.sin(2 * a + t * 0.5 + k * 3)));
      const x = cx0 + ox + Math.cos(a) * r,
        y = cy0 + oy + Math.sin(a) * r;
      i ? c.lineTo(x, y) : c.moveTo(x, y);
    }
    c.closePath();
    c.fillStyle = rgba(col, 0.88);
    c.fill();
  }
}
const mood = $("mood"),
  disc = $("disc");
/* a real 3D ball: WebGL sphere, flowing colour waves live on its surface, trackball rotation with momentum */
const gl = mood.getContext("webgl", {
  premultipliedAlpha: true,
  preserveDrawingBuffer: true,
  antialias: true,
});
let moodx = null,
  GLP = null;
const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;
uniform vec2 R;uniform float t,amp;uniform mat3 M;uniform vec3 c0,c1,c2,c3,c4;
float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n3(p);p*=2.03;a*=.5;}return s;}
vec3 pal(float x){x=clamp(x,0.,1.)*4.;if(x<1.)return mix(c0,c1,x);if(x<2.)return mix(c1,c2,x-1.);if(x<3.)return mix(c2,c3,x-2.);return mix(c3,c4,x-3.);}
void main(){
 vec2 uv=(gl_FragCoord.xy*2.-R)/min(R.x,R.y)*1.08;float r=length(uv);
 float g=smoothstep(1.075,1.,r)*exp(-max(r-1.,0.)*12.)*.55;vec3 gc=pal(.6);
 if(r>=1.){gl_FragColor=vec4(gc*g,g);return;}
 vec3 n=vec3(uv,sqrt(max(0.,1.-r*r))),p=M*n;
 vec3 q=p*1.05;float w=fbm(q+vec3(0.,0.,t*.15));
 float v=fbm(q*1.25+w*(1.6+amp)+vec3(t*.1,-t*.07,t*.05));
 float bands=.5+.5*sin(v*8.+t*.7+p.y*2.2);
 vec3 col=pal(smoothstep(.1,.9,mix(v,bands,.55)));
 vec3 L=normalize(vec3(-.45,.6,.75));
 float dif=.62+.38*max(dot(n,L),0.);
 float spec=pow(max(dot(reflect(-L,n),vec3(0.,0.,1.)),0.),36.)*.55;
 float fres=pow(1.-n.z,2.6);
 col=col*dif+spec+fres*pal(.95)*.55;
 col*=.8+.2*n.z;
 float a=smoothstep(1.,.985,r);
 gl_FragColor=vec4(col*a+gc*g*(1.-a),a+g*(1.-a));
}`;
if (gl) {
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  try {
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    GLP = { u: (n) => gl.getUniformLocation(pr, n) };
    ["R", "t", "amp", "M", "c0", "c1", "c2", "c3", "c4"].forEach((n) => (GLP[n] = GLP.u(n)));
  } catch (e) {
    GLP = null;
  }
}
if (!GLP) {
  const c2 = document.createElement("canvas");
  c2.width = c2.height = 150;
  mood.replaceWith(c2);
  c2.id = "mood";
  disc.classList.add("flat");
  moodx = c2.getContext("2d");
}
const roM = new ResizeObserver(() => {
  if (GLP && disc.clientWidth) {
    const d = Math.min(devicePixelRatio || 1, 2);
    mood.width = Math.round(disc.clientWidth * d);
    mood.height = Math.round(disc.clientHeight * d);
  }
});
roM.observe(disc);
/* rotation matrix (view -> sphere) as 9 numbers, row-major */
let Mr = [1, 0, 0, 0, 1, 0, 0, 0, 1],
  wx = 0,
  wy = 0.25,
  grabbing = false,
  lp = null,
  lpt = 0;
function rotM(ax, ay, az, ang) {
  const c = Math.cos(ang),
    s = Math.sin(ang),
    t1 = 1 - c;
  return [
    t1 * ax * ax + c,
    t1 * ax * ay - s * az,
    t1 * ax * az + s * ay,
    t1 * ax * ay + s * az,
    t1 * ay * ay + c,
    t1 * ay * az - s * ax,
    t1 * ax * az - s * ay,
    t1 * ay * az + s * ax,
    t1 * az * az + c,
  ];
}
const mul = (A2, B2) => {
  const o = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++)
      o.push(A2[r * 3] * B2[c] + A2[r * 3 + 1] * B2[3 + c] + A2[r * 3 + 2] * B2[6 + c]);
  return o;
};
function turn(rx, ry) {
  const len = Math.hypot(rx, ry);
  if (len < 1e-6) return;
  Mr = mul(Mr, rotM(rx / len, ry / len, 0, -len));
  const a = [Mr[0], Mr[3], Mr[6]],
    nA = Math.hypot(...a);
  a.forEach((v, i) => (a[i] = v / nA));
  let b = [Mr[1], Mr[4], Mr[7]];
  const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  b = b.map((v, i) => v - d * a[i]);
  const nB = Math.hypot(...b);
  b = b.map((v) => v / nB);
  const c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  Mr = [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]];
}
disc.addEventListener("pointerdown", (e) => {
  grabbing = true;
  disc.setPointerCapture(e.pointerId);
  disc.classList.add("grab");
  lp = [e.clientX, e.clientY];
  lpt = performance.now();
  wx = wy = 0;
});
disc.addEventListener("pointermove", (e) => {
  if (!grabbing) return;
  const now = performance.now(),
    k = 2.6 / disc.clientWidth,
    dx = (e.clientX - lp[0]) * k,
    dy = (e.clientY - lp[1]) * k,
    dt = Math.max(0.008, (now - lpt) / 1000);
  turn(dy, dx);
  wx = wx * 0.5 + (dy / dt) * 0.5;
  wy = wy * 0.5 + (dx / dt) * 0.5;
  lp = [e.clientX, e.clientY];
  lpt = now;
});
const endGrab = () => {
  if (!grabbing) return;
  grabbing = false;
  disc.classList.remove("grab");
  if (performance.now() - lpt > 120) {
    wx *= 0.15;
    wy *= 0.15;
  }
};
disc.addEventListener("pointerup", endGrab);
disc.addEventListener("pointercancel", endGrab);
disc.addEventListener("keydown", (e) => {
  const m = { ArrowRight: [0, 2.5], ArrowLeft: [0, -2.5], ArrowUp: [-2.5, 0], ArrowDown: [2.5, 0] }[e.key];
  if (m) {
    e.preventDefault();
    wx += m[0];
    wy += m[1];
  }
});
function renderBall(P, amp) {
  if (!GLP) {
    waves(moodx, 150, wt, P, amp);
    return;
  }
  gl.viewport(0, 0, mood.width, mood.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.uniform2f(GLP.R, mood.width, mood.height);
  gl.uniform1f(GLP.t, wt);
  gl.uniform1f(GLP.amp, amp);
  gl.uniformMatrix3fv(
    GLP.M,
    false,
    new Float32Array([Mr[0], Mr[3], Mr[6], Mr[1], Mr[4], Mr[7], Mr[2], Mr[5], Mr[8]]),
  );
  ["c0", "c1", "c2", "c3", "c4"].forEach((n, i) => gl.uniform3f(GLP[n], P[i][0], P[i][1], P[i][2]));
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function updateMood(dt) {
  const target = moodTarget();
  if (target !== moodKey) {
    moodKey = target;
  }
  const k = 1 - Math.exp(-dt * 0.9),
    tp = MR[moodKey];
  moodP.forEach((c, i) => {
    for (let j = 0; j < 3; j++) c[j] += (tp[i][j] - c[j]) * k;
  });
  userFlash *= Math.exp(-dt * 1.5);
  const P =
    userFlash > 0.01
      ? moodP.map((c, i) =>
          i === 2 || i === 3 ? c.map((v, j) => v + (PR.u[1][j] - v) * userFlash * 0.7) : c,
        )
      : moodP;
  const E = (V.r + V.b + V.m) / 3,
    idle = (0.18 + E * 0.35) * (playing ? 1 : 0.6);
  if (!grabbing) {
    turn(wx * dt, wy * dt);
    const f = Math.exp(-dt * 1.1);
    wx *= f;
    wy = idle + (wy - idle) * f;
  }
  wx = clamp(wx, -20, 20);
  wy = clamp(wy, -20, 20);
  wt +=
    dt * (0.5 + E * 1.3) * (bpm / 92) * (playing ? 1 : 0.35) + dt * Math.min(3, Math.hypot(wx, wy) * 0.15);
  const amp = 0.6 + V.m * 0.8 + thump * 0.5;
  renderBall(P, amp);
  put("mw", moodKey);
  put("hexv", toHex(P[2]) + " · " + toHex(P[3]));
  return { P, amp };
}
/* ---------- video of the colour ---------- */
const rcv = document.createElement("canvas");
rcv.width = rcv.height = 1080;
const rx = rcv.getContext("2d");
const scv = document.createElement("canvas");
scv.width = scv.height = 160;
const sx = scv.getContext("2d");
const pc = document.createElement("canvas");
pc.width = pc.height = 4;
{
  const p = pc.getContext("2d");
  p.fillStyle = "rgba(5,6,8,.85)";
  p.beginPath();
  p.arc(2, 2, 0.95, 0, TAU);
  p.fill();
}
const dotPat = rx.createPattern(pc, "repeat");
const MT = [
  "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
  "video/mp4",
  "video/webm;codecs=vp9,opus",
  "video/webm;codecs=vp8,opus",
  "video/webm",
].find((m) => window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m));
let rec = null,
  recT0 = 0,
  recBlob = null,
  recUrl = null,
  downloads = null;
(async () => {
  try {
    if (window.claude && window.claude.use) downloads = await window.claude.use("downloads");
  } catch (e) {}
})();
function drawRec(M) {
  const c = rx,
    S = 1080,
    tot = TOTAL * sd();
  c.fillStyle = BG;
  c.fillRect(0, 0, S, S);
  const g = c.createRadialGradient(540, 500, 300, 540, 500, 560);
  g.addColorStop(0, rgba(M.P[2], 0.35));
  g.addColorStop(1, rgba(M.P[2], 0));
  c.fillStyle = g;
  c.fillRect(0, 0, S, S);
  if (GLP) {
    c.drawImage(mood, 110, 70, 860, 860);
    c.save();
    c.beginPath();
    c.arc(540, 500, 398, 0, TAU);
    c.clip();
    c.globalAlpha = 0.5;
    c.fillStyle = dotPat;
    c.fillRect(140, 100, 800, 800);
    c.globalAlpha = 1;
    c.restore();
  } else {
    waves(sx, 160, wt, M.P, M.amp);
    c.save();
    c.beginPath();
    c.arc(540, 500, 360, 0, TAU);
    c.clip();
    c.filter = "blur(20px)";
    c.drawImage(scv, 90, 50, 900, 900);
    c.filter = "none";
    c.globalAlpha = 0.6;
    c.fillStyle = dotPat;
    c.fillRect(160, 120, 760, 760);
    c.globalAlpha = 1;
    c.restore();
  }
  c.fillStyle = "#fff";
  c.font = `700 30px ${FF}`;
  c.textAlign = "left";
  c.fillText("FLOWERSynth", 64, 84);
  c.textAlign = "right";
  c.fillStyle = "rgba(255,255,255,.6)";
  c.fillText(`${fmt(curX * tot)} / ${fmt(tot)}`, S - 64, 84);
  c.textAlign = "center";
  c.font = `700 22px ${FF}`;
  c.fillText("ЦВЕТ ТВОЕЙ МУЗЫКИ", 540, 926);
  c.fillStyle = "#fff";
  c.font = `700 64px ${FF}`;
  c.fillText(moodKey, 540, 994);
  c.fillStyle = "rgba(255,255,255,.6)";
  c.font = `700 22px ${FF}`;
  c.fillText(`${toHex(M.P[2])} · ${sec.name.toLowerCase()}`, 540, 1036);
  c.fillStyle = "rgba(255,255,255,.15)";
  c.fillRect(64, 1056, S - 128, 3);
  c.fillStyle = "#fff";
  c.fillRect(64, 1056, (S - 128) * curX, 3);
  c.textAlign = "left";
}
const rs = (t) => {
  $("rs").textContent = t;
};
async function startRec() {
  if (!MT || !rcv.captureStream) {
    rs("В этом браузере запись видео не поддерживается — попробуй Chrome.");
    return;
  }
  if (!A) initAudio();
  await A.ctx.resume();
  if (playing) stop();
  seek(0);
  notes = [];
  const st = rcv.captureStream(30);
  A.recDest.stream.getAudioTracks().forEach((t) => st.addTrack(t));
  const chunks = [];
  rec = new MediaRecorder(st, { mimeType: MT, videoBitsPerSecond: 6e6, audioBitsPerSecond: 192e3 });
  rec.ondataavailable = (e) => {
    if (e.data && e.data.size) chunks.push(e.data);
  };
  rec.onstop = () => {
    recBlob = new Blob(chunks, { type: MT.split(";")[0] });
    if (recUrl) URL.revokeObjectURL(recUrl);
    recUrl = URL.createObjectURL(recBlob);
    const pv = $("pv");
    pv.src = recUrl;
    pv.hidden = false;
    $("dlb").hidden = false;
    rs(`Готово: ${(recBlob.size / 1048576).toFixed(1)} МБ. Можно посмотреть и скачать.`);
  };
  recT0 = performance.now();
  rec.start(1000);
  start();
  $("recb").textContent = "■ Остановить запись";
  $("recb").classList.add("red");
  $("dlb").hidden = true;
  $("pv").hidden = true;
  rs("Идёт запись… играй поверх, если хочешь.");
}
function stopRec(endStop) {
  if (!rec) return;
  const r = rec;
  rec = null;
  r.stop();
  $("recb").textContent = "● Записать снова";
  $("recb").classList.remove("red");
  if (endStop) stop();
}
$("recb").onclick = () => (rec ? stopRec(true) : startRec());
$("dlb").onclick = async () => {
  if (!recBlob) return;
  const ext = MT.includes("mp4") ? "mp4" : "webm",
    name = `flowersynth-cvet-muzyki.${ext}`;
  /* на GitHub Pages и в обычном браузере — простая загрузка; внутри claude.ai — через возможность downloads */
  if (!downloads) {
    const a = document.createElement("a");
    a.href = recUrl;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    rs("Видео сохранено.");
    return;
  }
  try {
    await downloads.save({ filename: name, data: recBlob });
    rs("Видео сохранено.");
  } catch (e) {
    const c = e && e.code;
    rs(
      c === "declined"
        ? "Скачивание отменено."
        : c === "rate_limited"
          ? "Подожди пару секунд и нажми ещё раз."
          : c === "host_unavailable"
            ? "Здесь сохранить нельзя — открой страницу в браузере или на компьютере."
            : "Не получилось сохранить: " + ((e && e.message) || c || "ошибка"),
    );
  }
};
