const http = require("node:http");
const { readFile } = require("node:fs/promises");
const { randomInt } = require("node:crypto");
const { Server } = require("socket.io");
const { move, lengthOfLap } = require("./physics");
const files = new Set([
  "index.html",
  "comet.svg",
  "style.css",
  "physics.js",
  "sky.js",
  "socket-client.js",
  "online.js",
  "drive.js",
  "game.js",
]);
const server = http.createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  if (path === "/health") return res.end("ok");
  const file = path === "/" ? "index.html" : path.slice(1);
  if (!files.has(file)) return res.writeHead(404).end();
  const types = {
    html: "text/html",
    css: "text/css",
    js: "text/javascript",
    svg: "image/svg+xml",
  };
  try {
    const data = await readFile(__dirname + "/" + file);
    res
      .writeHead(200, {
        "Content-Type": types[file.split(".")[1]] + "; charset=utf-8",
      })
      .end(data);
  } catch {
    res.writeHead(500).end();
  }
});
const io = new Server(server, {
  maxHttpBufferSize: 2048,
  transports: ["websocket"],
});
const rooms = new Map();
const colors = [
  "#ff167a",
  "#00ebff",
  "#ffb429",
  "#bfff32",
  "#ac83ff",
  "#ffffff",
];
function newCode() {
  let code;
  do {
    code = Array.from(
      { length: 6 },
      () => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[randomInt(32)],
    ).join("");
  } while (rooms.has(code));
  return code;
}
function lobby(room) {
  io.to(room.code).emit("lobby", {
    code: room.code,
    players: room.players.map(({ id, name, color, ready, result }) => ({
      id,
      name,
      color,
      ready,
      result,
    })),
  });
}
function launch(room) {
  room.running = true;
  room.start = performance.now() + 3000;
  room.tick = 0;
  room.limit = 240;
  room.players.forEach((p, i) => {
    p.car = {
      s: -50,
      lane: (i - (room.players.length - 1) / 2) * 41,
      speed: 0,
      heading: 0,
      slip: 0,
      color: p.color,
      name: p.name,
    };
    p.buttons = 0;
    p.ready = false;
    p.laps = [];
    p.result = null;
    p.last = 0;
  });
  send(room, "grid");
}
function send(room, event) {
  io.to(room.code).emit(event, {
    time: (performance.now() - room.start) / 1000,
    players: room.players.map(({ id, car, laps, result }) => ({
      id,
      car,
      laps,
      result,
    })),
  });
}
function results(room) {
  room.running = false;
  room.players.sort(
    (a, b) =>
      (a.result || Infinity) - (b.result || Infinity) || b.car.s - a.car.s,
  );
  room.players.forEach((p) => {
    p.result ||= "DNF";
    p.ready = false;
  });
  lobby(room);
}
io.on("connection", (socket) => {
  let room, driver;
  let credit = 100,
    stamp = performance.now();
  socket.use((packet, next) => {
    const now = performance.now();
    credit = Math.min(100, credit + (now - stamp) * 0.06);
    stamp = now;
    if (--credit < 0) socket.disconnect(true);
    else next();
  });
  socket.on("enter", (data) => {
    if (room || !data || typeof data !== "object") return;
    const code =
      data.create === true
        ? newCode()
        : (typeof data.code === "string" ? data.code : "").toUpperCase();
    if (data.create === true && rooms.size < 500)
      rooms.set(code, { code, players: [], running: false });
    const found = rooms.get(code);
    if (!found || found.running || found.players.length >= 6)
      return socket.emit(
        "notice",
        !found
          ? "Room unavailable. Check your code."
          : found.running
            ? "Race already underway."
            : "Room is full.",
      );
    room = found;
    const available = colors.filter(
      (c) => !room.players.some((p) => p.color === c),
    );
    const color = available.includes(data.color) ? data.color : available[0];
    const base =
      (typeof data.name === "string" ? data.name : "")
        .replace(/[^a-zA-Z0-9 _-]/g, "")
        .trim()
        .slice(0, 12) || "Racer";
    let name = base,
      n = 1;
    while (room.players.some((p) => p.name === name)) name = base + " " + ++n;
    driver = { id: socket.id, name, color, ready: false };
    room.players.push(driver);
    socket.join(code);
    lobby(room);
  });
  socket.on("ready", () => {
    if (!room || room.running) return;
    driver.ready = !driver.ready;
    if (room.players.length >= 2 && room.players.every((p) => p.ready))
      launch(room);
    else lobby(room);
  });
  socket.on("keys", (value) => {
    if (room?.running && Number.isInteger(value) && value >= 0 && value <= 31) {
      driver.buttons = value;
      driver.updated = performance.now();
    }
  });
  socket.on("disconnect", () => {
    if (!room) return;
    room.players = room.players.filter((p) => p !== driver);
    if (!room.players.length) rooms.delete(room.code);
    else if (room.running && room.players.length < 2) results(room);
    else if (room.running) io.to(room.code).emit("depart", driver.id);
    else if (!room.running) lobby(room);
  });
});

// Clients supply controls only. Advance every car on the same fixed clock.
const hz = 120;
function update() {
  const now = performance.now();
  for (const room of rooms.values()) {
    if (!room.running) continue;
    const target = Math.floor(((now - room.start) * hz) / 1000);
    while (room.tick < target && room.tick < hz * room.limit) {
      room.tick++;
      for (const p of room.players) {
        if (p.result) continue;
        const before = p.car.s;
        if (move(p.car, now - p.updated < 1000 ? p.buttons : 0, 1 / hz))
          p.car.hit = room.tick;
        const line = (p.laps.length + 1) * lengthOfLap;
        if (p.car.s >= line) {
          const time = (room.tick - (p.car.s - line) / (p.car.s - before)) / hz;
          p.laps.push(time - p.last);
          p.last = time;
          if (p.laps.length === 3) {
            p.result = time;
            room.limit = Math.min(room.limit, Math.ceil(time) + 35);
          }
        }
      }
    }
    send(room, "frame");
    if (room.players.every((p) => p.result) || room.tick >= room.limit * hz)
      results(room);
  }
}
if (require.main === module) {
  setInterval(update, 50);
  server.listen(process.env.PORT || 3000, "0.0.0.0");
}
module.exports = { server, io, rooms, update };
