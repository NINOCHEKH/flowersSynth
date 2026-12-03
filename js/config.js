/* Настройки: аккорды, лад, части композиции, палитры голосов. */
const $ = (id) => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const BARS = 40,
  TOTAL = BARS * 16,
  BG = "#050608",
  TAU = Math.PI * 2;
const CH = {
  Dm7: { b: 38, n: [62, 65, 69, 72] },
  Bbmaj7: { b: 34, n: [58, 62, 65, 69] },
  F: { b: 41, n: [60, 65, 69, 72] },
  C: { b: 36, n: [60, 64, 67, 72] },
  Gm7: { b: 43, n: [62, 65, 67, 70] },
  Asus: { b: 45, n: [57, 62, 64, 69] },
  A: { b: 45, n: [57, 61, 64, 69] },
};
const SCL = [];
for (let o = 0; o < 4; o++)
  for (const iv of [0, 2, 3, 5, 7, 8, 10]) {
    const n = 50 + 12 * o + iv;
    if (n >= 57 && n <= 93) SCL.push(n);
  }
const SC = SCL.filter((n) => n >= 62 && n <= 79);
const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const SEC = [
  { id: "intro", name: "Начало", a: 0, b: 6, ch: ["Dm7", "Bbmaj7"], hold: 2, bass: [0], lead: 4 },
  {
    id: "theme",
    name: "Тема",
    a: 6,
    b: 14,
    ch: ["Dm7", "Bbmaj7", "F", "C"],
    hold: 2,
    bass: [0, 6, 10],
    lead: 2,
  },
  {
    id: "bridge",
    name: "Бридж",
    a: 14,
    b: 18,
    ch: ["Gm7", "Asus", "Gm7", "A"],
    hold: 1,
    bass: [0, 8],
    lead: 2,
  },
  {
    id: "climax",
    name: "Кульминация",
    a: 18,
    b: 30,
    ch: ["Bbmaj7", "C", "Dm7", "F"],
    hold: 1,
    bass: [0, 3, 6, 8, 11, 14],
    lead: 1,
  },
  { id: "bridge2", name: "Бридж II", a: 30, b: 34, ch: ["Gm7", "A"], hold: 2, bass: [0, 8], lead: 2 },
  { id: "outro", name: "Финал", a: 34, b: 40, ch: ["Bbmaj7", "Dm7"], hold: 3, bass: [0], lead: 4 },
];
const PAL = {
  r: ["#ffb057", "#ff3d2e", "#7a2bd6"],
  g: ["#f6e36a", "#ff7a2e", "#2fd47a"],
  b: ["#c9ecff", "#3f8cff", "#2a1d8f"],
  m: ["#efe0ff", "#6a5cff", "#c04bff"],
  u: ["#ffe0ef", "#ff5aa8", "#ff9a3d"],
};
const PR = {};
for (const k in PAL) PR[k] = PAL[k].map(hx);
const CHN = [
  { id: "r", tab: "R", name: "Бас", col: "#ff5a3c" },
  { id: "g", tab: "G", name: "Пад", col: "#7be36a" },
  { id: "b", tab: "B", name: "Мелодия", col: "#4f8dff" },
  { id: "m", tab: "RGB", name: "Ритм", col: "#a77bff" },
];
const LINE = { r: "#ff5a3c", g: "#7be36a", b: "#4f8dff", m: "#a77bff", u: "#ff5aa8" };
const ROWS = [
  ["r", "Бас"],
  ["g", "Пад"],
  ["b", "Мелодия"],
  ["m", "Ритм"],
  ["u", "Ты"],
];
