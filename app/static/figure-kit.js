// Werkzeugkasten für die Übungsbilder: Maße, Geometrie, Geräte und Grundhaltungen. Gezeichnet wird in figures.js,
// die Übungen selbst stehen in den poses-*.js.
// Koordinaten: x nach rechts, y = Höhe über dem Boden, z zum Betrachter; Winkel in Grad, 0 = rechts, 90 = oben.
export const INK = '#14100e', MID = '#3a2119', SKIN = '#8a4a2a', RIM = '#ff8a2a', CREAM = '#f3ead9';
export const METAL = '#8d8078', STEEL = '#4a423d', PAD = '#2c2420', WOOD = '#5a3420';
export const FLOOR = 194, THIGH = 40, SHIN = 38, UPPER = 27, FORE = 24, BACK1 = 22, BACK2 = 24, NECK = 17;

export const rad = (d) => (d * Math.PI) / 180;
export const lerp = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], u)) : a + (b - a) * u);
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, (a[2] || 0) + (b[2] || 0) * k];
export const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((c) => c / n); };
export const dir = (a) => [Math.cos(rad(a)), Math.sin(rad(a)), 0];
export const polar = (from, a, len) => add(from, dir(a), len);
export const n1 = (v) => Math.round(v * 10) / 10;

/** Zwei-Gelenk-IK: liefert [Gelenk, Ende]; pole zeigt, wohin Ellbogen bzw. Knie knicken. */
export function ik(root, target, l1, l2, pole) {
  const to = [0, 1, 2].map((i) => (target[i] || 0) - (root[i] || 0));
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, Math.hypot(...to)));
  const u = unit(to);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const dot = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  const side = unit(pole.map((c, i) => c - u[i] * dot));
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return [[0, 1, 2].map((i) => (root[i] || 0) + u[i] * along + side[i] * h), add(root, u, d)];
}

// ---------- Formen: jedes Element ist ein Pfad [d, fill, stroke, breite, deckkraft, transform] ----------
export const path = (d, fill, stroke = 'none', w = 0, o = 1, tr = '') => [d, fill, stroke, w, o, tr];
export const stroke = (d, color, w, o = 1, tr = '') => path(d, 'none', color, w, o, tr);
export const circleD = ([x, y], r) => `M${n1(x - r)} ${n1(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
export const lineD = (...pts) => `M${pts.map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L')}`;

// ---------- Geräte ----------
export const bar = (a, b, w, color = STEEL, rim = 0.55) => (pr) => {
  const d = lineD(pr(a), pr(b));
  return [stroke(d, RIM, w + 1.6, rim), stroke(d, color, w)];
};
export const round = (pr, p, r) => { pr(add(p, [-r, r, 0])); pr(add(p, [r, -r, 0])); return pr(p).map(n1); };
export const disc = (p, r, fill = STEEL) => (pr) => [path(circleD(round(pr, p, r), r), fill, RIM, 1.1)];
export const box = (x1, y1, x2, y2, fill = PAD, o = 1) => (pr) => [path(`${lineD(pr([x1, y1]), pr([x2, y1]), pr([x2, y2]), pr([x1, y2]))}z`, fill, RIM, 0.8, o)];
// Die Matte zählt nicht zum Bildausschnitt, sie darf über den Rand laufen.
export const mat = (x1 = 24, x2 = 216) => (pr) => bar([x1, 1], [x2, 1], 4, '#6b2a12', 0.4)(pr.free);
// Matte in schräger Ansicht, von oben sichtbar.
export const plane = (x1, x2, y, z) => (pr) => [path(`${lineD(pr([x1, y, -z]), pr([x2, y, -z]), pr([x2, y, z]), pr([x1, y, z]))}z`, '#46200f', RIM, 0.8)];
export const bench = (x1, x2, top = 40) => [
  bar([x1 + 10, top - 8], [x1 + 6, 2], 5), bar([x2 - 10, top - 8], [x2 - 6, 2], 5), bar([x1 + 4, 2], [x1 + 18, 2], 3),
  bar([x2 - 18, 2], [x2 - 4, 2], 3), bar([x1, top - 4], [x2, top - 4], 8, PAD, 0.9),
];
// Kleiner Pfeil am Boden, zeigt auf b.
export const inward = (a, b) => (pr) => {
  const [p, q] = [pr(a), pr(b)], back = (Math.atan2(p[1] - q[1], p[0] - q[0]) * 180) / Math.PI;
  return [stroke(`${lineD(p, q)}${lineD(polar(q, back + 40, 6), q, polar(q, back - 40, 6))}`, CREAM, 2.2)];
};
export const chair = (x1, x2, top, backX) => [
  bar([x1 + 3, top - 4], [x1, 1], 3.5), bar([x2 - 3, top - 4], [x2, 1], 3.5), bar([x1, top - 3], [x2, top - 3], 6, PAD, 0.9),
  ...(backX ? [bar([backX, top - 3], [backX - 2, top + 38], 4), bar([backX - 2, top + 22], [backX - 2, top + 40], 7, PAD, 0.9)] : []),
];
// Gemauert, damit es als Wand erkennbar ist.
export const wall = (x1, x2, top = 168) => [box(x1, 0, x2, top, '#3a2319'), (pr) => {
  let d = '';
  for (let y = 0, row = 0; y < top; y += 14, row++) {
    d += lineD(pr([x1, y]), pr([x2, y]));
    for (let x = x1 + (row % 2 ? 9 : 18); x < x2; x += 18) d += lineD(pr([x, y]), pr([x, Math.min(top, y + 14)]));
  }
  return [stroke(d, '#7a4a30', 1, 0.8)];
}];
export const tower = (x, top) => [bar([x, 0], [x, top], 7), bar([x - 10, 2], [x + 12, 2], 4), box(x - 6, 14, x + 6, 44, INK)];
export const cable = (from, to) => [(pr) => [stroke(lineD(pr(from), pr(to)), METAL, 1.4)], disc(from, 4.5)];

// In der Hand: (Punkt) => Gerät.
export const dbEnd = (h) => [disc(h, 7.5), disc(h, 2.6, METAL)];
export const dbBar = (h, angle = 0, len = 9) => {
  const a = polar(h, angle, -len), b = polar(h, angle, len);
  return [bar(a, b, 3, METAL), bar(polar(a, angle + 90, -5.5), polar(a, angle + 90, 5.5), 5), bar(polar(b, angle + 90, -5.5), polar(b, angle + 90, 5.5), 5)];
};
export const plate = (h) => [(pr) => {
  const c = round(pr, h, 15);
  return [path(circleD(c, 15), INK, 'none', 0, 0.28), stroke(circleD(c, 15), RIM, 1.4, 0.85), stroke(circleD(c, 10.5), STEEL, 3, 0.8),
    path(circleD(c, 3.2), METAL, INK, 1)];
}];

// Kettlebell am Griffpunkt; angle zeigt vom Griff zur Kugel (-90 = hängt).
export const kettlebell = (h, angle = -90) => {
  const ball = polar(h, angle, 11), side = (k) => polar(ball, angle + 180 + 38 * k, 6);
  return [bar(side(1), polar(h, angle - 90, 4), 2.6), bar(side(-1), polar(h, angle + 90, 4), 2.6), bar(polar(h, angle - 90, 4), polar(h, angle + 90, 4), 2.6, METAL), disc(ball, 7.5)];
};
export const ball = (p, r, fill = '#6b2a12') => [disc(p, r, fill), (pr) => [stroke(lineD(pr(add(p, [-r * 0.8, r * 0.3, 0])), pr(add(p, [r * 0.8, r * 0.3, 0]))), RIM, 1, 0.5)]];
/** Turnring an seinem Band. */
export const ring = (h, top) => [bar([h[0], h[1] + 11, h[2]], [h[0], top, h[2]], 1.6, METAL, 0.2),
  (pr) => { const c = pr(add(h, [0, 5, 0])).map(n1); return [stroke(circleD(c, 6), RIM, 4, 0.5), stroke(circleD(c, 6), WOOD, 2.6)]; }];
/** Klimmzugstange von der Seite gesehen: Pfosten dahinter, Stange als Punkt. */
/** Beutel, Kiste oder Stufe mit Oberkante top. */
export const step = (x1, x2, top) => [box(x1, 0, x2, top, WOOD), bar([x1, top], [x2, top], 3, METAL)];

// ---------- Posen ----------
export const STAND = { to: [119, 5], pole: [1, 0.2, 0] };
export const feet = (x, y = 5, pole = [0, 1, 0]) => ({ to: [x, y], pole });
export const fk = (a1, a2) => ({ a: [a1, a2] });
export const vec = (v1, v2 = v1) => ({ v: [v1, v2] });
export const to = (x, y, pole, z) => ({ to: z === undefined ? [x, y] : [x, y, z], pole });
export const UP = [0, 1, 0];
const mix = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : Array.isArray(a) ? a.map((v, i) => mix(v, b[i], k))
  : a && typeof a === 'object' ? Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], k)])) : a);
/** Mehrstufige Abläufe: Haltungen gleichen Aufbaus nacheinander, u läuft von der ersten zur letzten. */
export const tween = (u, ...stops) => { const x = u * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)); return mix(stops[i], stops[i + 1], x - i); };

/** Hocke: Füße bleiben, Hüfte wandert. */
export const stance = (u, hipFrom, hipTo, aFrom, aTo, x = 119) => ({ hip: lerp(hipFrom, hipTo, u), a: lerp(aFrom, aTo, u), leg: feet(x, 5, [1, 0.3, 0]) });
export const hanging = (G, dx = 0, len = 50.6) => [G[0] + dx, G[1] - len];
export const shoulderOf = (hip, a, b = a) => polar(polar(hip, a, BACK1), b, BACK2);

/** Gerader Körper um die Zehen (Liegestütz, Plank). */
export function prone(theta, toeX) {
  const ankle = [toeX + 2, 10, 0];
  return { hip: polar(ankle, theta, THIGH + SHIN).slice(0, 2), a: theta, leg: fk(theta + 180, theta + 180), foot: -90 };
}
export const pushup = (theta, toeX, hand, extra) => ({ ...prone(theta, toeX), arm: to(hand[0], hand[1], [-1, 0.25, 0.7], 13), ...extra });

export const ON_BENCH = [[0, 40], [0, 1]], ON_MAT = [[0, 3], [0, 1]];
export const lying = (u, over) => ({ hip: [135, 50], a: 180, n: 180, leg: feet(172), back: bench(52, 152), rest: ON_BENCH, ...over });
export const press = (end) => (u) => vec(lerp([0, 1, 0], end, u), UP);
export const seatedFront = (over) => ({
  view: 'front', tilt: 0.18, hip: [120, 45], a: 90, leg: to(15, 12, [0.15, 0.5, 1], 38), ...over,
});
export const seatFront = [bar([120, 34], [120, 2], 7), bar([96, 2], [144, 2], 4), bar([104, 37], [136, 37], 8, PAD, 0.9)];
export const seatedSide = (over) => ({ hip: [108, 45], a: 90, leg: feet(146), back: chair(92, 126, 37, 94), ...over });

export const legSeat = (u, shin, padSide) => {
  const knee = polar([92, 50], 0, THIGH), ankle = polar(knee, shin, SHIN - 4);
  const pad = polar(ankle, shin + 90 * padSide, 7.5);
  return {
    hip: [92, 50], a: 95, leg: fk(0, shin), foot: shin + 90, arm: to(99, 46, [-1, 0, 0.5], 13),
    back: [bar([86, 44], [116, 44], 8, PAD, 0.9), bar([82, 52], [77, 104], 9, PAD, 0.9), bar([98, 40], [98, 2], 7), bar([74, 2], [130, 2], 4), bar(knee, pad, 4)],
    front: [disc([...pad.slice(0, 2), 12], 6, METAL), ...(padSide < 0 ? [disc([118, 62, 12], 6, METAL)] : [])],
  };
};

