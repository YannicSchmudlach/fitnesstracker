// Fußübungen (flexibler Plattfuß). Zehen und Gewölbe sind an der kleinen Figur nicht zu erkennen, deshalb gibt es
// zusätzlich eine Nahaufnahme (zoom) mit großem Fuß. Geübt wird barfuß: nackte Füße liegen über den Schuhen.
import {
  INK, MID, SKIN, RIM, CREAM, METAL, PAD, WOOD, lerp, add, dir, polar, n1, path, stroke, circleD, lineD, bar, disc,
  plane, chair, step, feet, fk, to, tween, seatedSide,
} from './figure-kit.js';

const FAR = '#5b2f1c', TOWEL = '#d8c8a8';

// ---------- Nahaufnahme ----------
// Zeichenfläche: Kreis mit Radius 46 um (0,0), y nach oben. draw(t) liefert Pfade über die Helfer in t.
export function zoom(c, target, draw, r = 42) {
  const k = r / 46;
  const bg = (pr) => {
    pr([c[0] - r, c[1] + r]); pr([c[0] + r, c[1] - r]);
    const m = pr.free(c).map(n1);
    const from = pr(target), len = Math.hypot(from[0] - m[0], from[1] - m[1]);
    const edge = [m[0] + ((from[0] - m[0]) * r) / len, m[1] + ((from[1] - m[1]) * r) / len];
    return [stroke(lineD(from, edge), RIM, 0.9, 0.8), path(circleD(from.map(n1), 2), RIM), path(circleD(m, r), '#17110d', RIM, 1.6)];
  };
  const content = (pr) => {
    const at = ([x, y]) => pr.free([c[0] + x * k, c[1] + y * k]);
    // d in Kreiskoordinaten, nur absolute Befehle mit x/y-Paaren
    const map = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => at([+x, +y]).map(n1).join(' '));
    return draw({
      fill: (d, color, o = 1) => path(map(d), color, 'none', 0, o),
      line: (d, color, w, o = 1) => stroke(map(d), color, n1(w * k), o),
      skin: (d, color = SKIN) => [path(map(d), RIM, 'none', 0, 1, 'translate(1 -0.8)'), path(map(d), color, INK, 0.6)],
      dot: (p, rad, color) => path(circleD(at(p).map(n1), n1(rad * k)), color, INK, 0.5),
    });
  };
  return [[88, [bg]], [89, [content]]];
}

const xy = (p) => `${n1(p[0])} ${n1(p[1])}`;
const poly = (...pts) => `M${pts.map(xy).join('L')}`;
const turn = (p, pivot, deg) => {
  const a = (deg * Math.PI) / 180, x = p[0] - pivot[0], y = p[1] - pivot[1];
  return [pivot[0] + x * Math.cos(a) - y * Math.sin(a), pivot[1] + x * Math.sin(a) + y * Math.cos(a)];
};
/** Rundes Glied von a (Breite wa) nach b (Breite wb). */
const capsule = (a, b, wa, wb) => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-u[1], u[0]];
  const p = (q, s, w, f = 0) => xy([q[0] + n[0] * s * w + u[0] * f * w, q[1] + n[1] * s * w + u[1] * f * w]);
  return `M${p(a, 1, wa)}L${p(b, 1, wb)}C${p(b, 1, wb, 1.3)} ${p(b, -1, wb, 1.3)} ${p(b, -1, wb)}L${p(a, -1, wa)}C${p(a, -1, wa, -1.3)} ${p(a, 1, wa, -1.3)} ${p(a, 1, wa)}Z`;
};
/** Pfeil in der Nahaufnahme. */
const arrow = (t, a, b, o = 1) => {
  const back = (Math.atan2(a[1] - b[1], a[0] - b[0]) * 180) / Math.PI;
  const d = `${poly(a, b)}${poly(polar(b, back + 38, 7), b, polar(b, back - 38, 7))}`;
  return [t.line(d, INK, 5, o), t.line(d, CREAM, 2.4, o)];
};

// Fuß von innen, Zehen nach rechts, Boden bei y=-22.
// lift: Vorfuß heben (Grad, um die Ferse), arch: Höhe des Gewölbes, heel: Ferse heben (Grad, um den Ballen), big/small: Zehen heben (+) oder krallen (curl),
// dx/dy: ganzer Fuß verschoben.
function sideFoot(t, { arch = 2, heel = 0, big = 0, small = 0, curl = 0, lift = 0, dx = 0, dy = 0 } = {}) {
  const short = (arch - 2) * 0.45; // beim Kurzen Fuß rückt der Ballen zur Ferse
  const J = [17 - short, -16.5];
  const place = (p) => add(turn(p, [-24, -22], lift), [dx, dy]).slice(0, 2);
  const body = (x, y) => xy(place(turn([x, y], J, -heel)));
  const toe = (joint, a, len, w, color) => {
    const m = polar(joint, a - 2 + curl * 0.35, len * 0.55), e = polar(m, a - 2 - curl, len * 0.45);
    const move = place;
    const nail = polar(e, a + 88 - curl, w * 0.45);
    return [...t.skin(capsule(move(joint), move(m), w, w * 0.82), color), ...t.skin(capsule(move(m), move(e), w * 0.82, w * 0.72), color),
      t.line(poly(move(polar(nail, a - curl, -3)), move(polar(nail, a - curl, 1.5))), CREAM, 1.6, 0.75)];
  };
  const d = `M${body(-24, 36)}C${body(-22, 18)} ${body(-20, 10)} ${body(-26, 0)}C${body(-35, -9)} ${body(-36, -19)} ${body(-28, -21.5)}`
    + `Q${body(-22, -23)} ${body(-17, -21.5)}C${body(-10, -21.5 + arch * 1.7)} ${body(3 - short, -21.5 + arch * 1.7)} ${body(11 - short, -21.5)}`
    + `Q${body(19 - short, -24)} ${body(22 - short, -18)}L${body(20 - short, -11)}C${body(13, -8 + arch * 0.6)} ${body(4, -3 + arch * 0.5)} ${body(-2, 5)}`
    + `C${body(-7, 13)} ${body(-6, 24)} ${body(-5, 36)}Z`;
  return [
    ...[2, 1, 0].flatMap((i) => toe([J[0] - 2 - i * 3.4, -15 + i * 2.2], small * (1 - i * 0.12) + i * 2, 20 - i * 2.5, 4.3, '#a05832')),
    ...t.skin(d),
    t.line(`M${body(-21, 9)}Q${body(-15, 14)} ${body(-11, 8)}`, MID, 1.6),
    // Längsgewölbe: Kante an der Innenseite
    t.line(`M${body(-19, -17)}C${body(-10, -19 + arch * 1.7)} ${body(2 - short, -19 + arch * 1.7)} ${body(11 - short, -18)}`, RIM, 1.4, 0.8),
    ...toe(J, big, 22, 5.4, SKIN),
  ];
}
const ground = (t, y = -23, x1 = -38, x2 = 40) => t.line(`M${x1} ${y}L${x2} ${y}`, RIM, 1.6, 0.9);

// Fuß von oben, Zehen nach oben, große Zehe links. spread: Zehen abspreizen, curl: Zehen einrollen, yaw: um die Ferse gedreht.
const HEEL = [0, -28];
const TOES = [[-10.5, 11, 15, 6, 16], [-1, 14, 12, 3.7, 6], [6.5, 12.5, 10.5, 3.4, -2], [13, 10, 9, 3.2, -12], [18.5, 6, 8, 3, -24]];
export function topFoot(t, { spread = 0, curl = 0, yaw = 0, dx = 0, dy = 0 } = {}) {
  const move = (p) => add(turn(p, HEEL, yaw), [dx, dy]).slice(0, 2);
  const m = (x, y) => xy(move([x, y]));
  const d = `M${m(-7, -36)}C${m(-18, -33)} ${m(-14, -18)} ${m(-12, -10)}C${m(-11, -2)} ${m(-18, 5)} ${m(-16, 11)}`
    + `C${m(-12, 19)} ${m(-5, 18)} ${m(3, 16)}C${m(12, 14)} ${m(21, 9)} ${m(21, 3)}C${m(20, -7)} ${m(12, -16)} ${m(10, -28)}C${m(9, -38)} ${m(0, -39)} ${m(-7, -36)}Z`;
  return [
    ...t.skin(d),
    ...TOES.flatMap(([x, y, len, w, fan]) => {
      const a = 90 + fan * spread, base = [x + (-fan * 0.04), y];
      const e = polar([x - fan * 0.09 * spread, y], a, len * (1 - curl * 0.45));
      return [...t.skin(capsule(move(base), move(e), w, w * 0.9)), t.fill(capsule(move(polar(e, a, -w * 0.5)), move(polar(e, a, w * 0.2)), w * 0.42, w * 0.42), '#c98a63')];
    }),
  ];
}

// ---------- nackte Füße an der Figur ----------
export const sideBare = (L, far) => (pr) => {
  const c = far ? FAR : SKIN, o = L.ankle;
  const at = (x, y) => { const [rx, ry] = turn([x, y], [0, 0], L.foot); return pr([o[0] + rx, o[1] + ry, o[2]]); };
  const shin = lerp(L.knee, o, 0.8);
  const d = `${poly(at(-3.5, 4), at(-7.3, -1.5), at(-5, -6), at(11, -6), at(16, -4), at(12.5, -1), at(5, 2), at(3.5, 4))}Z`;
  return [stroke(lineD(pr(shin), pr(o)), c, 7.6), path(circleD(pr(o).map(n1), 3.8), c), path(d, c, INK, 0.5), stroke(poly(at(11, -3), at(15, -4.2)), INK, 0.8)];
};
const bareSide = (G, sides = [0, 1]) => sides.map((i) => [(i ? -5 : 7), [sideBare(G.sides[i], i)]]);
const frontBare = (L) => (pr) => {
  const [x, y] = pr(L.ankle), s = L.s;
  const at = (dx, dy) => [x + s * dx, y + dy];
  return [path(`${poly(at(-4, -4), at(4, -4), at(10, 2), at(9, 6.2), at(-4.5, 6.2), at(-6, 2))}Z`, SKIN, INK, 0.5),
    stroke(`${poly(at(-1, 3.5), at(-1, 6))}${poly(at(2, 3.5), at(2, 6))}${poly(at(5, 3.5), at(5, 6))}`, INK, 0.7)];
};
// Vorderansicht schräg von oben: der Fuß liegt in der Tiefe, yaw > 0 = Zehen nach außen.
const toeOf = (L, yaw, len = 19) => { const [dx, dz] = dir(yaw); return [L.ankle[0] + dz * len * L.s, L.ankle[1] - 7, L.ankle[2] + dx * len]; };
const planBare = (L, yaw) => {
  const toe = toeOf(L, yaw), mid = add(L.ankle, [0, -2, 0]);
  return [bar(mid, toe, 10, SKIN, 0.8), disc(mid, 5.4, SKIN), bar(add(toe, [-3.5, 0, 0]), add(toe, [3.5, 0, 0]), 2, '#c98a63', 0)];
};

// ---------- Haltungen ----------
/** Knöchel, wenn der Ballen bei (x,y) steht und die Ferse um phi Grad angehoben ist. */
const onBall = (x, y, phi) => { const c = Math.cos((phi * Math.PI) / 180), s = Math.sin((phi * Math.PI) / 180); return [x - 11 * c + 5 * s, y + 11 * s + 5 * c]; };
/** Knöchel, wenn die Ferse bei (x,y) steht und die Zehen um phi Grad angehoben sind. */
const onHeel = (x, y, phi) => { const c = Math.cos((phi * Math.PI) / 180), s = Math.sin((phi * Math.PI) / 180); return [x + 5 * c - 5 * s, y + 5 * s + 5 * c]; };

/** Sitzt auf dem Stuhl, Füße vorn; die Nahaufnahme rechts oben gehört zum nahen Fuß. */
const sit = (draw, over = {}, items = () => []) => seatedSide({
  hot: 'calves', arm: to(132, 49, [-1, 0, 0.5], 11), a: 86,
  gear: (G) => [...bareSide(G), ...items(G), ...zoom([197, 82], G.near.ankle, draw)],
  ...over,
});

const floorAt = (x1, x2, y, z1, z2) => (pr) => [path(`${poly(pr([x1, y, z1]), pr([x2, y, z1]), pr([x2, y, z2]), pr([x1, y, z2]))}Z`, '#46200f', RIM, 0.8)];

/** Schräg von oben, sitzend: für Bewegungen zur Seite. */
const BASE = 28;
const sitPlan = (yaw, under, draw, over = () => []) => ({
  view: 'front', tilt: 0.38, hot: 'calves', hip: [120, 45 + BASE], a: 90, leg: to(17, 10 + BASE, [0.15, 0.5, 1], 34),
  arm: to(17, 52 + BASE, [1, 0, 0], 16),
  back: [floorAt(62, 196, BASE, -24, 56), bar([120, 34 + BASE], [120, BASE], 7), bar([96, BASE], [144, BASE], 4), bar([104, 37 + BASE], [136, 37 + BASE], 8, PAD, 0.9)],
  gear: (G) => [[8, under(G)], [40, [...planBare(G.near, yaw), ...planBare(G.far, 8), ...over(G)]], ...zoom([214, 98], G.near.ankle, draw)],
});

/** Gang auf der Stelle: Zehen- oder Fersengang. */
const walk = (u, heels) => {
  const step1 = (shift) => {
    const p = u * 2 * Math.PI + shift, x = 117 + 15 * Math.sin(p), y = Math.max(0, Math.cos(p)) * 7;
    return heels ? { to: onHeel(x - 4, y, 26), foot: 26 } : { to: onBall(x + 6, y, 42), foot: -42 };
  };
  const legs = [step1(0), step1(Math.PI)], swing = 24 * Math.sin(u * 2 * Math.PI);
  return {
    hip: [115, (heels ? 84 : 89) + 0.8 * Math.cos(u * 4 * Math.PI)], a: heels ? 85 : 89,
    leg: legs.map((l) => to(l.to[0], l.to[1], [1, 0.2, 0])), foot: [legs[0].foot, legs[1].foot],
    arm: [fk(-90 - swing, -74 - swing), fk(-90 + swing, -74 + swing)],
    gear: (G) => [...bareSide(G), ...zoom([191, 96], G.near.ankle, (t) => {
      const bob = 1.6 * Math.sin(u * 4 * Math.PI);
      return heels
        ? [ground(t), ...sideFoot(t, { lift: 22 + bob, big: 8, small: 8 }), ...arrow(t, [32, -15], [28, 5])]
        : [ground(t), ...sideFoot(t, { heel: 34 + bob, arch: 5, dx: -4 }), ...arrow(t, [-34, -14], [-34, 4])];
    })],
  };
};
const short = (u) => 1.5 + 9.5 * u;
const shortFoot = (u) => (t) => [
  ...sideFoot(t, { arch: short(u) }), ground(t),
  t.fill(`M-15 -23C-8 ${n1(-23 + short(u) * 1.5)} 2 ${n1(-23 + short(u) * 1.5)} 9 -23Z`, RIM, 0.5),
  ...arrow(t, [-3, -41], [-3, -28], 0.3 + 0.7 * u),
];

export default {
  'kurzer-fuss-sitzend': { slow: 1.5, pose: (u) => sit(shortFoot(u)) },

  'kurzer-fuss-stehend': { slow: 1.5, pose: (u) => ({
    hot: 'calves', hip: [108, 80], a: 88, leg: [feet(116, 5, [1, 0.2, 0]), feet(108, 5, [1, 0.2, 0])], arm: fk(-92, -86),
    gear: (G) => [...bareSide(G), ...zoom([188, 92], G.near.ankle, shortFoot(u))],
  }) },

  'grosszehe-heben': { pose: (u) => sit((t) => [
    ground(t), ...sideFoot(t, { big: 42 * u }), ...arrow(t, [35, -10], [30, 12], 0.3 + 0.7 * u),
  ], { a: 80 }) },

  'kleine-zehen-heben': { pose: (u) => sit((t) => [
    ground(t), ...sideFoot(t, { small: 62 * u }), ...arrow(t, [30, -6], [21, 17], 0.3 + 0.7 * u),
    // Die große Zehe drückt nach unten.
    ...arrow(t, [31, -41], [31, -28]),
  ], { a: 93, arm: to(118, 50, [-1, 0, 0.5], 11) }) },

  'zehen-spreizen': { pose: (u) => sit((t) => [
    ...topFoot(t, { spread: u * 1.25, dy: -1 }), ...arrow(t, [-24, 14], [-35, 17], 0.3 + 0.7 * u), ...arrow(t, [27, 8], [38, 8], 0.3 + 0.7 * u),
  ]) },

  'handtuch-greifen': { slow: 1.3, pose: (u) => {
    const curl = 55 * Math.sin(Math.PI * Math.min(1, u * 1.1)), pull = 14 * u;
    return sit((t) => {
      const fold = (x, h) => `M${n1(x - 5)} -26Q${n1(x)} ${n1(-26 + h * 2)} ${n1(x + 5)} -26Z`;
      return [
        t.fill(`M${n1(-4 - pull)} -30L38 -30L38 -23L${n1(-4 - pull)} -23Z`, TOWEL),
        ...[0, 1, 2].map((i) => t.fill(fold(2 - i * 9 - pull * 0.4, 1 + 6 * u * (1 - i * 0.2)), TOWEL)),
        ...[10, 22, 34].map((x) => t.line(`M${n1(x - pull)} -29L${n1(x - pull)} -24`, WOOD, 2)),
        ...sideFoot(t, { curl, big: curl * 0.1, small: curl * 0.1 }),
        ...arrow(t, [20, -38], [-10, -38]),
      ];
    }, {}, (G) => [[9, [bar([G.near.ankle[0] - 2 - pull, 1], [G.near.ankle[0] + 34 - pull, 1], 3, TOWEL, 0.3)]]]);
  } },

  'handtuch-wischen': { slow: 1.3, pose: (u) => {
    const yaw = lerp(-28, 34, u);
    return sitPlan(yaw,
      (G) => [plane(toeOf(G.near, yaw)[0] - 14, toeOf(G.near, yaw)[0] + 14, BASE + 1, 1), (pr) => {
        const [x, y] = pr(toeOf(G.near, yaw));
        return [path(`${poly([x - 15, y - 3], [x + 13, y - 5], [x + 16, y + 6], [x - 13, y + 8])}Z`, TOWEL, RIM, 0.8),
          stroke(`${poly([x - 9, y - 2], [x - 7, y + 6])}${poly([x + 7, y - 3], [x + 9, y + 5])}`, WOOD, 1)];
      }],
      (t) => {
        const c = turn([0, 16], HEEL, -yaw); // yaw > 0 = nach außen = rechts in der Nahaufnahme
        return [
          t.fill(`M${xy([c[0] - 22, c[1] - 16])}L${xy([c[0] + 22, c[1] - 16])}L${xy([c[0] + 22, c[1] + 12])}L${xy([c[0] - 22, c[1] + 12])}Z`, TOWEL),
          t.line(`${poly([c[0] - 18, c[1] - 14], [c[0] - 18, c[1] + 10])}${poly([c[0] + 18, c[1] - 14], [c[0] + 18, c[1] + 10])}`, WOOD, 1.6),
          ...topFoot(t, { yaw: -yaw, curl: 0.2 }),
          t.dot(HEEL, 3, RIM),
          ...arrow(t, [-6, 39], [18, 36]),
        ];
      });
  } },

  'murmeln-aufheben': { slow: 1.4, pose: (u) => {
    // Zur Murmel drehen, greifen, hinüberschwenken, in die Schale legen.
    const yaw = tween(Math.min(1, Math.max(0, (u - 0.2) / 0.6)), -24, 30);
    const curl = Math.min(1, u / 0.18) * (1 - Math.max(0, (u - 0.85) / 0.15));
    const marble = (x, z) => disc([x, BASE + 2, z], 3.2, '#3f7f9a');
    return sitPlan(yaw,
      (G) => {
        const bowl = toeOf(G.near, 30);
        return [marble(G.near.ankle[0] - 20, 52), marble(G.near.ankle[0] - 25, 44),
          (pr) => { const [x, y] = pr(bowl); return [path(circleD([n1(x), n1(y + 3)], 11), INK, RIM, 1.4), path(circleD([n1(x), n1(y + 3)], 7), WOOD)]; }];
      },
      (t) => {
        const bowl = turn([0, 27], HEEL, -30), held = turn([-2, 26 - curl * 6], HEEL, -yaw);
        return [
          t.dot(bowl, 12, '#8a5436'), t.dot(bowl, 8, INK),
          t.dot([-31, 16], 4.6, '#3f7f9a'), t.dot([-34, 2], 4.6, '#c4552a'),
          ...topFoot(t, { yaw: -yaw, curl, dy: -2 }),
          t.dot(held, 5, '#3f7f9a'),
          ...arrow(t, [-16, 38], [8, 41]),
        ];
      },
      (G) => [disc(add(toeOf(G.near, yaw), [0, 1, 3]), 3.2, '#3f7f9a')]);
  } },

  fussraupe: { slow: 1.6, tip: 'foot', pose: (u) => {
    // Drei Raupenschritte: Zehen strecken, krallen, Fuß nachziehen.
    const x = 140 + 20 * u, wave = Math.abs(Math.sin(3 * Math.PI * u));
    return sit((t) => [
      ...[-30, -18, -6, 6, 18, 30].map((m) => t.line(`M${m} -23L${m} -28`, CREAM, 1.2, 0.6)),
      ground(t),
      ...sideFoot(t, { curl: 60 * wave, arch: 2 + 7 * wave, dx: -7 + 9 * u }),
      ...arrow(t, [-14, -37], [14, -37]),
    ], { leg: [feet(x), feet(140)] });
  } },

  'fersenheben-ball': { tip: 'head', hot: 'calves', pose: (u) => {
    const phi = 36 * u, ankle = onBall(123, 0, phi);
    return {
      hip: [ankle[0], ankle[1] + 77], a: 89, leg: to(ankle[0], ankle[1], [1, 0.2, 0]), foot: -phi, arm: to(143, 101 + ankle[1] - 5, [0, -1, 0.5], 11),
      back: chair(143, 164, 58, 145),
      gear: (G) => [...bareSide(G), [8, [disc([G.near.ankle[0] - 6, G.near.ankle[1] - 2, 0], 4.5, '#c4552a')]], ...zoom([196, 104], G.near.ankle, (t) => {
        const y = 15 * u;
        const leg = (s) => [
          // Wade mit Bauch, schmale Fessel, runde Ferse
          ...t.skin(`M${s * 24} 36C${s * 33} 22 ${s * 27} 8 ${s * 18} ${n1(-4 + y)}C${s * 17} ${n1(-9 + y)} ${s * 25} ${n1(-15 + y)} ${s * 23} ${n1(-23 + y)}C${s * 21} ${n1(-32 + y)} ${s * 7} ${n1(-32 + y)} ${s * 6} ${n1(-23 + y)}C${s * 4} ${n1(-15 + y)} ${s * 10} ${n1(-9 + y)} ${s * 10} ${n1(-4 + y)}C${s * 8} 8 ${s * 2} 20 ${s * 7} 36Z`),
          t.line(`M${s * 17} 14Q${s * 15} 4 ${s * 14} ${n1(-12 + y)}`, MID, 1.8),
          t.line(`M${s * 25} 24Q${s * 17} 14 ${s * 17} 14Q${s * 12} 16 ${s * 8} 27`, MID, 1.4),
          t.line(`M${s * 8} ${n1(-24 + y)}Q${s * 14} ${n1(-30 + y)} ${s * 21} ${n1(-24 + y)}`, RIM, 1.3, 0.8),
          // Vorfuß mit Zehen bleibt am Boden
          ...t.skin(`M${s * 6} -34C${s * 8} -25 ${s * 28} -25 ${s * 30} -34Z`, '#74391f'),
          ...[27, 31.5, 35.5].map((x, i) => t.dot([s * x, -32 - i * 0.5], 2.8 - i * 0.4, SKIN)),
                ];
        return [ground(t, -35), ...leg(-1), ...leg(1), t.dot([0, -22 + y], 8, '#c4552a'),
          t.line(`M-6 ${n1(-19 + y)}Q0 ${n1(-15 + y)} 6 ${n1(-19 + y)}`, CREAM, 1.4, 0.7),
          ...arrow(t, [-37, -22], [-37, 2], 0.3 + 0.7 * u)];
      })],
    };
  } },

  'stufe-langsam-absenken': { down: true, slow: 1.8, tip: 'hip', hot: 'calves', pose: (u) => {
    const phi = lerp(34, -20, u), ankle = onBall(123, 26, phi);
    // Oben löst sich das ferne Bein, dann senkt nur das nahe ab.
    const off = Math.min(1, u / 0.2);
    const free = lerp(onBall(123, 26, phi), [ankle[0] - 24, ankle[1] + 16], off);
    return {
      hip: [ankle[0] - 2, ankle[1] + 76.5], a: 88, leg: [to(ankle[0], ankle[1], [1, 0.2, 0]), to(free[0], free[1], [1, 0, 0])],
      foot: [-phi, lerp(-phi, -55, off)], arm: to(142, 117, [0, -1, 0.5], 11),
      back: [...step(117, 168, 26), bar([150, 26], [150, 117], 4), bar([136, 117], [166, 117], 4, METAL)],
      gear: (G) => [...bareSide(G), ...zoom([208, 92], G.near.ankle, (t) => [
        t.fill('M10 -23L40 -23L32 -34L10 -34Z', WOOD), t.line('M10 -34L10 -23L40 -23', METAL, 2.6),
        t.line('M-36 -23L8 -23', CREAM, 1, 0.5),
        ...sideFoot(t, { heel: lerp(30, -17, u), arch: 5 }),
        ...arrow(t, [-37, 6], [-37, -20]),
      ])],
    };
  } },

  zehengang: { loop: 1.5, main: 0, hot: 'calves', pose: (u) => walk(u, false) },
  fersengang: { loop: 1.5, main: 0, hot: 'legs', pose: (u) => walk(u, true) },

  einbeinstand: { hold: true, hot: 'calves glutes', tip: 'hip', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120 + 5 * u, 81], a: 90,
    leg: [to(11, 5, [0.15, 0, 1], 0), to(lerp(11, 16, u), lerp(5, 38, u), [0.1, 0, 1], lerp(0, -4, u))],
    arm: to(lerp(17, 38, u), lerp(78, 108, u), [0, -1, -0.3], 0),
    // Jeder nackte Fuß liegt knapp vor seinem Bein, sonst kommt beim Anheben der Schuh durch.
    gear: (G) => [...G.sides.map((L) => [Math.max(6, (L.hp[2] + L.knee[2] + L.ankle[2]) / 3 - 1.9), [frontBare(L)]]), ...zoom([206, 90], G.sides[0].ankle, shortFoot(1))],
  }) },

  'einbeinstand-tippen': { loop: 7, main: 0.5, hot: 'calves glutes', tip: 'foot', pose: (u) => {
    const mid = [10, 9, 3], p = tween(u, mid, [6, 5, 33], mid, [34, 5, 4], mid, [18, 5, -27], mid);
    return {
      view: 'front', tilt: 0.42, hip: [117, 79 + BASE], a: 90,
      leg: [to(p[0], p[1] + BASE, [0.2, 0, 1], p[2]), to(8, 5 + BASE, [0.15, 0, 1], 0)],
      arm: to(46, 102 + BASE, [0, -1, -0.3], 0),
      back: [floorAt(52, 188, BASE, -44, 54), ...[[126, 33], [154, 4], [138, -27]].map(([x, z]) => disc([x, BASE, z], 4.5, '#c4552a'))],
      gear: (G) => [[55, [frontBare(G.sides[0])]], [6, [frontBare(G.sides[1])]]],
    };
  } },

  'fuss-band-einwaerts': { tip: 'head', pose: (u) => {
    const yaw = lerp(38, -30, u);
    const post = [196, BASE + 6, 46];
    return sitPlan(yaw,
      () => [bar([post[0], BASE, post[2]], [post[0], BASE + 26, post[2]], 6, METAL)],
      (t) => {
        const hook = turn([0, 8], HEEL, -yaw);
        return [
          t.line(poly([40, 6], [33, 6]), METAL, 7), t.line(poly([36, 6], hook), '#c4552a', 4.5),
          ...topFoot(t, { yaw: -yaw }),
          t.line(capsule(turn([-13, 7], HEEL, -yaw), turn([18, 4], HEEL, -yaw), 3, 3), '#c4552a', 2.4),
          t.fill(capsule(turn([-13, 7], HEEL, -yaw), turn([18, 4], HEEL, -yaw), 2.6, 2.6), '#c4552a'),
          t.dot(HEEL, 3, RIM),
          ...arrow(t, [12, 37], [-14, 37]),
        ];
      },
      (G) => [bar(lerp(G.near.ankle, toeOf(G.near, yaw), 0.75), [post[0], BASE + 6, post[2]], 2.4, '#c4552a'),
        bar(add(lerp(G.near.ankle, toeOf(G.near, yaw), 0.75), [-6, 0, 0]), add(lerp(G.near.ankle, toeOf(G.near, yaw), 0.75), [6, 0, 0]), 3.4, '#c4552a')]);
  } },

  'handtuch-dehnung-wade': { hold: true, hot: 'calves', tip: 'head', pose: (u) => {
    const foot = lerp(62, 108, u);
    return {
      hip: [80, 9], a: lerp(88, 100, u), leg: fk(0, 0), foot, arm: to(lerp(112, 101, u), lerp(34, 36, u), [0, -1, 0.5], 9),
      back: [bar([40, 1], [200, 1], 4, '#6b2a12', 0.4)],
      gear: (G) => [...bareSide(G), ...[0, 1].map((i) => {
        const L = G.sides[0], ball = turn([12, -6], [0, 0], foot);
        return [20 - i, [bar(G.sides[i].hand, [L.ankle[0] + ball[0], L.ankle[1] + ball[1], L.ankle[2]], 2.6, TOWEL, 0.3)]];
      }), ...zoom([177, 82], G.near.ankle, (t) => {
        const A = [-4, -14], a = lerp(64, 104, u); // Fußrichtung am Sprunggelenk
        const at = (x, y) => turn([A[0] + x, A[1] + y], A, a);
        const d = `M${xy(at(-9, 7))}C${xy(at(-12, -2))} ${xy(at(-9, -9))} ${xy(at(0, -8))}C${xy(at(10, -5))} ${xy(at(18, -9))} ${xy(at(30, -8))}`
          + `C${xy(at(39, -7))} ${xy(at(39, 0))} ${xy(at(30, 0))}C${xy(at(20, 2))} ${xy(at(12, 7))} ${xy(at(6, 9))}Z`;
        return [ground(t, -27), ...t.skin(capsule([-42, -15], A, 11, 7.5)), ...t.skin(d),
          t.line(poly(at(22, -10), at(22, 4)), TOWEL, 6), t.line(poly(at(22, 4), [-40, 8]), TOWEL, 3),
          ...arrow(t, [8, 32], [-18, 30], 0.3 + 0.7 * u)];
      })],
    };
  } },
};
