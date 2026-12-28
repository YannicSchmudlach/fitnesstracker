// Calisthenics am Boden: Hohlkörper, Liegestütz-Varianten, Planche, Handstände, Gänge und Pistols.
import {
  THIGH, SHIN, BACK1, BACK2, METAL, WOOD, lerp, polar, bar, box, mat, plane, bench, wall, feet, fk, vec, to, tween,
  prone, pushup, ON_BENCH, ON_MAT,
} from './figure-kit.js';

// Hohlkörper: unterer Rücken am Boden, r kippt die ganze Schale (+ = Richtung Füße).
const hollow = (u, r = 0) => ({
  rest: ON_MAT, hip: [122, 12], a: lerp(180, 166, u) - r, b: lerp(180, 150, u) - r, n: lerp(180, 146, u) - r,
  leg: fk(lerp(1, 18, u) - r, lerp(1, 18, u) - r), foot: lerp(60, 35, u),
  arm: fk(lerp(180, 160, u) - r, lerp(180, 160, u) - r), back: [mat(30, 214)],
});
// Schräg von oben: nur so sind beide weit gesetzten Hände zu sehen.
const oblique = (t, near, far, z = 0) => {
  const floor = 48, P = prone(t, 48);
  return {
    ...P, hip: [P.hip[0], P.hip[1] + floor, z], skew: 0.2, tilt: 1.4,
    arm: [to(163, floor + 3, [-1, 0.2, 0.35], near), to(163, floor + 3, [-1, 0.2, 0.35], far)], back: [plane(34, 200, floor, 46)],
  };
};
const gait = (p, from, len, y, pole) => {
  const q = p % 1, k = q < 0.5 ? 1 - 2 * q : 2 * q - 1;
  return to(from + len * k, y + (q < 0.5 ? 0 : 9 * Math.sin(2 * Math.PI * (q - 0.5))), pole);
};
const inverted = { a: -90, n: -90, foot: 180 };

export default {
  'hollow-hold': { hold: true, hot: 'abs', tip: 'foot', pose: (u) => hollow(u) },
  'hollow-rocks': { climb: true, hot: 'abs', tip: 'foot', pose: (u) => hollow(1, lerp(-12, 14, u)) },
  'l-sit': { hold: true, hot: 'abs arms', tip: 'hip', pose: (u) => ({
    hip: [104, lerp(9, 24, u)], shrug: -11 * u, a: 97, n: 88, leg: fk(lerp(0, 2, u), lerp(0, 2, u)), foot: lerp(60, 20, u),
    arm: to(103, 6, [-1, 0, 0.3], 11), back: [mat(60, 200)],
  }) },
  'dragon-flag': { down: true, hot: 'abs', tip: 'foot', pose: (u) => {
    const t = lerp(60, 9, u), s = [78, 47, 0];
    return {
      rest: ON_BENCH, hip: polar(s, t, 46).slice(0, 2), a: 180 + t, n: 180, leg: fk(t, t), foot: t + 50,
      arm: to(52, 42, [0.3, 1, 0.3], 11), back: bench(42, 122, 40),
    };
  } },
  'knie-liegestuetze': { down: true, hot: 'chest arms', tip: 'chest', pose: (u) => {
    const t = lerp(34, 11, u);
    return {
      hip: polar([78, 7, 0], t, THIGH).slice(0, 2), a: t, leg: fk(t + 180, 142), foot: -115,
      arm: to(160, 4, [-1, 0.25, 0.7], 13), back: [mat()],
    };
  } },
  'breite-liegestuetze': { down: true, hot: 'chest', tip: 'chest', pose: (u) => oblique(lerp(19, 10, u), 32, 32) },
  'liegestuetze-fuesse-erhoeht': { down: true, hot: 'chest shoulders', tip: 'chest', pose: (u) => {
    const t = lerp(4, -10, u), ankle = [52, 48, 0];
    return {
      hip: polar(ankle, t, THIGH + SHIN).slice(0, 2), a: t, leg: fk(t + 180, t + 180), foot: -90,
      arm: to(174, 4, [-1, 0.25, 0.7], 13), back: [box(30, 0, 62, 38, WOOD), bar([30, 38], [62, 38], 3, METAL), mat(130, 216)],
    };
  } },
  // Die Schultern wandern über den nahen (gebeugten) Arm, der ferne streckt sich zur Seite.
  'archer-liegestuetze': { down: true, hot: 'chest arms', tip: 'chest', pose: (u) => oblique(lerp(19, 10, u), 30, 36, 12 * u) },
  // Erst hochdrücken, ab u=0,4 aufdrehen.
  't-liegestuetze': { slow: 1.5, hot: 'abs chest shoulders', pose: (u) => {
    const k = Math.max(0, (u - 0.4) / 0.6), t = u < 0.4 ? lerp(11, 20, u / 0.4) : lerp(20, 25, k);
    const top = k ? vec(...tween(k, [[0.05, -1, 0.1], [0.05, -1, 0]], [[0.1, 0, 1], [0.1, 0.1, 1]], [[0, 1, 0], [0, 1, 0]])) : to(160, 4, [-1, 0.25, 0.7], 13);
    return { ...prone(t, 40), twist: -90 * k, foot: lerp(-90, -55, k), back: [mat()], arm: [top, to(160, 4, [-1, 0.2 * (1 - k), -0.4], lerp(13, 0, k))] };
  } },
  'hindu-liegestuetze': { slow: 1.5, hot: 'shoulders chest arms', tip: 'chest', pose: (u) => {
    const P = tween(u, { hip: [97, 75], a: -37, b: -37, n: -57 }, { hip: [125, 30], a: -8, b: -10, n: 10 }, { hip: [131, 15], a: 48, b: 82, n: 80 });
    return { ...P, leg: { to: [55, 10], pole: [0.3, -1, 0] }, foot: -80, arm: to(161, 4, [-1, 0.3, 0.6], 12), back: [mat()] };
  } },
  'spiderman-liegestuetze': { alternate: true, down: true, hot: 'chest abs', tip: 'foot', pose: (u, side = 0) => {
    const floor = 22, P = pushup(lerp(21, 11, u), 40, [160, 4]), s = side ? -1 : 1;
    const knee = to(...lerp([42, 10 + floor], [96, 16 + floor], u), [0.3, 0.1, s], lerp(6, 36, u) * s + Math.sin(Math.PI * u));
    const straight = to(42, 10 + floor, [0, 1, 0]);
    return {
      ...P, hip: [P.hip[0], P.hip[1] + floor], arm: to(160, 4 + floor, [-1, 0.25, 0.7], 13),
      leg: side ? [straight, knee] : [knee, straight], tipFar: !!side, skew: 0.6, tilt: 0.6, back: [plane(20, 214, floor, 40)],
    };
  } },
  'klatsch-liegestuetze': { hot: 'chest arms', tip: 'chest', pose: (u) => {
    const P = tween(u, { t: 11, hand: [163, 4, 17] }, { t: 22, hand: [163, 4, 17] }, { t: 32, hand: [170, 39, 2] });
    return { ...prone(P.t, 46), arm: { to: P.hand, pole: [-1, 0.1, 0.9] }, skew: 0.6, tilt: 0.35, back: [plane(26, 210, 0, 30)] };
  } },
  'scapula-liegestuetze': { down: true, hot: 'shoulders back', tip: 'chest', pose: (u) => {
    // Arme bleiben gestreckt, nur der Brustkorb sinkt zwischen die Schultern; oben runder Rücken.
    const b = lerp(-14, 24, u), a = lerp(36, 6, u), hip = polar(polar([163, 54.6], b + 180, BACK2), a + 180, BACK1).slice(0, 2);
    const leg = (Math.atan2(10 - hip[1], 53 - hip[0]) * 180) / Math.PI; // gestreckte Beine Richtung Zehen
    return { hip, a, b, n: lerp(-5, 30, u), leg: fk(leg, leg), foot: -90, arm: to(163, 4, [-1, 0, 0.3], 9), back: [mat()] };
  } },
  'pseudo-planche-liegestuetze': { down: true, hot: 'shoulders chest arms', tip: 'chest', pose: (u) => ({
    ...prone(lerp(18, 9, u), 50), foot: -115, arm: to(150, 4, [-1, 0.3, 0.6], 11),
    back: [mat(), bar([150, 3], [138, 3], 3, METAL)],
  }) },
  'planche-lean': { hold: true, hot: 'shoulders abs arms', tip: 'head', pose: (u) => ({
    ...prone(lerp(21.3, 19.3, u), lerp(33, 51, u)), foot: lerp(-90, -130, u), arm: to(150, 4, [-1, 0, 0.3], 9),
    back: [mat(), bar([150, 2], [150, 60], 1.5, METAL, 0.2)],
  }) },
  'tuck-planche': { hold: true, hot: 'shoulders abs arms', tip: 'hip', pose: (u) => ({
    hip: lerp([86, 38], [90, 56], u), shrug: -4 * u, a: lerp(16, -1, u), n: lerp(25, 12, u), leg: to(...lerp([84, 8], [84, 30], u), [1, -0.2, 0]),
    foot: lerp(0, -30, u), arm: to(118, 4, [-1, 0, 0.4], 10), back: [mat()],
  }) },
  kraehe: { hold: true, hot: 'arms shoulders abs', tip: 'foot', pose: (u) => ({
    hip: lerp([83, 35], [90, 51], u), a: lerp(14, -14, u), n: lerp(20, 12, u),
    leg: to(...lerp([88, 8], [82, 24], u), [1, 0.1, 0.5]), foot: lerp(0, -60, u), arm: to(122, 4, [-1, 0.35, 0.8], 14), skew: 0.55, back: [mat()],
  }) },
  wandhandstand: { hold: true, hot: 'shoulders arms abs', tip: 'foot', pose: (u) => ({
    hip: lerp([74, 81], [119, 105], u), shrug: 4 * u, a: lerp(-35, -87, u), n: lerp(-80, -90, u), foot: lerp(0, 180, u),
    // Die Beine schwingen hinten herum (262° -> 86°) bis an die Wand.
    leg: [fk(lerp(262, 86, u), lerp(266, 86, u)), fk(lerp(280, 86, u), lerp(250, 86, u))],
    arm: to(117, 4, [1, 0, 0.4], 11), back: [...wall(135, 160, 188), mat(60, 134)],
  }) },
  handstand: { hold: true, hot: 'shoulders arms abs', tip: 'foot', pose: (u) => ({
    view: 'front', tilt: 0.1, ...inverted, hip: [120, 105], shrug: 4,
    leg: to(-lerp(52, 6, u), lerp(164, 182.5, u), [0, 0, 1], 0), arm: to(-18, 4, [-1, 0, 0.2], 0),
  }) },
  'handstand-liegestuetze': { down: true, hot: 'shoulders arms', tip: 'head', pose: (u) => {
    const y = lerp(101, 77, u);
    return {
      ...inverted, hip: [119, y], leg: fk(86, 86), arm: to(108, 4, [-1, 0, 0.7], 16), back: [...wall(135, 160, 188), mat(60, 134)],
    };
  } },
  kopfstand: { hold: true, hot: 'shoulders abs', tip: 'foot', pose: (u) => {
    // Blick nach links: Beine vom Aufsetzen über die Hocke nach oben.
    const P = tween(u, { hip: [101, 76], a: -64, leg: [240, 262], foot: 0 }, { hip: [116, 80], a: -88, leg: [205, 345], foot: 60 },
      { hip: [118, 80], a: -90, leg: [90, 450], foot: 180 });
    return { ...P, n: -90, leg: fk(...P.leg), arm: vec([-0.3, -0.95, 0], [1, -0.02, -0.15]), back: [mat()] };
  } },
  baerengang: { loop: 1.6, main: 0.75, hot: 'abs shoulders legs', tip: 'hand', pose: (u) => {
    // Hand und Gegenfuß laufen zusammen: [nah, fern] Hände bei 0 und 0,5, Füße gegenüber. Die Knie schweben.
    const hand = (o) => gait(u + o, 130, 22, 4, [-1, 0.2, 0.3]), foot = (o) => gait(u + o, 54, 16, 11, [1, -0.5, 0]);
    return { hip: [88, 60], a: -8, n: 8, arm: [hand(0), hand(0.5)], leg: [foot(0.5), foot(0)], foot: -60, back: [mat()] };
  } },
  krebsgang: { loop: 1.6, main: 0.75, hot: 'arms glutes shoulders', tip: 'hand', pose: (u) => {
    const hand = (o) => gait(u + o, 52, 20, 4, [-1, 0.2, 0]), foot = (o) => gait(u + o, 146, 22, 5, [0, 1, 0]);
    return { hip: [105, 31], a: 154, n: 100, arm: [hand(0), hand(0.5)], leg: [foot(0.5), foot(0)], back: [mat()] };
  } },
  'pistol-squats': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const free = lerp(-72, 2, u), arm = lerp(-70, 2, u);
    return {
      hip: lerp([114, 82], [96, 30], u), a: lerp(89, 58, u), n: lerp(89, 75, u),
      leg: [fk(free, free), feet(119, 5, [1, 0.3, 0])], foot: [lerp(0, 75, u), 0], arm: fk(arm, arm), tipFar: false,
    };
  } },
  'pistol-squats-gestuetzt': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const free = lerp(-68, -4, u);
    return {
      hip: lerp([112, 82], [94, 33], u), a: lerp(88, 66, u),
      leg: [fk(free, free), feet(117, 5, [1, 0.3, 0])], foot: [lerp(0, 70, u), 0], arm: to(150, 92, [-0.3, -1, 0.3], 9),
      back: [bar([152, 0], [152, 170], 8, WOOD), bar([140, 2], [168, 2], 4)],
    };
  } },
};
