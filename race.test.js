const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { io: client } = require("socket.io-client");
const { server, io, rooms, update } = require("./server");
const { move, at, wrap, lengthOfLap } = require("./physics");

test("holding gas does not turn the car", () => {
  const car = { s: -99, lane: 0, speed: 0 };
  const start = at(car.s).angle;
  for (let i = 0; i < 120 * 90; i++) move(car, 1, 1 / 120);
  assert.ok(Math.abs(car.yaw - start) < 1e-6);
  assert.ok(car.s < lengthOfLap / 3);
});
test(
  "six racers share a grid, finish three laps and can rematch",
  { timeout: 15000 },
  async (t) => {
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const clients = [];
    t.after(() => {
      clients.forEach((c) => c.close());
      io.close();
    });
    let code;
    for (let i = 0; i < 7; i++) {
      const c = client("http://127.0.0.1:" + server.address().port, {
        transports: ["websocket"],
      });
      clients.push(c);
      c.emit("enter", { create: i === 0, code, name: "Racer" });
      if (i === 6) {
        assert.match((await once(c, "notice"))[0], /full/);
        break;
      }
      const [data] = await once(c, "lobby");
      code = data.code;
      assert.equal(data.players.length, i + 1);
    }
    const room = rooms.get(code);
    const grid = once(clients[0], "grid");
    clients.slice(0, 6).forEach((c) => c.emit("ready"));
    await grid;
    assert.equal(new Set(room.players.map((p) => p.color)).size, 6);
    const end = once(clients[0], "lobby");
    // Drive the test cars with explicit steering while advancing the server clock.
    for (let step = 1; step < 2500 && room.running; step++) {
      for (const p of room.players) {
        const c = p.car;
        const turn = wrap(at(c.s + 120).angle - (c.yaw || 0) - c.lane * 0.006);
        p.buttons = 1 | (turn > 0.06 ? 8 : turn < -0.06 ? 4 : 0);
        p.updated = performance.now();
      }
      room.start = performance.now() - step * 50;
      update();
    }
    assert.equal(room.running, false);
    for (const p of room.players) {
      assert.equal(p.laps.length, 3);
      assert.ok(p.result > 60 && p.result < 100);
    }
    await end;
    const rematch = once(clients[1], "grid");
    clients.slice(0, 6).forEach((c) => c.emit("ready"));
    await rematch;
    assert.ok(room.players.every((p) => !p.laps.length && !p.result));
  },
);
