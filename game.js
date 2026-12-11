// Handling settings. Distances are in world pixels, times in seconds.
const HANDLING = {
  topSpeed: 480,
  acceleration: 228,
  braking: 420,
  coast: 95,
  grip: 7, // Higher values align movement with steering faster
  driftGrip: 3.2,
  steering: 0.62, // Maximum steering angle relative to the road
  driftAngle: 0.98,
  assist: 0.84, // Fraction of road curvature automatically followed
  wallBounce: 0.45,
};

const $ = (id) => document.getElementById(id);
const canvas = $("scene"),
  ctx = canvas.getContext("2d");
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const format = (seconds) => {
  const t = Math.round(seconds * 100) / 100;
  return Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0");
};
let width, height, dpr;
function resize() {
  width = innerWidth;
  height = innerHeight;
  dpr = Math.min(devicePixelRatio, 2);
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (state === "menu") skyline(ctx, width, height);
}

// Closed Catmull-Rom spline sampled into an arc length lookup table.
const bends = [
  [530, 2250],
  [1590, 2250],
  [2450, 2250],
  [2820, 2110],
  [2970, 1750],
  [2890, 1470],
  [2580, 1320],
  [2380, 1120],
  [2510, 870],
  [2850, 620],
  [2750, 320],
  [2300, 260],
  [1820, 410],
  [1630, 780],
  [1370, 940],
  [1140, 730],
  [930, 350],
  [490, 310],
  [260, 610],
  [390, 980],
  [890, 1370],
  [940, 1630],
  [550, 1740],
  [270, 1920],
];
const road = [],
  halfWidth = 134;
let lengthOfLap = 0;
for (let i = 0; i < bends.length; i++) {
  const point = (n) => bends[(i + n + bends.length) % bends.length];
  for (let j = 0; j < 90; j++) {
    const t = j / 90;
    const axis = (k) => {
      const [a, b, c, d] = [-1, 0, 1, 2].map((n) => point(n)[k]);
      return (
        b +
        0.5 *
          t *
          (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
      );
    };
    const x = axis(0),
      y = axis(1),
      last = road.at(-1);
    if (last) lengthOfLap += Math.hypot(x - last.x, y - last.y);
    road.push({ x, y, s: lengthOfLap });
  }
}
lengthOfLap += Math.hypot(road[0].x - road.at(-1).x, road[0].y - road.at(-1).y);
road.push({ ...road[0], s: lengthOfLap });
const startLine = 580;
function at(distance, lane = 0) {
  const s =
    (((distance + startLine) % lengthOfLap) + lengthOfLap) % lengthOfLap;
  let lo = 0,
    hi = road.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (road[mid].s > s) hi = mid;
    else lo = mid;
  }
  const a = road[lo],
    b = road[hi],
    t = (s - a.s) / (b.s - a.s);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  return {
    x: a.x + (b.x - a.x) * t - lane * Math.sin(angle),
    y: a.y + (b.y - a.y) * t + lane * Math.cos(angle),
    angle,
  };
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const path = new Path2D();
road.forEach((p) => path.lineTo(p.x, p.y));
path.closePath();

function buildCity() {
  const map = document.createElement("canvas");
  map.width = 3300;
  map.height = 2600;
  const c = map.getContext("2d"),
    rand = randomSource(83);
  c.fillStyle = "#100c29";
  c.fillRect(0, 0, map.width, map.height);
  const pink = "#ff2081",
    blue = "#23eeff";
  for (let x = 0; x < 3300; x += 164) {
    for (let y = 0; y < 2600; y += 150) {
      const neon = rand() < 0.5 ? pink : blue;
      c.fillStyle = "#292050";
      c.fillRect(x, y, 140, 130);
      for (let i = 0; i < 14; i++) {
        c.fillStyle = rand() < 0.7 ? "#7254d7" : neon;
        c.fillRect(x + i * 10, y + 122, 6, 6);
      }
      c.fillStyle = "#171434";
      c.fillRect(x + 4, y - 15, 132, 132);
      c.fillStyle = "#30275a";
      for (let j = 0; j < 3; j++)
        c.fillRect(x + 16 + rand() * 74, y + rand() * 72, 30, 30);
      c.fillStyle = neon;
      c.fillRect(x + 6, y - 12, 80, 3);
    }
  }
  const tile = document.createElement("canvas");
  tile.width = 656;
  tile.height = 600;
  tile.getContext("2d").drawImage(map, 0, 0);
  skylinePattern = ctx.createPattern(tile, "repeat");
  c.lineJoin = "round";
  function stroke(color, size, glow = 0, dash = []) {
    c.setLineDash(dash);
    c.strokeStyle = c.shadowColor = color;
    c.lineWidth = size;
    c.shadowBlur = glow;
    c.stroke(path);
    c.shadowBlur = 0;
  }
  stroke("#090b22", 340);
  stroke("#57258c", 312);
  stroke(pink, 286, 20);
  stroke("#ffb6fd", 274);
  stroke("#24203d", 268);
  stroke("#353052", 250);
  stroke("#25233b", 238);
  stroke("#55506a", 224);
  stroke("#222139", 221);
  stroke("#9291ac88", 3, 0, [32, 38]);
  c.setLineDash([]);
  for (let i = 0; i < 100000; i++) {
    c.fillStyle = rand() < 0.5 ? "#ffffff0d" : "#06041942";
    c.fillRect(rand() * 3300, rand() * 2600, 2, 2);
  }
  for (const side of [-1, 1]) {
    for (let s = 0; s < lengthOfLap; s += 48) {
      const p = at(s, side * 129);
      c.save();
      c.translate(p.x, p.y);
      c.rotate(p.angle);
      const turn = wrap(at(s + 100).angle - p.angle);
      c.fillStyle = Math.abs(turn) > 0.23 && turn * side < 0 ? "#fff" : blue;
      c.shadowColor = blue;
      c.shadowBlur = 10;
      c.fillRect(-18, -5, 36, 10);
      c.restore();
    }
  }
  for (let s = 350; s < lengthOfLap; s += 470) {
    const p = at(s);
    c.save();
    c.translate(p.x, p.y);
    c.rotate(p.angle);
    c.strokeStyle = "#60fbff70";
    c.lineWidth = 5;
    for (const lane of [-60, 60]) {
      c.beginPath();
      c.moveTo(-10, lane - 17);
      c.lineTo(3, lane);
      c.lineTo(-10, lane + 17);
      c.stroke();
    }
    c.restore();
  }
  const p = at(0);
  c.translate(p.x, p.y);
  c.rotate(p.angle);
  for (let j = 0; j < 16; j++)
    for (let k = 0; k < 3; k++) {
      c.fillStyle = (j + k) % 2 ? "#f6f7ff" : "#100d27";
      c.fillRect(k * 15, -120 + j * 15, 15, 15);
    }
  return map;
}

let skylinePattern,
  city,
  state = "menu",
  player,
  rivals,
  elapsed,
  lapStart,
  countdown,
  camera,
  place;
let best = Infinity,
  marks = [],
  sparks = [],
  laps = [],
  flash = 0;
try {
  best = Number(localStorage.getItem("neonApexBest")) || Infinity;
} catch {}
function showMenu() {
  state = "menu";
  $("panel").close();
  $("hud").hidden = $("pause").hidden = true;
  $("menu").hidden = false;
  $("record").textContent = isFinite(best) ? format(best) : "--:--.--";
  resize();
}
function race() {
  city ??= buildCity();
  audioOn();
  clearInputs();
  player = { s: -99, lane: 0, speed: 0, heading: 0, slip: 0, color: "#ff167a" };
  rivals = [
    { s: -26, lane: -67, pace: 484, color: "#00ebff" },
    { s: -26, lane: 67, pace: 436, color: "#ffb429" },
  ];
  camera = at(0).angle;
  elapsed = lapStart = flash = 0;
  marks = [];
  sparks = [];
  laps = [];
  place = 3;
  countdown = 3;
  state = "countdown";
  $("menu").hidden = true;
  $("hud").hidden = $("pause").hidden = false;
  $("panel").close();
  beep(430);
}
function finish() {
  state = "finished";
  $("heading").textContent = ["Victory!", "2nd place", "3rd place"][place - 1];
  $("results").innerHTML =
    "Race time " +
    format(elapsed) +
    "<br>" +
    laps
      .map(
        (v, i) =>
          "Lap " + (i + 1) + " &nbsp; " + format(v) + (v === best ? " ★" : ""),
      )
      .join("<br>") +
    "<br>Best lap " +
    format(best);
  $("resume").hidden = true;
  $("retry").textContent = "Race again";
  $("panel").showModal();
  $("retry").focus();
  [523, 659, 784, 1046].forEach((n, i) => setTimeout(() => beep(n), i * 115));
}
let previous;
function pause() {
  if (!["countdown", "racing"].includes(state)) return;
  previous = state;
  state = "paused";
  clearInputs();
  $("heading").textContent = "Paused";
  $("results").textContent = "";
  $("resume").hidden = false;
  $("retry").textContent = "Restart";
  $("panel").showModal();
}
function resume() {
  state = previous;
  $("panel").close();
}

const keys = new Set(),
  pointers = new Map();
const bindings = {
  ArrowUp: "Up",
  KeyW: "Up",
  ArrowDown: "Down",
  KeyS: "Down",
  ArrowLeft: "Left",
  KeyA: "Left",
  ArrowRight: "Right",
  KeyD: "Right",
  Space: "Space",
};
function clearInputs() {
  keys.clear();
  pointers.clear();
  document
    .querySelectorAll(".pressed")
    .forEach((el) => el.classList.remove("pressed"));
}
function held(key) {
  return keys.has(key) || [...pointers.values()].includes(key);
}
onkeydown = (e) => {
  if (e.code === "Escape") {
    e.preventDefault();
    if (state === "paused") resume();
    else pause();
  }
  if (
    e.code === "Enter" &&
    !e.repeat &&
    (state === "menu" || state === "finished")
  ) {
    e.preventDefault();
    race();
  }
  if (bindings[e.code] && ["countdown", "racing"].includes(state)) {
    e.preventDefault();
    keys.add(bindings[e.code]);
  }
};
onkeyup = (e) => keys.delete(bindings[e.code]);
onblur = pause;
onresize = resize;
for (const el of document.querySelectorAll("[data-key]")) {
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, el.dataset.key);
    el.classList.add("pressed");
  };
  el.onlostpointercapture =
    el.onpointercancel =
    el.onpointerup =
      (e) => {
        pointers.delete(e.pointerId);
        if (!held(el.dataset.key)) el.classList.remove("pressed");
      };
}
$("start").onclick = $("retry").onclick = race;
$("pause").onclick = pause;
$("home").onclick = showMenu;
$("resume").onclick = resume;
$("panel").oncancel = (e) => e.preventDefault();

let audio,
  engine,
  volume,
  muted = false;
function audioOn() {
  if (!window.AudioContext || muted) return;
  audio ??= new AudioContext();
  audio.resume();
  if (engine) return;
  engine = audio.createOscillator();
  engine.type = "triangle";
  volume = audio.createGain();
  volume.gain.value = 0;
  engine.connect(volume).connect(audio.destination);
  engine.start();
}
function beep(hz) {
  if (!audio || muted) return;
  const o = audio.createOscillator(),
    gain = audio.createGain();
  o.frequency.value = hz;
  gain.gain.value = 0.1;
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.28);
  o.connect(gain).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.3);
}
$("sound").onclick = () => {
  muted = !muted;
  $("sound").setAttribute("aria-pressed", String(muted));
  $("waves").setAttribute(
    "d",
    muted ? "M16 9L22 15M22 9L16 15" : "M15 8Q19 12 15 16M18 5Q25 12 18 19",
  );
  if (!muted) {
    audioOn();
    beep(680);
  }
};
