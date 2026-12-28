// Ganzkörper: Kettlebell, Medizinball, Seile, Schlitten, Ausdauer, Tragen und olympisches Heben.
import {
  METAL, PAD, lerp, add, polar, stroke, lineD, bar, disc, box, mat, wall, feet, fk, vec, to, tween,
  kettlebell, ball, shoulderOf,
} from './figure-kit.js';

const kb = (h, angle, z = h[2] + 2) => [z, kettlebell(h, angle)];
const sh = (hip, a) => shoulderOf([...hip, 0], a);
// Beide Hände am selben Griff, gestreckte Arme im Winkel ang von der Schulter aus.
const grip = (hip, a, ang, len = 50, z = 3) => to(...polar(sh(hip, a), ang, len).slice(0, 2), [-0.3, -1, 0.3], z);
// Gang auf der Stelle, p = Phase eines Beins: erste Hälfte gleitet der Standfuß von front nach back, zweite Hälfte schwingt er vor.
const step = (p, front, back, lift) => {
  const q = (p % 1) * 2;
  return q < 1 ? feet(lerp(front, back, q), 5, [1, 0.3, 0])
    : feet(lerp(back, front, (1 - Math.cos(Math.PI * (q - 1))) / 2), 5 + lift * Math.sin(Math.PI * (q - 1)), [1, 0.3, 0]);
};
const gait = (u, front, back, lift) => [step(u, front, back, lift), step(u + 0.5, front, back, lift)];
const bob = (u, y) => y + 1.2 * Math.sin(u * 2 * Math.PI) ** 2;
const wave = (u) => Math.sin(u * 2 * Math.PI);

// Stellung für Kettlebell-Schwünge: u=0 Hüftbeuge mit Gewicht zwischen den Beinen, u=1 Stand.
const hinge = (u) => ({ hip: lerp([96, 68], [118, 82.5], u), a: lerp(28, 92, u), leg: feet(118, 5, [1, 0.3, 0]) });

// Seil vom Griff zum Ankerpunkt; die Welle läuft mit wachsender phase zum Anker.
const rope = (h, phase, color = '#8a6a4a', rim = 0.7) => (pr) => {
  const pts = [...Array(31)].map((_, i) => {
    const t = i / 30, y = 3 + (h[1] - 3) * (1 - t) ** 2 + 24 * Math.sin(Math.PI * t) * Math.sin(phase - 3.5 * Math.PI * t);
    return pr([lerp(h[0], 222, t), Math.max(2.5, y), h[2] * (1 - t)]);
  });
  return [stroke(lineD(...pts), '#ff8a2a', 5, rim), stroke(lineD(...pts), color, 3.4)];
};
// shift: Versatz des fernen Arms, 0 = beidarmig, PI = im Wechsel.
const ropes = (u, shift) => {
  const phase = u * 2 * Math.PI, hand = (p) => to(137, 94 + 24 * Math.sin(p), [-0.6, -1, 0.3], 11);
  return {
    hip: [88, 66], a: 68, n: 80, leg: feet(100, 5, [1, 0.4, 0]), skew: 0.55, tilt: 0.25, arm: [hand(phase), hand(phase + shift)],
    gear: ({ near, far }) => [[near.hand[2] - 0.5, [rope(near.hand, phase)]], [far.hand[2] - 0.5, [rope(far.hand, phase + shift, '#4a3526', 0.35)]],
      [-90, [bar([222, 0], [222, 16], 7)]]],
  };
};

const sled = (x) => [box(x, 3, x + 40, 14, PAD), bar([x - 4, 2], [x + 46, 2], 4, METAL), disc([x + 20, 24], 11), disc([x + 20, 24], 3, METAL)];

// Langhantel: Hände halten die Stange (Scheiben von der Seite). z = halbe Griffweite.
const lift = (hip, a, hand, leg, pole = [-0.2, -1, 0.3], z = 12, foot = 0) => ({ hip, a, leg, foot, arm: to(hand[0], hand[1], pole, z), hold: 'plate' });
const two = (x1, x2, y1 = 5, y2 = 5) => [feet(x1, y1, [1, 0.3, 0]), feet(x2, y2, [1, 0.2, 0])];
const RACK = [1, -0.35, 0.5];

export default {
  'kettlebell-swings': { hot: 'glutes legs back', pose: (u) => {
    const H = hinge(u), ang = lerp(-128, -2, u);
    return { ...H, arm: grip(H.hip, H.a, ang), gear: ({ both }) => [kb(both, ang, 20)] };
  } },
  'kettlebell-swings-einarmig': { hot: 'glutes shoulders abs', pose: (u) => {
    const H = hinge(u), ang = lerp(-128, -2, u), free = lerp(-60, -112, u);
    return { ...H, skew: 0.6, arm: [grip(H.hip, H.a, ang, 50, 4), vec([Math.cos(free / 57.3), Math.sin(free / 57.3), 0.75])], gear: ({ near }) => [kb(near.hand, ang, 20)] };
  } },
  'kettlebell-clean': { hot: 'glutes back arms', tip: 'hand', pose: (u) => {
    const P = tween(u,
      { hip: [96, 68], a: 28, hx: 108, hy: 57, ang: -125, f: -70 },
      { hip: [116, 82], a: 91, hx: 134, hy: 98, ang: -100, f: -105 },
      { hip: [116, 82], a: 91, hx: 128, hy: 118, ang: -140, f: -95 });
    return {
      hip: P.hip, a: P.a, leg: feet(118, 5, [1, 0.3, 0]), skew: 0.45,
      arm: [to(P.hx, P.hy, [-0.1, -1, 0.1], 7), fk(P.f, P.f + 15)], gear: ({ near }) => [kb(near.hand, P.ang, 20)],
    };
  } },
  'kettlebell-snatch': { hot: 'shoulders glutes back', tip: 'hand', pose: (u) => {
    const P = tween(u,
      { hip: [96, 68], a: 28, hx: 108, hy: 57, ang: -125, f: -70 },
      { hip: [116, 82], a: 92, hx: 138, hy: 138, ang: -40, f: -130 },
      { hip: [117, 82.5], a: 91, hx: 120, hy: 178.5, ang: 205, f: -135 });
    return {
      hip: P.hip, a: P.a, leg: feet(118, 5, [1, 0.3, 0]), skew: 0.45,
      arm: [to(P.hx, P.hy, [-0.2, -0.6, 0.8], 7), fk(P.f, P.f + 15)], gear: ({ near }) => [kb(near.hand, P.ang, 20)],
    };
  } },
  'turkish-get-up': { slow: 2.2, hot: 'shoulders abs', tip: 'hand', pose: (u) => {
    // Rückenlage -> Ellbogen -> Hand -> Brücke -> Halbkniestand -> Stand; der beladene Arm bleibt senkrecht.
    const P = tween(u,
      { hip: [112, 11], a: 180, n: 180, fx: 144, fy: 5, bx: 188, by: 8, kx: 0, ky: 1, hx: 66, hy: 4, hz: 26 },
      { hip: [112, 11], a: 148, n: 125, fx: 144, fy: 5, bx: 188, by: 8, kx: 0, ky: 1, hx: 77, hy: 6, hz: 20 },
      { hip: [112, 13], a: 122, n: 100, fx: 144, fy: 5, bx: 188, by: 8, kx: 0, ky: 1, hx: 78, hy: 5, hz: 18 },
      { hip: [114, 30], a: 150, n: 105, fx: 144, fy: 5, bx: 170, by: 5, kx: 0, ky: 1, hx: 78, hy: 5, hz: 18 },
      { hip: [112, 41], a: 104, n: 91, fx: 145, fy: 5, bx: 121, by: 14, kx: 0.3, ky: -0.4, hx: 98, hy: 40, hz: 16 },
      { hip: [108, 46], a: 90, n: 90, fx: 146, fy: 5, bx: 72, by: 7, kx: 0.6, ky: -1, hx: 100, hy: 46, hz: 14 },
      { hip: [119, 82.5], a: 91, n: 90, fx: 123, fy: 5, bx: 116, by: 5, kx: 1, ky: 0.2, hx: 116, hy: 79, hz: 13 });
    const s = sh(P.hip, P.a);
    return {
      hip: P.hip, a: P.a, n: P.n, skew: 0.45, tilt: 0.2, leg: [feet(P.fx, P.fy, [0.3, 1, 0]), feet(P.bx, P.by, [P.kx, P.ky, 0])],
      arm: [to(s[0] + 1, s[1] + 50.5, [1, 0, 0.2], 9), to(P.hx, P.hy, [-1, 0.1, 0.5], P.hz)], back: [mat(30, 214)],
      gear: ({ near }) => [kb(near.hand, -115, 20)],
    };
  } },
  'kettlebell-halo': { loop: 2.4, main: 0.2, hot: 'shoulders abs', pose: (u) => {
    // Einmal um den Kopf: vorn vor dem Gesicht, hinten hinter dem Kopf (Zeichenebene wechselt mit).
    const t = u * 2 * Math.PI, x = 23 * Math.sin(t), y = 138 - 20 * Math.cos(t), z = 17 * Math.cos(t);
    const pole = (s) => [s, -0.35, 0.6];
    return {
      view: 'front', tilt: 0.12, hip: [120, 82], leg: to(14, 5, [0.2, 0, 1], 0),
      arm: [to(x + 5, y, pole(1), z), to(5 - x, y, pole(1), z)], gear: ({ both }) => [kb(add(both, [0, -2, 0]), 90, z < 0 ? -0.5 : 30)],
    };
  } },
  'kettlebell-windmill': { down: true, hot: 'abs shoulders', tip: 'chest', pose: (u) => {
    const a = lerp(90, 24, u), hip = lerp([120, 80], [104, 74], u);
    return {
      view: 'front', tilt: 0.1, hip, a, n: lerp(90, 45, u), leg: [to(30, 5, [0.2, 0, 1], 0), to(30, 5, [0.2, 0, 1], 0)],
      arm: [vec([lerp(0.2, 0, u), -1, 0.15], [lerp(0, -0.05, u), -1, 0.25]), vec([0, 1, 0])],
      gear: ({ far }) => [kb(far.hand, -80, 20)],
    };
  } },
  'kettlebell-thruster': { hot: 'legs shoulders glutes', pose: (u) => {
    const P = tween(u,
      { hip: [97, 49], a: 72, dx: 12, dy: -5, ang: -130 },
      { hip: [118, 82.5], a: 90, dx: 12, dy: -5, ang: -130 },
      { hip: [118, 82.5], a: 91, dx: 3, dy: 50.5, ang: 200 });
    const s = sh(P.hip, P.a);
    return {
      hip: P.hip, a: P.a, leg: feet(119, 5, [1, 0.3, 0]), skew: 0.6,
      arm: to(s[0] + P.dx, s[1] + P.dy, [0.2, -1, 0.35], 10), gear: ({ near, far }) => [kb(far.hand, P.ang), kb(near.hand, P.ang, 20)],
    };
  } },
  'kettlebell-press-halbkniend': { hot: 'shoulders arms abs', pose: (u) => {
    const hip = [108, 46], s = sh(hip, 90);
    return {
      hip, a: 90, leg: [feet(70, 7, [0.6, -1, 0]), feet(147, 5, [0.3, 1, 0])], foot: [-70, 0], skew: 0.45,
      arm: [to(s[0] + lerp(13, 3, u), s[1] + lerp(-3, 50.5, u), [0.3, -1, 0.5], 11), fk(-95, -35)],
      back: [mat(52, 180)], gear: ({ near }) => [kb(near.hand, lerp(-135, -160, u), 20)],
    };
  } },
  'medizinball-slams': { hot: 'abs back shoulders', pose: (u) => {
    const P = tween(u,
      { hip: [112, 85], a: 93, x: 112, y: 179, ay: 8, ankx: 118 },
      { hip: [108, 76], a: 62, x: 172, y: 110, ay: 5, ankx: 118 },
      { hip: [96, 58], a: 30, x: 147, y: 33, ay: 5, ankx: 118 });
    return {
      hip: P.hip, a: P.a, leg: feet(P.ankx, P.ay, [1, 0.3, 0]), foot: -(P.ay - 5) * 10, skew: 0.5,
      arm: to(P.x, P.y, [-0.2, -0.5, 1], 11), gear: ({ both }) => [[6, ball(add(both, [3, lerp(3, -5, u), 0]), 12)]],
    };
  } },
  'wall-balls': { hot: 'legs glutes shoulders', tip: 'hand', pose: (u) => {
    const P = tween(u,
      { hip: [85, 49], a: 70, x: 122, y: 82, bx: 130, by: 90 },
      { hip: [104, 82], a: 90, x: 126, y: 138, bx: 136, by: 145 },
      { hip: [108, 83.5], a: 88, x: 134, y: 172, bx: 172, by: 188 });
    return {
      hip: P.hip, a: P.a, leg: feet(107, 5, [1, 0.3, 0]), skew: 0.45,
      arm: to(P.x, P.y, [0, -1, 0.5], 10), back: wall(188, 210, 194), gear: () => [[6, ball([P.bx, P.by, 0], 12)]],
    };
  } },
  'medizinball-rotationswurf': { hot: 'abs glutes shoulders', tip: 'hand', pose: (u) => {
    const x = lerp(99, 158, u), y = lerp(93, 122, u), fly = Math.max(0, u - 0.7) / 0.3;
    return {
      view: 'front', tilt: 0.12, twist: lerp(-30, 35, u), hip: [lerp(114, 126, u), 77], a: lerp(94, 86, u), n: 88,
      leg: [to(24, 5, [0.3, 0, 1], 0), to(24, lerp(5, 11, u), [lerp(0.2, -0.8, u), 0, 1], 0)],
      arm: [to(x + 8 - 120, y, [0.3, -1, 0.3], 16), to(120 - x + 8, y, [lerp(1, -0.2, u), -1, 0.3], 16)],
      back: wall(204, 228, 165), gear: () => [[30, ball([lerp(x, 191, fly), y + 4 * fly, 16], 11)]],
    };
  } },
  'battle-ropes': { loop: 0.8, main: 0.25, hot: 'shoulders arms abs', pose: (u) => ropes(u, 0) },
  'battle-ropes-wechsel': { loop: 0.8, main: 0.25, hot: 'arms shoulders abs', pose: (u) => ropes(u, Math.PI) },
  'schlitten-schieben': { loop: 1.3, main: 0.1, hot: 'legs glutes calves', tip: 'hip', pose: (u) => ({
    hip: [100, bob(u, 61)], a: 37, n: 45, leg: gait(u, 112, 50, 13),
    foot: [u, u + 0.5].map((p) => -22 * (1 - Math.cos(p * 2 * Math.PI - 0.3 * Math.PI))),
    arm: to(177, 88, [-0.5, -1, 0.3], 11),
    back: [...sled(172), bar([182, 12, -11], [178, 108, -11], 5, METAL)], // der nahe Holm liegt hinter der Hand
    gear: ({ near }) => [[near.hand[2] - 1, [bar([184, 12, 11], [178, 108, 11], 5, METAL)]]],
  }) },
  'schlitten-ziehen': { loop: 1.4, main: 0.15, hot: 'legs', tip: 'hip', pose: (u) => ({
    // Rückwärts: derselbe Gang in umgekehrter Zeit, der Standfuß gleitet nach vorn.
    hip: [84, bob(u, 64)], a: 104, n: 92, leg: gait(1 - u, 116, 80, 11),
    arm: to(122, 94, [-0.3, -1, 0.3], 4), back: sled(174),
    gear: ({ both }) => [[3, [bar(both, [182, 12, 0], 2.6, '#8a6a4a')]], [20, [disc(both, 4, PAD)]]],
  }) },
  burpees: { hot: 'legs chest abs', tip: 'hip', pose: (u) => {
    // Stütz -> Hüfte hoch -> Sprung ran -> Hocke -> Strecksprung.
    const plank = { hip: [135.3, 38.7], a: 20, n: 20, leg: to(62, 12, [1, 0.3, 0]), foot: -90, arm: to(177, 5, [-1, 0.2, 0.4], 11) };
    const pike = { hip: [128, 66], a: -8, n: 0, leg: to(70, 16, [1, 0.5, 0]), foot: -70, arm: to(177, 5, [-1, 0.2, 0.4], 11) };
    const hop = { hip: [132, 62], a: -4, n: 5, leg: to(100, 22, [1, 0.5, 0]), foot: -45, arm: to(177, 6, [-1, 0.2, 0.4], 11) };
    const crouch = { hip: [134, 34], a: 26, n: 38, leg: to(150, 5, [1, 0.5, 0]), foot: 0, arm: to(176, 8, [-1, 0.2, 0.4], 11) };
    const jump = { hip: [146, 101], a: 90, n: 90, leg: to(148, 24, [1, 0.3, 0]), foot: -40, arm: to(151, 196, [1, 0, 0.3], 11) };
    return { ...tween(u, plank, pike, hop, crouch, jump), back: [mat(36, 196)] };
  } },
  hampelmann: { climb: true, hot: 'calves shoulders legs', tip: 'hand', pose: (u) => {
    const t = lerp(-83, 72, u) / 57.3, hop = 9 * Math.sin(Math.PI * u);
    return {
      view: 'front', hip: [120, lerp(83, 79, u) + hop], leg: to(lerp(7, 34, u), 5 + hop, [0.2, 0, 1], 0),
      arm: vec([Math.cos(t), Math.sin(t), 0], [Math.cos(t + 0.1), Math.sin(t + 0.1), 0]),
    };
  } },
  seilspringen: { loop: 0.75, main: 0.5, hot: 'calves', tip: 'head', pose: (u) => {
    // u=0 Seil oben, 0.25 vorn, 0.5 unter den Füßen, 0.75 hinten. In der Luft, solange es unten ist.
    const t = u * 2 * Math.PI, air = 14 * Math.max(0, -2 * Math.cos(t) - 1), y = 83 + air;
    return {
      view: 'front', tilt: 0.15, hip: [120, y], leg: to(6, 5 + air, [0.2, 0, 1], 0), foot: 0,
      arm: to(37 + 2 * Math.sin(t), 101 + air / 2, [0.3, -1, -0.2], 4),
      gear: ({ near, far }) => {
        const top = 101 + 131 * Math.cos(t), z = 34 * Math.sin(t);
        return [[z > -1 ? 40 : -40, [(pr) => {
          const [a, b, c, d] = [near.hand, [186, top, z], [54, top, z], far.hand].map(pr);
          const path = `M${a.join(' ')}C${b.join(' ')} ${c.join(' ')} ${d.join(' ')}`;
          return [stroke(path, '#ff8a2a', 3.4, 0.8), stroke(path, '#f3ead9', 1.8)];
        }]], ...[near, far].map((L) => [L.hand[2] + 4, [bar(add(L.hand, [0, -5, 0]), add(L.hand, [0, 5, 0]), 4, METAL)]])];
      },
    };
  } },
  'high-knees': { loop: 0.7, main: 0.75, hot: 'legs abs calves', tip: 'foot', pose: (u) => {
    const leg = (p) => {
      const q = (p % 1) * 2, up = q < 1 ? 0 : Math.sin(Math.PI * (q - 1));
      const x = q < 1 ? lerp(124, 108, q) : lerp(108, 124, (1 - Math.cos(Math.PI * (q - 1))) / 2);
      return to(x + 22 * up, 5 + 44 * up, [1, 0.4, 0]);
    };
    const arm = (k) => fk(lerp(-125, -40, k), lerp(-40, 55, k)), k = 0.5 + 0.5 * wave(u);
    return { hip: [116, 80 + 2.5 * wave(u) ** 2], a: 88, leg: [leg(u), leg(u + 0.5)], foot: [-20, -20], arm: [arm(k), arm(1 - k)] };
  } },
  'farmers-walk': { loop: 1.2, main: 0.12, hot: 'arms back abs', tip: 'foot', pose: (u) => ({
    hip: [120, bob(u, 79)], a: 90, leg: gait(u, 139, 101, 12), skew: 0.75, arm: to(121, bob(u, 77), [-1, 0, 0.3], 14),
    gear: ({ near, far }) => [kb(far.hand, -90), kb(near.hand, -90, 20)],
  }) },
  'suitcase-carry': { loop: 1.3, main: 0.2, hot: 'abs arms', tip: 'foot', pose: (u) => {
    // Von vorn: Standfuß wandert nach hinten (Tiefe), der andere kommt angehoben nach vorn.
    const leg = (p) => {
      const q = (p % 1) * 2;
      return to(10, 5 + (q < 1 ? 0 : 14 * Math.sin(Math.PI * (q - 1))), [0.2, 0, 1], q < 1 ? lerp(10, -10, q) : lerp(-10, 10, q - 1));
    };
    return {
      view: 'front', tilt: 0.25, hip: [120, bob(u, 81)], a: 90, leg: [leg(u), leg(u + 0.5)],
      arm: [to(24, bob(u, 78), [1, 0, -0.3], 2), vec([0.6, -0.8, 0], [0.35, -0.95, 0.15 * wave(u)])], gear: ({ near }) => [kb(near.hand, -90, 20)],
    };
  } },
  'overhead-carry': { loop: 1.3, main: 0.12, hot: 'shoulders abs', tip: 'foot', pose: (u) => {
    const y = bob(u, 79);
    return {
      hip: [118, y], a: 90, leg: gait(u, 137, 99, 12), skew: 0.75, arm: to(120, y + 96.5, [1, -0.2, 0.5], 12),
      gear: ({ near, far }) => [kb(far.hand, 200), kb(near.hand, 200, 20)],
    };
  } },
  // Fünf Haltungen: so liegt die höchste (Streckung) auf u=0,5 und zählt zum Bildausschnitt, sonst ragen die Haare hinaus.
  'power-clean': { hot: 'glutes legs back', tip: 'hand', pose: (u) => tween(u,
    lift([96, 54], 23, [134, 22], two(122, 122)),
    lift([105, 68], 48, [134, 53], two(122, 122)),
    lift([122, 85], 98, [134, 90], two(122, 122, 10, 10), [-1, 0.1, 0.5], 12, -30),
    lift([114, 76], 88, [134, 108], two(125, 119, 8, 8), [0, -0.7, 0.5]),
    lift([106, 66], 78, [130, 109], two(128, 116), RACK)) },
  'power-snatch': { hot: 'back shoulders glutes', tip: 'hand', pose: (u) => ({
    ...tween(u,
      lift([96, 50], 24, [133, 22], two(122, 122), [-0.2, -0.4, 1], 23),
      lift([108, 72], 58, [138, 70], two(122, 122), [-0.2, -0.3, 1], 23),
      lift([122, 85], 98, [136, 112], two(122, 122, 10, 10), [-0.2, 0.3, 1], 23, -30),
      lift([108, 68], 75, [120, 158], two(128, 116), [-0.3, -0.2, 1], 23)),
    skew: 0.55,
  }) },
  'clean-and-jerk': { slow: 2, hot: 'shoulders legs glutes', tip: 'hand', pose: (u) => tween(u,
    lift([96, 54], 23, [134, 22], two(122, 122)),
    lift([122, 85], 98, [134, 90], two(122, 122, 10, 10), [-1, 0.1, 0.5], 12, -30),
    lift([100, 50], 74, [126, 92], two(124, 120), RACK),
    lift([118, 82.5], 90, [131, 126], two(124, 118), RACK),
    lift([114, 68], 90, [117, 164], two(154, 72, 5, 10), [0.2, -0.3, 1], 16)) },
  'langhantel-thruster': { hot: 'legs shoulders glutes', tip: 'hand', pose: (u) => tween(u,
    lift([97, 47], 72, [123, 87], two(120, 120), RACK),
    lift([118, 82.5], 90, [131, 126], two(120, 120), RACK),
    lift([118, 82.5], 91, [120, 178], two(120, 120), [1, -0.3, 0.5], 14)) },
};
