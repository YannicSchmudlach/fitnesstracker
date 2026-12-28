// Yoga am Boden: Stützhaltungen, Ausfallschritte, Rückbeugen.
import {
  THIGH, SHIN, PAD, WOOD, lerp, polar, box, bar, mat, fk, vec, to, pushup, feet,
} from './figure-kit.js';

// Hüfte so, dass das hintere Knie bei kx auf dem Boden liegt; Unterschenkel nach hinten.
const kneel = (hx, kx) => {
  const y = 6 + Math.sqrt(1600 - (hx - kx) ** 2);
  return { hip: [hx, y], leg: fk((Math.atan2(6 - y, kx - hx) * 180) / Math.PI, 182) };
};
const block = (x1, x2, top) => [box(x1, 0, x2, top, WOOD), bar([x1, top], [x2, top], 2.5, PAD)];
const hand = (x, y = 4, z = 10, pole = [-1, 0.1, 0.3]) => to(x, y, pole, z);

export default {
  'aufschauender-hund': { hold: true, slow: 2, hot: 'abs back arms', tip: 'hip', pose: (u) => {
    const y = lerp(10, 32.8, u), leg = 180 + (Math.asin((y - 6) / (THIGH + SHIN)) * 180) / Math.PI; // Fußrücken bleiben liegen
    return {
      hip: [100, y], a: lerp(2, 8, u), b: lerp(4, 60, u), n: lerp(8, 82, u), shrug: -2 * u,
      leg: fk(leg, leg), foot: 185, arm: hand(lerp(127, 133, u), 4, 12), back: [mat(18, 200)],
    };
  } },
  chaturanga: { hold: true, hot: 'arms chest abs', tip: 'chest', pose: (u) =>
    pushup(lerp(20, 9, u), 30, [138, 4], { n: lerp(20, 12, u), foot: -80, arm: to(138, 4, [-1, 0.2, 0.15], 11), back: [mat(20, 196)] }) },
  delfin: { hold: true, slow: 2, hot: 'shoulders back legs', tip: 'hip', pose: (u) => ({
    hip: [lerp(81, 92, u), lerp(46, 72, u)], a: lerp(-18, -59, u), n: lerp(-10, -20, u),
    leg: to(lerp(43, 52, u), lerp(7, 9, u), [0.6, -1, 0]), foot: lerp(-75, -25, u),
    arm: vec([0, -1, 0], [1, 0, -0.1]), back: [mat(24, 200)],
  }) },
  'dreibeiniger-hund': { hold: true, slow: 2, hot: 'shoulders glutes legs', tip: 'foot', pose: (u) => {
    const up = lerp(238, 138, u);
    return {
      hip: [99, 73], a: -46, n: -68, leg: [fk(up, up), to(58, 7, [0.5, -1, 0])], foot: [lerp(-12, 225, u), -12],
      arm: hand(166), back: [mat()],
    };
  } },
  welpe: { hold: true, slow: 2, hot: 'back shoulders chest', tip: 'chest', pose: (u) => ({
    hip: [72, 46], a: lerp(5, -52, u), b: lerp(5, -28, u), n: lerp(5, 2, u), leg: fk(-90, -180), foot: 180,
    arm: to(lerp(120, 154, u), 5, [0, -0.2, 1], 12), back: [mat(24, 200)],
  }) },
  'tiefer-ausfallschritt': { hold: true, slow: 2, hot: 'legs glutes abs', tip: 'hand', pose: (u) => {
    const P = kneel(lerp(90, 106, u), 70);
    return {
      hip: P.hip, a: lerp(88, 94, u), b: lerp(88, 112, u), n: lerp(88, 92, u), leg: [feet(146, 5, [1, 0.6, 0]), P.leg], foot: [0, 185],
      arm: fk(lerp(-60, 112, u), lerp(-20, 116, u)), back: [mat(30, 190)],
    };
  } },
  eidechse: { hold: true, slow: 2, hot: 'legs glutes', tip: 'chest', pose: (u) => {
    const P = kneel(lerp(90, 96, u), 66);
    return {
      skew: 0.6, tilt: 0.35, hip: P.hip, a: lerp(25, -1, u), n: lerp(30, 8, u), leg: [to(142, 6, [0.4, 1, 0.5], 22), P.leg], foot: [0, 185],
      arm: vec([lerp(0.25, 0, u), -1, 0], [lerp(0.7, 1, u), lerp(-0.7, 0, u), 0]), back: [mat(34, 196)],
    };
  } },
  'halber-spagat': { hold: true, slow: 2, hot: 'legs', tip: 'chest', pose: (u) => ({
    hip: [84, 46], a: lerp(80, 14, u), b: lerp(85, 6, u), n: lerp(85, 14, u), leg: [to(lerp(150, 151, u), 6, [0, 1, 0]), fk(-90, -180)], foot: [lerp(40, 90, u), 180],
    arm: hand(lerp(104, 136, u), lerp(52, 4, u)), back: [mat(36, 190)],
  }) },
  spagat: { hold: true, slow: 2, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const y = lerp(46, 19, u), thigh = 270 - (Math.acos((y - 6) / THIGH) * 180) / Math.PI; // hinteres Knie bleibt am Boden
    return {
      hip: [lerp(98, 114, u), y], a: 90, leg: [to(lerp(166, 191, u), 6, [0, 1, 0]), fk(thigh, lerp(182, 184, u))], foot: [lerp(40, 80, u), 185],
      arm: [to(lerp(110, 108, u), lerp(52, 17, u), [-1, 0, 0.4], 15), to(lerp(114, 126, u), lerp(52, 17, u), [-1, 0, 0.4], 15)],
      // Flaches Kissen unter der Hüfte, je ein fester Yogablock daneben (der ferne hinter den Beinen).
      back: [mat(24, 212), ...block(98, 130, 9)],
      gear: () => [[14.7, block(100, 116, 14)], [-15.3, block(118, 134, 14)]],
    };
  } },
  kamel: { hold: true, slow: 2, hot: 'abs chest legs', tip: 'chest', pose: (u) => ({
    hip: [lerp(96, 102, u), 46], a: lerp(90, 112, u), b: lerp(90, 194, u), n: lerp(90, 148, u), leg: fk(lerp(270, 267, u), 181), foot: 183,
    arm: to(lerp(92, 63, u), lerp(50, 12, u), [-1, lerp(0.2, 0, u), 0.3], 10), back: [mat(36, 160)],
  }) },
  heuschrecke: { hold: true, slow: 2, hot: 'back glutes', tip: 'chest', pose: (u) => {
    const leg = lerp(180, 162, u), arm = lerp(182, 184, u);
    return { hip: [106, 12], a: lerp(1, 18, u), b: lerp(1, 30, u), n: lerp(0, 26, u), leg: fk(leg, leg), foot: leg + 10, arm: fk(arm, arm), back: [mat(24, 200)] };
  } },
  bogen: { hold: true, slow: 2, hot: 'back glutes chest', tip: 'foot', pose: (u) => {
    const thigh = lerp(180, 153, u), shin = lerp(100, 60, u), hip = [104, 12];
    const ankle = polar(polar(hip, thigh, THIGH), shin, SHIN);
    return {
      hip, a: lerp(1, 30, u), b: lerp(1, 70, u), n: lerp(4, 68, u), leg: fk(thigh, shin), foot: lerp(130, 120, u),
      arm: to(lerp(101, ankle[0], u ** 0.6), lerp(12, ankle[1], u ** 0.6), [0, -1, 0.3], 8), back: [mat(36, 196)],
    };
  } },
  'schulterbruecke-yoga': { hold: true, slow: 2, hot: 'glutes back legs', tip: 'hip', pose: (u) => {
    const low = lerp(0, 24, u), high = lerp(0, 56, u), hip = polar(polar([89, 12, 0], high, 24), low, 22);
    return {
      rest: [[0, 3], [0, 1]], tilt: 0.35 * u, hip: hip.slice(0, 2), a: 180 + low, b: 180 + high, n: 180, leg: feet(lerp(172, 156, u)),
      arm: to(lerp(136, 139, u), 4, [0, 1, 0], lerp(9, 0, u)), back: [mat(52, 204)],
    };
  } },
  'umgekehrtes-brett': { hold: true, slow: 2, hot: 'glutes arms shoulders', tip: 'hip', pose: (u) => {
    const a = lerp(118, 158, u);
    return {
      hip: [lerp(92, 112.6, u), lerp(13, 37, u)], a, n: lerp(100, 164, u), leg: to(lerp(169, 185, u), lerp(8, 10, u), [0, 1, 0]), foot: lerp(60, -10, u),
      arm: to(70, 4, [-1, 0, 0.2], 11), back: [mat(46, 206)],
    };
  } },
};
