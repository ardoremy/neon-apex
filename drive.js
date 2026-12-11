function impact(side) {
  const pos = at(player.s, side * halfWidth);
  for (let i = 0; i < 19; i++) {
    const a = pos.angle + Math.PI + side * Math.random() * 1.5;
    const speed = 100 + Math.random() * 240;
    sparks.push({
      x: pos.x,
      y: pos.y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      life: 0.15 + Math.random() * 0.32,
    });
  }
  flash = 0.16;
  beep(83);
}
function advance(dt) {
  if (state === "countdown") {
    const n = Math.ceil(countdown);
    countdown -= dt;
    if (countdown <= 0) {
      state = "racing";
      beep(900);
    } else if (Math.ceil(countdown) !== n) beep(430);
    return;
  }
  const car = player,
    h = HANDLING;
  elapsed += dt;
  flash = Math.max(0, flash - dt);
  const steer = Number(held("Right")) - Number(held("Left"));
  const drift = held("Space") && car.speed > 105;
  const accel = held("Down")
    ? -h.braking
    : held("Up")
      ? h.acceleration
      : -h.coast;
  car.speed = clamp(car.speed + dt * (drift ? -145 : accel), 0, h.topSpeed);
  const turn = wrap(at(car.s + 100).angle - at(car.s).angle);
  const target = steer * (drift ? h.driftAngle : h.steering);
  car.heading += (target - car.heading) * (1 - Math.exp(-11 * dt));
  // Road-relative movement keeps beginners facing forward even after a slide.
  const bias = (turn * (1 - h.assist) * car.speed) / h.topSpeed;
  car.slip +=
    (car.heading - bias - car.slip) *
    (1 - Math.exp(-(drift ? h.driftGrip : h.grip) * dt));
  const old = car.s;
  car.lane += Math.sin(car.slip) * car.speed * dt;
  const edge = halfWidth - 19;
  if (Math.abs(car.lane) > edge) {
    const side = Math.sign(car.lane);
    car.lane = side * edge;
    if (!flash && car.speed > 70) {
      impact(side);
      car.speed *= 0.68;
    }
    car.slip = -side * Math.max(0.26, Math.abs(car.slip) * h.wallBounce);
    car.heading = car.slip;
  }
  // An inside line travels a shorter distance around the bend.
  const radiusFactor = clamp(1 - (turn * car.lane) / 100, 0.72, 1.28);
  car.s += (car.speed * Math.cos(car.slip) * dt) / radiusFactor;
  if ((drift || Math.abs(car.slip) > 0.43) && car.speed > 85) {
    const p = at(car.s, car.lane);
    marks.push({ ...p, angle: p.angle + car.heading, t: elapsed });
  }
  while (marks.length && marks[0].t < elapsed - 6) marks.shift();
  sparks = sparks.filter((p) => p.life > 0);
  for (const p of sparks) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
  }
  for (const bot of rivals) {
    const curve = Math.abs(wrap(at(bot.s + 140).angle - at(bot.s).angle));
    bot.s +=
      (bot.pace * Math.min(1, 0.32 + elapsed * 0.56) * dt) / (1 + 0.38 * curve);
    // Yield to a faster car so the two sprites stay distinct.
    const gap = Math.abs(bot.s - car.s);
    const lane = Math.sign(bot.lane);
    const goal =
      gap < 150 && Math.abs(car.lane - bot.lane) < 47 ? lane * 103 : lane * 67;
    bot.lane += (goal - bot.lane) * dt * 6;
  }
  place = 1 + rivals.filter((bot) => bot.s > car.s).length;
  const line = (laps.length + 1) * lengthOfLap;
  if (car.s >= line) {
    const crossing = elapsed - (dt * (car.s - line)) / (car.s - old);
    const lap = crossing - lapStart;
    lapStart = crossing;
    laps.push(lap);
    if (lap < best) {
      best = lap;
      try {
        localStorage.setItem("neonApexBest", best);
      } catch {}
    }
    if (laps.length === 3) {
      elapsed = crossing;
      finish();
    } else beep(760);
  }
  camera += wrap(at(car.s + 65).angle - camera) * (1 - Math.exp(-6 * dt));
}

function box(color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}
function drawCar(car) {
  const p = at(car.s, car.lane);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.angle + (car.heading || 0));
  const color = car.color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 15;
  box(color, -28, -14, 55, 28);
  ctx.shadowBlur = 0;
  box("#09091b", -25, -17, 13, 34);
  box("#09091b", 12, -17, 12, 34);
  ctx.beginPath();
  ctx.roundRect(-29, -15, 59, 30, 6);
  ctx.fillStyle = color;
  ctx.fill();
  box("#ffffff99", -23, -14, 47, 2);
  box("#050d26", -18, -12, 32, 24);
  box("#2c4290", 6, -10, 6, 20);
  box(color, -10, -10, 15, 20);
  box("#120826", -27, -17, 4, 34);
  for (const y of [-12, 4]) {
    ctx.shadowBlur = 9;
    ctx.shadowColor = "#ff143c";
    box("#ffddd2", -30, y, 3, 8);
    ctx.shadowColor = "#3cffff";
    box("#fff", 26, y, 4, 8);
    ctx.shadowBlur = 0;
    const light = ctx.createLinearGradient(30, 0, 145, 0);
    light.addColorStop(0, "#acfaff55");
    light.addColorStop(1, "#73e8ff00");
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(30, y);
    ctx.lineTo(145, y - 24);
    ctx.lineTo(145, y + 32);
    ctx.lineTo(30, y + 8);
    ctx.fill();
  }
  ctx.restore();
}
function render() {
  const p = at(player.s, player.lane);
  const zoom =
    clamp(Math.min(width / 510, height / 690), 0.52, 1.65) *
    (1 - (0.16 * player.speed) / HANDLING.topSpeed);
  box("#100c29", 0, 0, width, height);
  ctx.save();
  ctx.translate(
    width / 2 + flash * Math.sin(elapsed * 160) * 26,
    height * 0.62,
  );
  ctx.scale(zoom, zoom);
  ctx.rotate(-camera - Math.PI / 2);
  ctx.translate(-p.x, -p.y);
  const reach = Math.hypot(width, height) / zoom;
  ctx.fillStyle = skylinePattern;
  ctx.fillRect(p.x - reach, p.y - reach, 2 * reach, 2 * reach);
  ctx.drawImage(city, 0, 0);
  for (const m of marks) {
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.globalAlpha = 0.75 * (1 - (elapsed - m.t) / 6);
    for (const y of [-12, 9]) box("#060517", -26, y, 13, 4);
    ctx.restore();
  }
  for (const bot of rivals) drawCar(bot);
  drawCar(player);
  for (const s of sparks) {
    ctx.strokeStyle = s.life > 0.23 ? "#fffca4" : "#ff9229";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y);
    ctx.lineTo(s.x + s.vx * 0.052, s.y + s.vy * 0.052);
    ctx.stroke();
  }
  ctx.restore();
  if (player.speed > 390) {
    ctx.save();
    ctx.globalAlpha = (player.speed - 390) / 600;
    for (let i = 0; i < 20; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const x = width / 2 + side * width * (0.36 + 0.14 * Math.sin(i * 37));
      const y = ((elapsed * 1.6 + i * 0.31) % 1) * height;
      box("#9eaaff", x, y, 1.5, 24 + i * 2);
    }
    ctx.restore();
  }
  const scale = Math.min(width * 0.000095, height * 0.000077);
  ctx.save();
  ctx.translate(width - 3200 * scale - 12, Math.max(58, height * 0.12));
  ctx.scale(scale, scale);
  ctx.strokeStyle = "#090621c9";
  ctx.lineWidth = 8 / scale;
  ctx.stroke(path);
  ctx.strokeStyle = "#b9aadf";
  ctx.lineWidth = 3 / scale;
  ctx.stroke(path);
  for (const car of [...rivals, player]) {
    const pt = at(car.s);
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, (car === player ? 6 : 4) / scale, 0, 7);
    ctx.fill();
    ctx.lineWidth = 1.5 / scale;
    ctx.strokeStyle = "white";
    ctx.stroke();
  }
  ctx.restore();
  $("lap").textContent = Math.min(3, laps.length + 1) + "/3";
  $("pos").textContent = place + "/3";
  $("time").textContent = format(elapsed);
  $("speed").innerHTML =
    "<strong>" + Math.round(player.speed * 0.44) + "</strong> km/h";
  $("count").textContent =
    countdown > 0 ? Math.ceil(countdown) : elapsed < 0.8 ? "GO!" : "";
}

let lastFrame = performance.now();
function frame(now) {
  let dt = clamp((now - lastFrame) / 1000, 0, 0.1);
  lastFrame = now;
  if (state !== "menu") {
    while (dt > 0 && (state === "countdown" || state === "racing")) {
      const step = Math.min(dt, 1 / 120);
      advance(step);
      dt -= step;
    }
    render();
  }
  if (audio) {
    volume.gain.setTargetAtTime(
      !muted && state === "racing" ? 0.085 : 0,
      audio.currentTime,
      0.04,
    );
    engine.frequency.value = 55 + (player?.speed || 0) * 0.24;
  }
  requestAnimationFrame(frame);
}
showMenu();
requestAnimationFrame(frame);
