// Faszienrolle. Quer liegende Rolle = Kreis, dessen Noppen sich mitdrehen; der Körper wandert doppelt so weit wie die Rolle.
import {
  METAL, RIM, WOOD, lerp, polar, ik, stroke, lineD, bar, disc, box, mat, plane, wall,
  feet, fk, vec, to, shoulderOf, ON_MAT,
} from './figure-kit.js';
import { sideBare } from './poses-fuesse.js';

const R = 9;
// Ohne eigenes `turn` dreht sich die Rolle so weit, wie sie gewandert ist.
const roll = (x, y = 10, turn = (-x / R) * 57.3) => [
  disc([x, y], R, WOOD),
  ...[0, 72, 144, 216, 288].map((k) => disc(polar([x, y], turn + k, 6), 1.3, RIM)),
  disc([x, y], 3, METAL),
];
// Längs liegende Rolle unter der Wirbelsäule.
const along = (x1, x2) => [
  box(x1, 1, x2, 19, WOOD),
  (pr) => [stroke([5, 10, 15].map((y) => lineD(pr([x1 + 4, y]), pr([x2 - 4, y]))).join(''), RIM, 0.9, 0.55)],
  disc([x1, 10], R, WOOD), disc([x2, 10], R, WOOD), disc([x2, 10], 3, METAL),
];

// Sitz mit den Händen hinten am Boden, das hintere Bein stellt den Fuß auf.
const sit = (hip, a, hand, rollX, over) => ({
  hip, a, n: a - 45, arm: to(hand, 4, [-1, 0.3, 0.2]), back: [mat(), ...roll(rollX)], ...over,
});

// Unterarmstütz bäuchlings: Ellbogen bleiben bei x=158 liegen, der Körper pendelt darüber.
const forearms = (u, rel, over) => {
  const off = lerp(-12, 12, u), h = Math.sqrt(27 * 27 - off * off);
  const sh = [158 + off, 5 + h], hip = [sh[0] - 45.8, 29];
  const a = (Math.asin((sh[1] - hip[1]) / 46) * 180) / Math.PI;
  return { hip, a, n: a + 14, arm: vec([-off, -h, 0], [1, 0, 0]), foot: -60, back: [mat(), ...roll(112 + off / 2 - 12 + rel)], ...over };
};

// Seitlage zum Betrachter (Ansicht von vorn): „nah“ ist die untere Körperseite, x der hinteren Seite ist gespiegelt.
const sideLying = (over) => ({ view: 'front', tilt: 0.12, ...over });

// Schräg von oben: der Boden liegt angehoben.
const FLOOR_TOP = 62;

export default {
  'rolle-wade': { slow: 2, hot: 'calves', tip: 'hip', pose: (u) => {
    const d = lerp(0, 26, u);
    return sit([70 + d, 18], lerp(134, 150, u), 40, 132 + d / 2, { leg: [fk(9, 9), feet(122)], foot: [100, 0] });
  } },
  'rolle-wade-ueberkreuz': { slow: 2, hot: 'calves arms', tip: 'hip', pose: (u) => {
    const d = lerp(0, 22, u), hip = [64 + d, 34];
    return sit(hip, lerp(153, 159, u), 33, 127 + d / 2, {
      n: 112, leg: [to(hip[0] + 63, 40, [0, 1, 0.3], -5), fk(-8, -8)], foot: [70, 95],
    });
  } },
  'rolle-beinrueckseite': { slow: 2, hot: 'legs', tip: 'hip', pose: (u) => {
    const d = lerp(0, 24, u);
    return sit([62 + d, 32], lerp(150, 158, u), 33, 90 + d / 2, { n: 108, leg: [fk(-13, -13), feet(130)], foot: [80, 0] });
  } },
  'rolle-oberschenkel-vorn': { slow: 2, hot: 'legs', tip: 'hip', pose: (u) =>
    forearms(u, 0, { leg: [fk(181, 178), fk(181, 178)] }) },
  'rolle-oberschenkel-vorn-einzeln': { slow: 2, hot: 'legs', tip: 'hip', pose: (u) =>
    forearms(u, 0, { skew: 0.45, tilt: 0.35, leg: [vec([0.8, -0.45, 0.4], [-1, -0.02, -0.22]), fk(181, 178)],
      back: [plane(30, 214, 0, 28), ...roll(100 + lerp(-12, 12, u) / 2)] }) },
  'rolle-oberschenkel-aussen': { slow: 2, hot: 'legs', tip: 'hip', pose: (u) => {
    const d = lerp(-10, 10, u), hip = [110 + d, 38], a = 8;
    const sh = [hip[0] + 47.6, 30];
    const elbow = 160;
    return sideLying({
      hip, a, n: 14,
      // unten Unterarmstütz, oben Hand vor der Brust am Boden
      arm: [vec([elbow - sh[0], -24, 4], [0.75, 0.05, 0.65]), to(120 - 147, 9, [-0.6, 0.6, 0.5], 7)],
      // unteres Bein auf der Rolle, oberes davor aufgestellt
      leg: [vec([-1, -0.13, 0], [-1, -0.02, 0]), to(120 - (hip[0] - 4), 6, [0.2, 1, 0.3], 24)],
      back: [mat(), ...roll(86 + d / 2)],
    });
  } },
  'rolle-oberschenkel-innen': { slow: 2, hot: 'legs', tip: 'hip', pose: (u) => {
    // Körper schiebt sich seitlich (in der Tiefe): das wird hier als Verschiebung im Bild gerechnet.
    const d = lerp(-7, 7, u), hip = [104 + 0.12 * d, FLOOR_TOP + 10 + 0.95 * d];
    const arm = (s) => vec([0.25 - 0.012 * d, -0.45 - 0.035 * d, 0.55], [1, 0, -0.15]);
    return {
      top: true, hip, a: 0, n: 0, tilt: 0.95, skew: 0.12, shadow: FLOOR_TOP, arm: [arm(1), arm(-1)],
      leg: [vec([0.05, -0.05, 1], [-1, -0.03, 0.12]), vec([-1, -0.08, 0.14])], foot: 180,
      back: [plane(14, 214, FLOOR_TOP, 60),
        bar([62, FLOOR_TOP + 6, 26 - d / 2], [128, FLOOR_TOP + 6, 26 - d / 2], 17, WOOD),
        bar([64, FLOOR_TOP + 10, 26 - d / 2 + lerp(-3, 3, u)], [126, FLOOR_TOP + 10, 26 - d / 2 + lerp(-3, 3, u)], 1.6, RIM),
        disc([128, FLOOR_TOP + 6, 26 - d / 2], 8.5, WOOD), disc([128, FLOOR_TOP + 6, 26 - d / 2], 3, METAL)],
    };
  } },
  'rolle-gesaess': { slow: 2, hot: 'glutes', tip: 'hip', pose: (u) => {
    const d = lerp(-7, 9, u), hip = [78 + d, 29];
    const [knee] = ik([hip[0], hip[1], -6], [124, 5, -6], 40, 38, [0, 1, 0]);
    return sit(hip, lerp(148, 154, u), 36, 78 + d / 2, {
      n: 100, skew: 0.5, tilt: 0.25,
      // vorderes Bein: Knöchel auf dem anderen Knie, das Knie fällt nach außen
      leg: [to(knee[0] - 3, knee[1] + 7, [-0.2, 0.25, 1], -8), feet(124)], foot: [-25, 0],
    });
  } },
  'rolle-oberer-ruecken': { slow: 2, hot: 'back', tip: 'hip', pose: (u) => {
    const d = lerp(0, 22, u), hip = [118 + d, 27], a = 171, n = 160;
    const head = polar(shoulderOf([...hip, 0], a), n, 17);
    return { rest: ON_MAT, hip, a, n, leg: feet(178), arm: to(head[0] - 1, head[1] + 1, [0.4, 0.8, 1], 9), back: [mat(36, 212), ...roll(91 + d / 2)] };
  } },
  'rolle-lat': { slow: 2, hot: 'back', tip: 'chest', pose: (u) => {
    const d = lerp(-7, 7, u), hip = [86 + d, 20], a = 22;
    return sideLying({
      hip, a, n: 16,
      // unterer Arm liegt lang über den Kopf hinaus, die obere Hand stützt vorn
      arm: [vec([1, -0.22, 0], [1, -0.08, 0]), to(120 - 143, 9, [-0.3, 0.8, 0.6], 10)],
      leg: [vec([-1, -0.12, 0], [-1, -0.03, 0]), to(120 - (hip[0] - 14), 6, [0.2, 1, 0.3], 22)],
      back: [mat(), ...roll(122 + d / 2)],
    });
  } },
  'rolle-fusssohle': { slow: 2, hot: '', tip: 'foot', pose: (u) => {
    const x = lerp(115, 135, u);
    return {
      hip: [106, 82], a: 87, leg: [to(x, 24, [1, 0.6, 0]), feet(104, 5, [1, 0, 0])], foot: 0,
      arm: [to(155, 120, [-0.3, -1, 0.3]), to(110, 76, [-1, 0, 0])],
      back: [mat(70, 156), ...wall(157, 172), ...roll((x + 6) / 2 + 66)],
      gear: (G) => [[7, [sideBare(G.near, false), disc([G.near.ankle[0] + 3, G.near.ankle[1] - 5, G.near.ankle[2]], 3, RIM)]], [-5, [sideBare(G.far, true)]]],
    };
  } },
  'rolle-vorschieben': { slow: 2, down: true, hot: 'back shoulders', tip: 'hand', pose: (u) => {
    // Becken bleibt hinten, die Brust sinkt; die Rolle wandert vom Handgelenk zur Mitte der Unterarme.
    const thigh = lerp(90, 112, u), hip = polar([92, 6], thigh, 40).slice(0, 2), a = lerp(22, -6, u);
    return {
      hip, a, n: lerp(6, -16, u), leg: fk(thigh + 180, 180), foot: 180,
      arm: to(lerp(142, 170, u), 23, [0, -1, 0.3], 8), back: [mat(36, 200), ...roll(lerp(142, 158, u))],
    };
  } },
  'rolle-wand': { slow: 2, hot: 'shoulders back', tip: 'hand', pose: (u) => {
    const y = lerp(136, 164, u);
    return {
      hip: [lerp(102, 110, u), 81], a: lerp(82, 72, u), leg: [feet(114, 5, [1, 0, 0]), feet(88, 5, [1, 0, 0])],
      arm: to(lerp(143, 146, u), lerp(140, 168, u), [0.1, -1, 0.2], 10),
      back: [...wall(162, 180, 190), ...roll(153, y, y * 6.4)],
    };
  } },
  'rolle-brust-oeffnen': { hold: true, hot: 'chest shoulders', tip: 'hand', pose: (u) => {
    const arm = vec([lerp(1, 0.05, u), 0, lerp(0.3, 1, u)], [lerp(1, -0.15, u), -0.05, lerp(0.1, 1, u)]);
    const y = FLOOR_TOP + 16, thigh = [0.75, 0.6, 0.12], shin = [0.55, -0.83, 0];
    return {
      hip: [128, y], a: 180, n: 180, tilt: 0.95, skew: 0.15, rest: [[0, FLOOR_TOP], [0, 1]], arm, leg: vec(thigh, shin),
      back: [plane(14, 214, FLOOR_TOP, 62), bar([40, FLOOR_TOP + 8, 0], [144, FLOOR_TOP + 8, 0], 19, WOOD),
        bar([42, FLOOR_TOP + 12, 0], [142, FLOOR_TOP + 12, 0], 1.6, RIM), disc([40, FLOOR_TOP + 8, 0], 9.5, WOOD), disc([40, FLOOR_TOP + 8, 0], 3, METAL)],
    };
  } },
  'rolle-dead-bug': { slow: 2, alternate: true, hot: 'abs', tip: 'foot', pose: (u, side) => {
    const reach = fk(lerp(90, 172, u), lerp(90, 178, u)), up = fk(90, 90);
    const long = fk(lerp(96, 14, u), lerp(0, 8, u)), table = fk(96, 0);
    return {
      rest: [[0, 20], [0, 1]], hip: [128, 29], a: 180, n: 180, foot: 80, tilt: 0.15, skew: 0.35,
      arm: side ? [up, reach] : [reach, up], leg: side ? [long, table] : [table, long],
      back: [mat(30, 214), ...along(54, 138)],
    };
  } },
  'rolle-bruecke': { slow: 2, hot: 'glutes legs', tip: 'hip', pose: (u) => {
    const lift = lerp(0, 35, u), hip = polar([80, 13], lift, 46).slice(0, 2);
    return {
      rest: ON_MAT, hip, a: 180 + lift, n: 180, leg: to(172, 24, [0, 1, 0]), foot: 0,
      arm: to(124, 5, [0, 1, 0.4], 12), back: [mat(36, 196), ...roll(172)],
    };
  } },
};
