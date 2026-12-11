// Seeded scenery keeps the same skyline after a resize.
function randomSource(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function skyline(ctx, w, h) {
  const rand = randomSource(201);
  const portrait = w <= h;
  const horizon = h * (portrait ? 0.67 : 0.61);
  const x = w * (portrait ? 0.61 : 0.72),
    y = horizon - h * 0.19;
  const r = Math.min(h * 0.218, w * 0.32);
  function rect(color, ...args) {
    ctx.fillStyle = color;
    ctx.fillRect(...args);
  }
  function line(color, width, ...coords) {
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2)
      ctx.lineTo(coords[i], coords[i + 1]);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  ["#090728", "#221054", "#63208a", "#ef3689", "#ff8849"].forEach((c, i) =>
    sky.addColorStop(i / 4, c),
  );
  rect(sky, 0, 0, w, h);
  for (let i = 0; i < 420; i++)
    rect("#ffedffaa", rand() * w, rand() * horizon, rand() * 2, 1.3);
  const halo = ctx.createRadialGradient(x, y, 0, x, y, 3 * r);
  halo.addColorStop(0, "#ffb34e");
  halo.addColorStop(0.45, "#ff326c77");
  halo.addColorStop(1, "#fb117800");
  rect(halo, 0, 0, w, horizon);
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 7);
  ctx.clip();
  const sun = ctx.createLinearGradient(0, y - r, 0, y + r);
  sun.addColorStop(0, "#ffff94");
  sun.addColorStop(0.47, "#ff9961");
  sun.addColorStop(1, "#ff1475");
  rect(sun, x - r, y - r, 2 * r, r * 0.83);
  for (let i = 0; i < 12; i++)
    rect(
      sun,
      x - r,
      y + r * (i * 0.105 - 0.155),
      2 * r,
      r * (0.09 - i * 0.006),
    );
  ctx.restore();
  for (let i = 0; i < 50; i++)
    rect(
      "#ff8cbb40",
      rand() * w,
      horizon * (0.49 + rand() * 0.45),
      rand() * r,
      rand() * 3,
    );
  for (let layer = 0; layer < 3; layer++) {
    for (let a = -10; a < w;) {
      const size = (0.012 + rand() * 0.035) * w;
      const height =
        (0.05 + rand() * 0.38) *
        horizon *
        (0.32 + Math.min(1, Math.abs(a - x) / r / 1.5));
      const top = horizon - height;
      const color = ["#952685", "#451475", "#150d41"][layer];
      rect(color, a, top, size, height);
      rect(
        color,
        a + size * 0.24,
        top - height * 0.12,
        size * 0.45,
        height * 0.13,
      );
      if (rand() < 0.4) {
        rect(color, a + size * 0.4, top - height * 0.3, 2, height * 0.32);
        rect("#ff70ac", a + size * 0.4, top - height * 0.3, 2, 3);
      }
      const neon = rand() < 0.52 ? "#ff3692" : "#33e5ff";
      if (layer > 0) {
        rect(neon, a, top, 2, height * rand());
        for (let j = top + 5; j < horizon; j += 7)
          for (let k = a + 4; k < a + size - 3; k += 6)
            if (rand() < 0.38)
              rect(rand() < 0.6 ? neon : "#9a52ea", k, j, 3, 2);
      }
      a += size * (0.84 + rand() * 0.5);
    }
  }
  const ground = ctx.createLinearGradient(0, horizon, 0, h);
  ground.addColorStop(0, "#571478");
  ground.addColorStop(0.4, "#200d49");
  ground.addColorStop(1, "#060623");
  rect(ground, 0, horizon, w, h - horizon);
  for (let i = -20; i < 16; i++)
    line("#b354e777", 1.5, x, horizon, x + w * i * 0.16, h);
  for (let i = 2; i < h - horizon; i *= 1.43)
    line("#eb45ff87", 1.6, 0, horizon + i, w, horizon + i);
  for (let i = 0; i < 700; i++)
    rect(
      "#e653fc2e",
      rand() * w,
      horizon + rand() * (h - horizon),
      rand() * 65,
      1,
    );
  line("#ff78e8", 3, 0, horizon, w, horizon);
  // Silhouettes with individual palm fronds.
  function palm(base, size, lean) {
    const tx = base + lean * size,
      ty = horizon - size;
    line(
      "#090720",
      size * 0.054,
      base,
      horizon,
      base + lean * size * 0.34,
      horizon - size * 0.56,
      tx,
      ty,
    );
    for (let f = 0; f < 11; f++) {
      let vx = Math.cos(f * 2.4) * 0.43,
        vy = -0.08 - rand() * 0.4;
      for (let j = 0; j < 39; j++) {
        const t = j / 39;
        const px = tx + size * vx * t,
          py = ty + size * (vy * t + 0.36 * t * t);
        line(
          "#090720",
          size * 0.012,
          px,
          py,
          px + size * vx * 0.1 * (1 - t),
          py + size * (0.02 + rand() * 0.09) * (1 - t),
        );
      }
    }
  }
  palm(w * 0.88, h * 0.24, 0.1);
  palm(w * 0.99, h * 0.43, -0.1);
  palm(0, h * 0.36, 0.08);
  const shade = ctx.createLinearGradient(
    0,
    0,
    portrait ? 0 : w * 0.65,
    portrait ? h * 0.39 : 0,
  );
  shade.addColorStop(0, "#070627cf");
  shade.addColorStop(0.64, "#090527a6");
  shade.addColorStop(1, "#0b082400");
  rect(shade, 0, 0, w, h);
}
