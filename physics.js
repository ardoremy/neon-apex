// Handling settings. Distances are in world pixels, times in seconds.
const HANDLING = {
  topSpeed: 480,
  acceleration: 228,
  braking: 420,
  coast: 95,
  grip: 7, // Higher values align movement with steering faster
  driftGrip: 3.2,
  steering: 2.45, // radians per second
  driftSteering: 3.2,
  wallBounce: 0.32,
};

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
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
// Smooth the tangent at sample boundaries for continuous lane projection.
for (let i = 0; i < road.length; i++) {
  const prev = road[(i + road.length - 2) % (road.length - 1)],
    next = road[(i + 1) % (road.length - 1)];
  road[i].angle = Math.atan2(next.y - prev.y, next.x - prev.x);
}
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
  const angle = a.angle + wrap(b.angle - a.angle) * t;
  return {
    x: a.x + (b.x - a.x) * t - lane * Math.sin(angle),
    y: a.y + (b.y - a.y) * t + lane * Math.cos(angle),
    angle,
  };
}
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// Yaw stays in world space. Only steering input changes the car's direction.
// Project its displacement onto the track to measure progress and wall contact.
function move(car, buttons, dt) {
  const h = HANDLING;
  const steer = !!(buttons & 8) - !!(buttons & 4);
  const drift = buttons & 16 && car.speed > 105;
  const accel =
    buttons & 2
      ? -h.braking
      : drift
        ? -145
        : buttons & 1
          ? h.acceleration
          : -h.coast;
  car.speed = clamp(car.speed + dt * accel, 0, h.topSpeed);
  const origin = at(car.s, car.lane);
  car.yaw ??= origin.angle;
  car.direction ??= car.yaw;
  car.yaw = wrap(car.yaw + steer * (drift ? h.driftSteering : h.steering) * dt);
  car.direction = wrap(
    car.direction +
      wrap(car.yaw - car.direction) *
        (1 - Math.exp(-dt * (drift ? h.driftGrip : h.grip))),
  );
  const x = origin.x + Math.cos(car.direction) * car.speed * dt;
  const y = origin.y + Math.sin(car.direction) * car.speed * dt;
  let p = origin;
  for (let i = 0; i < 3; i++) {
    car.s += (x - p.x) * Math.cos(p.angle) + (y - p.y) * Math.sin(p.angle);
    p = at(car.s);
  }
  car.lane = (y - p.y) * Math.cos(p.angle) - (x - p.x) * Math.sin(p.angle);
  car.heading = wrap(car.yaw - p.angle);
  car.slip = wrap(car.direction - car.yaw);
  const edge = halfWidth - 19;
  car.cooldown = Math.max(0, (car.cooldown || 0) - dt);
  if (Math.abs(car.lane) > edge) {
    const side = Math.sign(car.lane);
    car.lane = side * edge;
    if (!car.cooldown && car.speed > 45) {
      car.speed *= 0.46;
      car.direction =
        p.angle + Math.atan2(-side * h.wallBounce, Math.cos(car.heading));
      car.cooldown = 0.18;
      return side;
    }
  }
  return 0;
}
if (typeof module !== "undefined")
  module.exports = { move, lengthOfLap, at, wrap };
