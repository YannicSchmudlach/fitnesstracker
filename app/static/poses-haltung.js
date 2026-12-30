// Haltung: Nacken (Kinn-Rückzug, Druckübungen) und oberer Rücken (Schulterblätter, Y/T/W).
import {
  INK, MID, SKIN, RIM, CREAM, NECK, lerp, polar, bar, box, mat, plane, chair, wall, inward, feet, fk, n1, vec, to, path,
  shoulderOf, ON_MAT, seatedFront, seatedSide, seatFront,
} from './figure-kit.js';
import { zoom } from './poses-fuesse.js';

const headOf = (hip, a, b, n) => polar(shoulderOf([...hip, 0], a, b), n, NECK);
const quad = (over) => ({ hip: [95, 46], a: 10, leg: fk(-90, -180), foot: 180, back: [mat()], ...over });
const hands = (x) => to(x, 4, [-1, 0.1, 0.3], 10);
// Flache Hand am Kopf, die Figur selbst hat nur Fäuste.
const palm = (x, y) => (pr) => {
  const [px, py] = pr([x, y, 12]);
  return [path(`M${px - 2.6} ${py + 7}V${py - 4}Q${px - 2.6} ${py - 8} ${px} ${py - 8}Q${px + 2.6} ${py - 8} ${px + 2.6} ${py - 4}V${py + 7}Z`, SKIN, INK, 0.7)];
};
// Zwei Pfeile gegeneinander: der Kopf drückt, die Hand hält dagegen.
const press = (x, y, left, right) => [inward([x - left - 14, y], [x - left, y]), inward([x + right + 14, y], [x + right, y])];

// Y/T/W schräg von der Seite, damit man den Vierfüßlerstand erkennt. Wohin der Arm zeigt, sieht man nur von oben:
// Die Lupe zeigt dort den Buchstaben, der gehobene Arm ist hell, der andere nur angedeutet.
const UPPER_FLOOR = 12;
const raise = (upper, fore, letter) => (u) => {
  const down = [0, -1, 0];
  const arm = (side) => `M${side * 11} 4${letter.map(([x, y]) => `L${side * x} ${y}`).join('')}`;
  return {
    hip: [95, 46 + UPPER_FLOOR], a: 6, n: 4, leg: fk(-90, -180), foot: 180, tilt: 0.4, skew: -0.6, back: [plane(20, 210, UPPER_FLOOR, 30)],
    arm: [vec(lerp(down, upper, u), lerp(down, fore, u)), to(141, 4 + UPPER_FLOOR, [-1, 0.1, 0.3], 10)],
    gear: () => zoom([84, 134], shoulderOf([95, 46 + UPPER_FLOOR, 0], 6), (t) => [
      t.line(arm(-1), SKIN, 8, 0.6), ...t.skin('M-13 7L13 7L9 -32L-9 -32Z', MID), t.line(arm(1), CREAM, 8),
      ...letter.map((p) => t.dot(p, 4, CREAM)), t.dot([0, 17], 10, RIM), t.dot([0, 17], 9, INK),
    ], 38),
  };
};

// Lupe für das Kopfheben: erst nickt das Kinn (Drehung), dann löst sich der Kopf ein kleines Stück von der Matte.
const headLift = (u) => (t) => {
  const r = (-14 * Math.min(1, u * 2) * Math.PI) / 180, up = 9 * Math.max(0, u * 2 - 1);
  const put = (d) => d.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${n1(x * Math.cos(r) - y * Math.sin(r))} ${n1(x * Math.sin(r) + y * Math.cos(r) + up)}`);
  return [
    t.line('M-42 -21L42 -21', '#7a3014', 5), t.line(`M4 ${n1(up - 4)}L30 -9`, SKIN, 15), t.line('M26 -8L46 -8', MID, 21),
    ...t.skin(put('M-28 0C-28 12 -20 16 -10 16L-5 16L0 22L3 16L8 17L13 15L14 8L10 2L10 -12C2 -16 -6 -16 -12 -16C-22 -15 -28 -8 -28 0Z')),
    ...t.skin(put('M-28 0C-28 12 -20 17 -13 16L-10 7L-2 4L4 -14C-2 -17 -8 -17 -12 -16C-22 -15 -28 -8 -28 0Z'), '#4d2b1d'),
    t.line(put('M-6 12L-1 11'), INK, 1.6),
    t.line('M29 31L29 17M25 21L29 17L33 21M-35 -14L-35 2M-39 -2L-35 2L-31 -2', CREAM, 2.2),
  ];
};

// Lupe für das Beckenkippen, Blick wie bei der Figur nach rechts: vom Hohlkreuz (u=0) zum flachen Rücken an der Wand
// oder zum runden Rücken im Sitzen (u=1).
const tiltLens = (u, back) => (t) => {
  const r = (lerp(-24, back ? 6 : 16, u) * Math.PI) / 180, bow = lerp(13, back ? 1 : -7, u);
  const put = (d) => d.replace(/(-?\d+) (-?\d+)/g, (_, x, y) => `${n1(x * Math.cos(r) - y * Math.sin(r))} ${n1(x * Math.sin(r) + y * Math.cos(r) - 20)}`);
  return [
    ...(back ? [t.line('M-22 -44L-22 44', '#7a4a30', 5)] : []),
    ...t.skin(put('M-13 9C-4 5 6 5 15 9C19 -1 13 -9 7 -10C3 -16 -4 -16 -7 -10C-15 -7 -17 1 -13 9Z'), CREAM),
    ...[0, 1, 2, 3, 4, 5].map((i) => t.dot([bow * Math.sin((Math.PI * (i + 0.6)) / 6) - 4, -6 + i * 9.4], 5, CREAM)),
    t.line('M29 -32L29 -14M25 -18L29 -14L33 -18', RIM, 2.4), // vorn hoch: so kippt das Becken nach hinten
  ];
};

export default {
  'kinn-rueckzug-wand': { slow: 2, hot: 'back', tip: 'hip', pose: (u) => {
    const n = lerp(70, 92, u), head = headOf([101, 82], 90, 90, n);
    return {
      hip: [101, 82], n, leg: to(105, 5, [1, 0.2, 0]), arm: fk(-88, -84), rest: [[90, 0], [1, 0]], back: wall(62, 90, 184),
      front: [inward([71, head[1] - 10], [71, head[1] + 16]), inward([head[0] + 36, head[1] - 5], [head[0] + 19, head[1] - 5])],
    };
  } },
  'kinn-rueckzug-vierfuessler': { slow: 2, hot: 'back', tip: 'hip', pose: (u) => {
    const n = lerp(-30, 10, u);
    return quad({ n, arm: hands(141), front: [inward([166, 74], [166, 92])] });
  } },
  'kinnnicken-bauchlage': { slow: 2, hot: 'back', tip: 'hip', pose: (u) => ({
    hip: [106, 12], a: 1, b: lerp(1, 6, u), n: lerp(15, 22, u), leg: fk(181, 181), foot: 191, rest: ON_MAT,
    arm: to(104, 5, [0, 1, 0.4], 13), back: [mat(24, 214), box(163, 2, 184, 7, CREAM)], front: [inward([170, 40], [170, 58])],
  }) },
  'kopfheben-rueckenlage': { slow: 2, hot: 'shoulders', tip: 'hip', pose: (u) => ({
    hip: [138, 12], a: 180, n: lerp(180, 162, u), leg: feet(188), arm: fk(-4, 0), rest: ON_MAT, back: [mat(40, 208)],
    gear: () => zoom([96, 128], [66, 26], headLift(u)),
  }) },
  stirndruck: { hold: true, hot: 'shoulders', tip: 'hip', pose: (u) => {
    const [x, y] = headOf([108, 45], 90, 90, 90);
    return seatedSide({
      arm: [to(lerp(134, x + 18, u), lerp(52, y + 8, u), [0.4, -1, 0.3]), fk(-80, -12)],
      front: u > 0.9 ? [palm(x + 16, y + 8), ...press(x, y + 8, 24, 24)] : [],
    });
  } },
  schlaefendruck: { hold: true, hot: 'shoulders', tip: 'hip', pose: (u) => {
    const [x, y] = headOf([120, 45], 90, 90, 90);
    return seatedFront({
      back: seatFront, arm: [to(lerp(22, 17, u), lerp(46, y + 4, u), [1, -0.5, 0.2], lerp(4, 8, u)), to(24, 45, [1, 0, -0.2], 4)],
      front: u > 0.9 ? [palm(x + 15, y + 4), ...press(x, y + 4, 22, 24)] : [],
    });
  } },
  'schulterblaetter-zusammen': { slow: 2, hot: 'back', tip: 'hip', pose: (u) => {
    const b = lerp(79, 96, u), s = shoulderOf([118, 82], 90, b);
    return {
      hip: [118, 82], a: 90, b, n: lerp(80, 90, u), leg: to(121, 5, [1, 0.2, 0]), skew: 0.55,
      arm: vec(lerp([0.15, -1, 0.1], [-0.75, -0.66, 0.15], u), lerp([0.4, -1, 0], [0.65, -0.75, 0], u)),
      front: [inward([s[0] - 14, s[1] - 2], [s[0] - 34, s[1] - 2]), inward([s[0] + 16, s[1] - 12], [s[0] + 36, s[1] - 12])],
    };
  } },
  'y-heben-vierfuessler': { slow: 2, hot: 'back shoulders', tip: 'hand', pose: raise([0.75, 0.15, 0.65], [0.75, 0.15, 0.65], [[31, 32]]) },
  't-heben-vierfuessler': { slow: 2, hot: 'back shoulders', tip: 'hand', pose: raise([0, 0.05, 1], [0, 0.05, 1], [[40, 4]]) },
  'w-heben-vierfuessler': { slow: 2, hot: 'back shoulders', tip: 'hand', pose: raise([-0.35, -0.1, 0.95], [0.95, 0.3, 0.1], [[27, -6], [35, 20]]) },
  'beckenkippen-wand': { slow: 2, hot: 'abs glutes', tip: 'hip', pose: (u) => ({
    hip: lerp([92, 78], [90, 77], u), a: lerp(76, 91, u), b: lerp(104, 89, u), n: 90, leg: feet(112, 5, [1, 0.3, 0]), arm: fk(-92, -86), back: wall(50, 74, 176),
    gear: () => zoom([172, 118], [94, 84], tiltLens(u, true)),
  }) },
  'beckenkippen-sitzen': { slow: 2, hot: 'abs back', tip: 'hip', pose: (u) => seatedSide({
    a: lerp(76, 104, u), b: lerp(100, 80, u), n: 90, arm: to(140, 50, [-0.6, -0.6, 0.3], 12), back: chair(84, 124, 37),
    gear: () => zoom([182, 126], [106, 52], tiltLens(u)),
  }) },
  fersenschieben: { alternate: true, slow: 2, hot: 'abs', tip: 'foot', pose: (u, side = 0) => {
    const slide = feet(lerp(182, 210, u)), bent = feet(182);
    return {
      hip: [134, 12], a: 180, n: 180, leg: side ? [bent, slide] : [slide, bent], arm: fk(-4, 0), rest: ON_MAT, tipFar: !!side,
      back: [mat(32, 224)], front: [inward([112, 52], [112, 34])],
    };
  } },
};
