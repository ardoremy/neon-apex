// The host runs the same room and race simulation as the Render service.
// PeerJS introduces browsers by room code. Driving uses WebRTC data channels.
function directRoom(host, invite) {
  const code = host
    ? roomCode((n) => crypto.getRandomValues(new Uint8Array(1))[0] % n)
    : invite;
  const address = "neon-apex-ardoremy-v1-" + code;
  const peer = new Peer(host ? address : undefined);
  const events = new Map(),
    participants = new Set();
  let closed = false,
    timer,
    link,
    local;
  const timeout = setTimeout(
    () => fail("Couldn’t connect. Check the code or try a different network."),
    20000,
  );
  function notify(event, data) {
    if (closed) return;
    if (event === "lobby") clearTimeout(timeout);
    events.get(event)?.(data);
  }
  function fail(message) {
    notify("notice", message);
  }
  const client = {
    host,
    on(event, fn) {
      events.set(event, fn);
    },
    emit(event, data) {
      if (host) local.receive([event, data]);
      else if (link?.open) link.send([event, data]);
    },
    disconnect() {
      closed = true;
      clearInterval(timer);
      clearTimeout(timeout);
      peer.destroy();
    },
  };
  peer.on("error", (err) => {
    if (host && err.type === "webrtc") return;
    fail(
      err.type === "peer-unavailable"
        ? "Lobby not found. Check the code and ask the host to stay online."
        : "Couldn’t connect. Try creating or joining again.",
    );
  });
  peer.on("disconnected", () => {
    if (!closed) peer.reconnect();
  });
  peer.on("open", (id) => {
    if (client.id) return;
    client.id = id;
    if (host) {
      const service = createRaceService(bus, () => code, move, lengthOfLap);
      local = attach(
        id,
        (event, data) => notify(event, structuredClone(data)),
        () => fail("Lobby closed."),
      );
      timer = setInterval(service.update, 50);
      notify("connect");
    } else {
      link = peer.connect(address, { reliable: true, serialization: "json" });
      link.on("open", () => notify("connect"));
      link.on("data", (packet) => {
        if (Array.isArray(packet)) notify(...packet);
      });
      link.on("close", () => notify("disconnect"));
      link.on("error", () => notify("disconnect"));
    }
  });
  peer.on("connection", (channel) => {
    if (!host || !local || participants.size >= 12) {
      channel.close();
      return;
    }
    const endpoint = attach(
      channel.peer,
      (event, data) => {
        if (channel.open) channel.send([event, data]);
      },
      () => channel.close(),
    );
    channel.on("data", (packet) => endpoint.receive(packet));
    channel.on("close", endpoint.disconnect);
    channel.on("error", endpoint.disconnect);
  });

  // A single room only needs connection, broadcast and per-driver events.
  let accept;
  const bus = {
    on(event, fn) {
      if (event === "connection") accept = fn;
    },
    to(room) {
      return {
        emit(event, data) {
          for (const p of participants)
            if (p.room === room) p.emit(event, data);
        },
      };
    },
  };
  function attach(id, emit, close) {
    const handlers = new Map();
    let check;
    const endpoint = {
      id,
      emit,
      join(room) {
        endpoint.room = room;
      },
      use(fn) {
        check = fn;
      },
      on(event, fn) {
        handlers.set(event, fn);
      },
      disconnect() {
        if (!participants.delete(endpoint)) return;
        if (!closed) handlers.get("disconnect")();
        close();
      },
      receive(packet) {
        if (closed || !participants.has(endpoint) || !Array.isArray(packet))
          return;
        const [event, data] = packet;
        if (!["enter", "ready", "keys"].includes(event)) return;
        if (
          event === "enter" &&
          id !== client.id &&
          (data?.create || data?.code !== code)
        )
          return;
        check(packet, () => handlers.get(event)(data));
      },
    };
    participants.add(endpoint);
    accept(endpoint);
    return endpoint;
  }
  return client;
}
