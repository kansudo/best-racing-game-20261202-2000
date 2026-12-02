// Emberline Circuit: the track itself. A closed Catmull-Rom loop through a
// memorable shape — long start straight, a tight hairpin, an S-bend, a fast
// sweeper — sampled into a dense centreline so the game can ask, for any
// point on the map, how far along the lap it is and how far off the road.

export const TRACK_HALF_WIDTH = 58;
export const TRACK_NAME = 'Emberline Circuit';

// Control points of the loop, clockwise, in world units (world is 2600 x 1700).
const CONTROL = [
  [520, 1330], [1480, 1340], [2050, 1280], [2330, 1030], [2260, 740],
  [1920, 640], [1620, 860], [1310, 640], [960, 700], [700, 950],
  [460, 990], [360, 1180],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function createTrack() {
  const pts = [];
  const n = CONTROL.length;
  const STEPS = 48;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < STEPS; s++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, s / STEPS);
      pts.push({ x, y });
    }
  }
  // Cumulative length and heading per sample.
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = total;
    total += a.seg;
  }
  for (const p of pts) p.s = p.dist / total;
  // Curvature per sample, smoothed, for AI braking and corner warnings.
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i - 6 + pts.length) % pts.length];
    const b = pts[(i + 6) % pts.length];
    let d = b.angle - a.angle;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    pts[i].curve = d;
  }
  const track = {
    points: pts,
    length: total,
    halfWidth: TRACK_HALF_WIDTH,
    name: TRACK_NAME,
    startIndex: 0,
    startPoint: pts[0],
    startAngle: pts[0].angle,
  };
  return track;
}

// Nearest centreline sample to (x, y). hintIndex is the caller's last answer;
// the search starts there and walks outward, which is fast for cars that move
// a little each frame, and falls back to a full scan if the hint is stale.
export function nearestOnTrack(track, x, y, hintIndex) {
  const pts = track.points;
  const count = pts.length;
  let best = hintIndex | 0;
  let bestD = Infinity;
  const probe = (i) => {
    const p = pts[((i % count) + count) % count];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = ((i % count) + count) % count; }
  };
  // Walk outward from the hint until the distance stops improving.
  for (let r = 0; r < 90; r++) { probe(hintIndex + r); probe(hintIndex - r); }
  // If the hint was far off, do the honest scan once.
  if (bestD > 400 * 400) {
    for (let i = 0; i < count; i++) probe(i);
  }
  const p = pts[best];
  const lateral = (x - p.x) * Math.cos(p.angle + Math.PI / 2) + (y - p.y) * Math.sin(p.angle + Math.PI / 2);
  return { index: best, dist: Math.sqrt(bestD), lateral, s: p.s, point: p };
}

export function pointAtS(track, s) {
  const pts = track.points;
  const target = ((s % 1) + 1) % 1 * track.length;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (pts[mid].dist <= target) lo = mid; else hi = mid - 1;
  }
  return pts[lo];
}

export function angleAtS(track, s) {
  return pointAtS(track, s).angle;
}

export function curveAtS(track, s) {
  return pointAtS(track, s).curve;
}
