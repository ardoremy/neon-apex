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
  "rooms.js",
  "direct.js",
  "peerjs.min.js",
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
const { roomCode, createRaceService } = require("./rooms");
const { rooms, update } = createRaceService(
  io,
  () => roomCode(randomInt),
  move,
  lengthOfLap,
);
if (require.main === module) {
  setInterval(update, 50);
  server.listen(process.env.PORT || 3000, "0.0.0.0");
}
module.exports = { server, io, rooms, update };
