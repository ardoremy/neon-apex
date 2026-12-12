// GitHub Pages runs browser-hosted lobbies. Render runs a dedicated server.
const directMode =
  location.hostname.endsWith(".github.io") ||
  location.search.includes("direct=1");
let socket,
  online = false,
  code,
  selected = "#ff167a",
  snapshot;
let sent = -1,
  lastSend = 0,
  received = 0;
const dialog = $("friends");
const info = (message) => ($("info").textContent = message);
function inputs() {
  return ["Up", "Down", "Left", "Right", "Space"].reduce(
    (v, k, i) => v | (Number(held(k)) << i),
    0,
  );
}
function syncInput() {
  const value = inputs();
  if (sent !== value || performance.now() - lastSend > 250) {
    socket.emit("keys", value);
    sent = value;
    lastSend = performance.now();
  }
}
for (const [i, name] of [
  "Pink",
  "Cyan",
  "Gold",
  "Lime",
  "Lilac",
  "White",
].entries()) {
  const color = [
    "#ff167a",
    "#00ebff",
    "#ffb429",
    "#bfff32",
    "#ac83ff",
    "#ffffff",
  ][i];
  const b = document.createElement("button");
  b.style.background = color;
  b.setAttribute("aria-label", name);
  b.setAttribute("aria-pressed", String(i === 0));
  b.onclick = () => {
    $("colors")
      .querySelector("[aria-pressed=true]")
      .setAttribute("aria-pressed", "false");
    b.setAttribute("aria-pressed", "true");
    selected = color;
  };
  $("colors").append(b);
}
function setup(message = "") {
  online = false;
  const old = socket;
  socket = null;
  old?.disconnect();
  $("exitRace").hidden = true;
  code = null;
  showMenu();
  $("setup").hidden = false;
  $("lobby").hidden = true;
  $("friends").querySelector(".track").textContent = "Sunset Circuit";
  $("roomTitle").textContent = "Multiplayer";
  $("leave").textContent = "Back";
  info(message || "2–6 drivers. Share your code only with friends.");
  if (!dialog.open) dialog.showModal();
}
function leave() {
  setup();
  dialog.close();
  history.replaceState(null, "", location.pathname);
}
$("multi").hidden = location.protocol === "file:";
$("multi").onclick = () => setup();
$("leave").onclick = leave;
dialog.oncancel = (e) => {
  e.preventDefault();
  leave();
};
$("exitRace").onclick = leave;
$("ready").onclick = () => {
  audioOn();
  city ??= buildCity();
  socket.emit("ready");
};
$("copy").onclick = async () => {
  const url =
    location.origin +
    location.pathname +
    "?room=" +
    code +
    (directMode && !location.hostname.endsWith(".github.io")
      ? "&direct=1"
      : "");
  try {
    await navigator.clipboard.writeText(url);
    info("Invite link copied!");
  } catch {
    info("Share code " + code);
  }
};
function enter(create) {
  if (socket) return;
  audioOn();
  const invite = $("code").value.trim().toUpperCase();
  if (!create && !/^[A-Z2-9]{6}$/.test(invite))
    return info("Enter a six-character room code.");
  info(
    directMode
      ? "Connecting to lobby…"
      : "Connecting… The first race may take a minute to load.",
  );
  const connection = (socket = directMode
    ? directRoom(create, invite)
    : io(location.origin, {
        transports: ["websocket"],
        reconnection: false,
        timeout: 85000,
      }));
  connection.on("connect", () =>
    connection.emit("enter", {
      create,
      code: invite,
      name: $("nickname").value,
      color: selected,
    }),
  );
  const error = (message) => {
    if (socket === connection) setup(message);
  };
  connection.on("connect_error", () =>
    error("Server unavailable. Please try again."),
  );
  connection.on("disconnect", () =>
    error(
      directMode
        ? "Connection lost or host left the lobby."
        : "Connection lost. Rejoin using your room code.",
    ),
  );
  connection.on("notice", error);
  connection.on("lobby", showLobby);
  connection.on("grid", (data) => {
    dialog.close();
    online = true;
    race();
    $("pause").hidden = true;
    $("exitRace").hidden = false;
    sent = -1;
    const self = data.players.find((p) => p.id === socket.id);
    player = { ...self.car };
    rivals = data.players
      .filter((p) => p !== self)
      .map((p) => ({ ...p.car, id: p.id }));
    receive(data);
    syncInput();
  });
  connection.on("depart", (id) => {
    rivals = rivals.filter((p) => p.id !== id);
  });
  connection.on("frame", receive);
}
$("create").onclick = () => enter(true);
$("joinForm").onsubmit = (e) => {
  e.preventDefault();
  enter(false);
};
function showLobby(room) {
  const ended = online;
  online = false;
  showMenu();
  $("exitRace").hidden = true;
  $("setup").hidden = true;
  $("lobby").hidden = false;
  if (!dialog.open) dialog.showModal();
  code = room.code;
  $("roomTitle").textContent = code;
  $("leave").textContent = "Leave room";
  $("roster").replaceChildren();
  $("countReady").textContent =
    room.players.length +
    " / 6 drivers   •   " +
    room.players.filter((p) => p.ready).length +
    " ready";
  $("hostHint").textContent = directMode
    ? socket.host
      ? "You’re hosting. Keep this tab open."
      : "The lobby closes if the host leaves."
    : "";
  const done = room.players.some((p) => p.result);
  $("friends").querySelector(".track").textContent = done
    ? "Race results"
    : "Private lobby";
  for (const [i, p] of room.players.entries()) {
    const row = document.createElement("div"),
      label = document.createElement("strong");
    const me = p.id === socket.id;
    row.style.borderColor = p.color;
    row.textContent =
      (done ? i + 1 + ". " : "") + p.name + (me ? " (you)" : "");
    label.textContent = p.ready
      ? "Ready"
      : typeof p.result === "number"
        ? format(p.result)
        : p.result || "…";
    row.append(label);
    $("roster").append(row);
    if (me)
      $("ready").textContent = p.ready
        ? "Cancel ready"
        : done
          ? "Rematch"
          : "Ready";
  }
  if (ended) beep(900);
  info(
    room.players.length === 1
      ? "Invite a friend to race."
      : "Race starts when everyone is ready.",
  );
}
function receive(data) {
  if (!online) return;
  snapshot = data;
  received = performance.now();
  const self = data.players.find((p) => p.id === socket.id);
  if (data.time < 0) countdown = Math.min(countdown, -data.time);
  else {
    if (state === "countdown") {
      state = "racing";
      countdown = 0;
      beep(900);
    }
    elapsed = data.time;
  }
  place =
    1 +
    data.players.filter(
      (p) =>
        p !== self &&
        (p.result
          ? !self.result || p.result < self.result
          : !self.result && p.car.s > self.car.s),
    ).length;
  if (self.laps.length > laps.length) {
    laps = self.laps;
    beep(760);
    best = Math.min(...laps, best);
    try {
      localStorage.setItem("neonApexBest", best);
    } catch {}
  }
  if (self.result) {
    state = "waiting";
    elapsed = self.result;
    player = { ...self.car, speed: 0 };
  }
}
// Predict our car between updates, correcting small errors gradually.
// Smooth remote positions separately to hide network jitter.
function adjustOnline(dt) {
  const age = Math.min(0.12, (performance.now() - received) / 1000);
  for (const p of snapshot.players) {
    const local = p.id === socket.id;
    const car = local ? player : rivals.find((r) => r.id === p.id);
    if (!car) continue;
    const target = p.car;
    const weight = 1 - Math.exp(-dt * (local ? 9 : 22));
    const ahead = p.result ? 0 : age * target.speed * Math.cos(target.heading);
    car.s += (target.s + ahead - car.s) * weight;
    car.lane += (target.lane - car.lane) * weight;
    car.speed += (target.speed - car.speed) * weight;
    for (const k of ["heading", "direction", "yaw"]) {
      if (target[k] != null)
        car[k] =
          (car[k] ?? target[k]) +
          wrap(target[k] - (car[k] ?? target[k])) * weight;
    }
  }
}
const invitation = new URLSearchParams(location.search).get("room");
if (invitation && !$("multi").hidden) {
  $("code").value = invitation.slice(0, 6);
  setup("Choose a nickname and press Join.");
}

window.addEventListener("pagehide", () => {
  if (socket) leave();
});
