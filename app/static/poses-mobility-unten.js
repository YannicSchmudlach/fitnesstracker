// Mobility für Hüfte, Beine und Sprunggelenk.
import {
  INK, CREAM, PAD, WOOD, rad, lerp, polar, stroke, lineD, bar, box, mat, plane, wall, chair, step, seatFront, ball, METAL,
  feet, fk, vec, to, tween,
} from './figure-kit.js';

const swap = (side, a, b) => (side ? [b, a] : [a, b]);
// Knie auf dem Boden bei (kx, 6): Hüfthöhe und Beinwinkel dazu.
const kneel = (hx, kx) => {
  const y = 6 + Math.sqrt(1600 - (hx - kx) ** 2);
  return { hip: [hx, y], leg: fk((Math.atan2(6 - y, kx - hx) * 180) / Math.PI, 182) };
};

export default {
  'neunzig-neunzig': { hot: 'glutes legs', tip: 'foot', slow: 2, pose: (u) => {
    const F = 36, side = [[0.95, -0.1, 0.1], [-0.2, 0, -1]], front = [[0.3, -0.1, 0.95], [-1, 0, 0]], up = [[0.45, 0.75, 0.5], [0.15, -0.9, 0.4]];
    // Rechtes Bein vorn -> beide Knie oben (Fersen bleiben) -> linkes Bein vorn; das linke wird gespiegelt.
    const [leg] = tween(u, [[vec(...front), vec(...side)]], [[vec(...up), vec(...up)]], [[vec(...side), vec(...front)]]);
    return { view: 'front', tilt: 0.55, hip: [120, F + 9], leg, arm: vec([0.5, -0.85, -0.3], [0.3, -0.95, -0.2]), back: [plane(48, 192, F, 52)] };
  } },
  'tiefe-hocke': { hold: true, hot: 'glutes legs', tip: 'hip', pose: (u) => ({
    hip: [lerp(116, 100, u), lerp(81, 27, u)], a: lerp(90, 72, u), leg: feet(120, 5, [1, 0.5, 0]),
    arm: to(lerp(128, 134, u), lerp(108, 62, u), [-0.2, -1, lerp(0.3, 0.9, u)], 1), back: [mat(60, 180)],
  }) },
  'hocke-wippen': { hot: 'legs calves', tip: 'hip', slow: 2, main: 0, pose: (u) => ({
    view: 'front', tilt: 0.2, hip: [lerp(103, 137, u), 32], a: lerp(84, 96, u), leg: to(30, 8, [0.8, 0.5, 0.7], 6),
    arm: vec([0.35, -0.85, 0.4], [-0.75, -0.1, 0.65]), back: [plane(60, 180, 6, 24)],
  }) },
  'hocke-rotation': { hot: 'back glutes', alternate: true, slow: 2, pose: (u, side) => {
    const s = side ? -1 : 1, a = 90 + 34 * s;
    const down = vec([0.0, -1, 0.1], [0, -1, 0.1]), up = tween(u, vec([-0.2, -1, 0.5], [-0.5, -1, 0.3]), vec([1, 0, 0.4], [1, 0, 0.2]), vec([0.45, 1, 0], [0.4, 1, 0]));
    return { view: 'front', tilt: 0.2, hip: [120, 28], a: lerp(90 + 20 * s, a, u), b: a, n: lerp(a, 90 + 10 * s, u), twist: -35 * u * s, leg: to(28, 8, [0.8, 0.5, 0.7], 6), arm: side ? [down, up] : [up, down], back: [plane(60, 180, 6, 24)] };
  } },
  frosch: { hold: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const F = 52, out = lerp(0.45, 1, u);
    return {
      top: true, tilt: 0.95, skew: 0.12, hip: [lerp(112, 102, u), F + 12], a: 0, n: 0,
      leg: vec([lerp(0.5, 0.1, u), -0.3, out], [-1, -0.04, 0.05]), foot: 185,
      arm: vec([0.25, -1, 0.15], [1, -0.04, -0.05]), back: [plane(36, 204, F, 56)], shadow: F,
    };
  } },
  taube: { hold: true, hot: 'glutes', tip: 'chest', pose: (u) => { const F = 22; return {
    skew: 0.5, tilt: 0.5, hip: [100, F + 14], a: lerp(57, 14, u), n: lerp(75, 25, u),
    leg: [vec([-1, -0.18, 0], [-1, -0.15, 0]), vec([0.85, -0.25, 0.35], [-0.35, -0.05, -0.93])], foot: [185, 0],
    arm: to(lerp(134, 171, u), F + 4, [-0.5, lerp(0.2, 1, u), 0.4], 14), back: [plane(18, 196, F, 34)] }; } },
  'couch-stretch': { hold: true, hot: 'legs', tip: 'hip', pose: (u) => {
    const P = kneel(lerp(86, 94, u), 76);
    return {
      hip: P.hip, a: lerp(62, 92, u), leg: [fk(P.leg.a[0], 93), feet(134, 5, [1, 0.6, 0])], foot: [100, 0],
      arm: to(lerp(128, 108, u), lerp(52, 56, u), [-1, 0, 0.4]),
      back: [box(46, 0, 78, 34, WOOD), bar([48, 36], [76, 36], 9, PAD, 0.9), box(56, 36, 70, 80, PAD), mat(78, 190)],
    };
  } },
  'hueftbeuger-dehnung': { hold: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const P = kneel(lerp(86, 104, u), 84);
    return {
      hip: P.hip, a: lerp(90, 94, u), leg: [P.leg, feet(136, 5, [1, 0.6, 0])], foot: [185, 0],
      arm: [tween(u, vec([0.3, -1, 0], [0.8, -0.4, 0]), vec([1, -0.1, 0], [0.7, 0.7, 0]), vec([0.6, 0.8, 0], [0.1, 1, 0]), vec([-0.12, 1, 0], [-0.22, 1, 0])), to(122, 54, [-1, 0, 0])],
      back: [mat(40, 180)],
    };
  } },
  'worlds-greatest-stretch': { hot: 'glutes legs back', slow: 2, pose: (u) => ({
    hip: [96, 36], a: 20, n: lerp(20, 45, u), skew: 0.45, tilt: 0.15, twist: -70 * Math.max(0, u * 2 - 1),
    leg: [to(138, 6, [0.5, 1, 0], 17), to(22, 12, [0, -1, 0])], foot: [0, -90],
    arm: [tween(u, vec([0.25, -1, 0]), vec([-0.25, -1, 0], [1, -0.3, 0]), vec([1, 0, 0.5]), vec([0.05, 1, 0.45], [0, 1, 0.2])), to(147, 4, [-1, 0.3, 0], -10)],
    back: [mat()],
  }) },
  'ausfallschritt-rotation': { hot: 'abs back legs', slow: 2, pose: (u) => ({
    hip: [108, 48], a: 90, skew: 0.75, tilt: 0.4, twist: 45 * u,
    leg: [to(146, 24, [1, 0.6, 0]), to(52, 26, [0.2, -1, 0])], foot: [0, -60],
    arm: [tween(u, vec([1, -0.05, -0.2]), vec([0.1, 0, 1]), vec([-1, 0.05, 0.45])), vec([1, -0.05, 0.2])],
    back: [plane(30, 190, 20, 24)],
  }) },
  'spiderman-ausfallschritt': { hot: 'legs glutes', tip: 'foot', pose: (u) => ({
    hip: [lerp(99, 94, u), lerp(40, 30, u)], a: lerp(20, 16, u), skew: 0.45, tilt: 0.25,
    leg: [to(lerp(26, 137, u), lerp(10, 6, u) + 22 * Math.sin(Math.PI * u), lerp([0, -1, 0], [0.4, 1, 0.7], u), lerp(6, 24, u)), to(lerp(26, 20, u), 10, [0, -1, 0])],
    foot: [lerp(-90, 0, u), -90], arm: to(145, 4, [-1, 0.3, 0], 10), back: [plane(16, 186, 2, 30)],
  }) },
  schmetterling: { hold: true, hot: 'legs', tip: 'chest', pose: (u) => {
    const F = 26;
    return {
      view: 'front', tilt: 0.45, hip: [120, F + 9], leg: to(4, F + 4, [1, lerp(1.3, 0, u), 0], 28),
      arm: to(5, F + 13, [1, -0.1, 0], 28), back: [plane(56, 184, F, 42)],
    };
  } },
  'tor-oeffner': { hot: 'glutes legs', tip: 'foot', alternate: true, slow: 2, pose: (u, side) => {
    const move = vec(lerp([0.05, 0.05, 1], [1, 0.05, 0.15], u), lerp([0, -1, 0.1], [-0.1, -1, 0], u));
    const stand = vec([0.02, -1, 0]);
    return { view: 'front', tilt: 0.3, hip: [120, 83], leg: swap(side, move, stand), arm: vec([0.8, -0.65, -0.2], [-0.8, -0.55, 0.2]) };
  } },
  'cossack-squats': { down: true, hot: 'legs glutes', tip: 'hip', alternate: true, pose: (u, side) => {
    const s = side ? -1 : 1;
    return {
      view: 'front', tilt: 0.2, hip: [120 + 28 * u * s, lerp(66, 29, u)], a: 90 + 8 * u * s, b: 90, leg: to(52, 6, [0.8, 0.5, 0.6], 0),
      arm: vec([0.35, -0.8, 0.5], [-0.8, 0.3, 0.5]), back: [mat(46, 194)],
    };
  } },
  // Voller Kreis: Knie vorn -> außen -> hinten -> unten innen -> vorn.
  'hip-cars': { hot: 'glutes abs', tip: 'foot', loop: 5, main: 0.25, pose: (u) => {
    const front = vec([1, 0.1, 0], [0, -1, 0]);
    return {
      hip: [110, 83], a: 90, skew: 0.7, tilt: 0.3,
      leg: [tween(u, front, vec([0.2, 0.05, 1], [0, -1, 0]), vec([-0.55, -0.45, 0.7], [-0.9, -0.45, 0]),
        vec([-0.35, -1, 0], [-1, -0.2, 0]), vec([0.3, -1, 0], [-0.5, -0.85, 0]), front),
      to(110, 5, [1, 0.1, 0])],
      arm: [vec([-0.5, -0.8, 0.5], [0.7, -0.6, -0.3]), to(158, 118, [-0.3, -1, 0], -9)],
      back: wall(160, 176),
    };
  } },
  beinpendel: { hot: 'legs glutes', tip: 'foot', pose: (u) => { const a = lerp(-135, -38, u); return {
    hip: [116, 83], a: 90, leg: [fk(a, a - 3), to(116, 5, [1, 0.1, 0])], foot: [a + 90, 0], skew: 0.25,
    arm: [vec([-0.4, -0.9, 0.3], [0.7, -0.6, -0.2]), to(150, 128, [-0.3, -1, 0], 30)], touch: true, back: wall(36, 204) }; } },
  'beinpendel-seitlich': { hot: 'legs glutes', tip: 'foot', pose: (u) => {
    const t = rad(lerp(-28, 52, u)), leg = [Math.sin(t), -Math.cos(t), 0.22];
    return {
      view: 'front', tilt: 0.15, hip: [120, 83], leg: [vec(leg), to(9, 5, [0.1, 0, 1], 0)],
      arm: [vec([0.6, -0.8, 0], [-0.6, -0.5, 0.3]), to(56, 118, [0.2, -1, 0.3], 0)], back: wall(46, 62),
    };
  } },
  'figur-vier': { hold: true, hot: 'glutes', tip: 'foot', pose: (u) => {
    const F = 16, hip = [116, F + 11], t = lerp(52, 100, u), shin = lerp(-78, 0, u), k = polar(hip, t, 34), hand = polar(hip, t, 22);
    return { skew: -0.7, tilt: 0.5, hip, a: 180, n: 180, rest: [[0, F], [0, 1]], tipFar: true, leg: [to(k[0], k[1] + 6, [0.5, -0.1, 1], -10), fk(t, shin)], foot: [20, shin + 80],
      arm: to(lerp(100, hand[0] - 1, u), lerp(F + 3, hand[1] - 3, u), [-0.3, 1, 0.5], 6), back: [plane(36, 190, F, 30)] };
  } },
  'huefte-aussenrotation-sitzend': { hold: true, hot: 'glutes', tip: 'chest', pose: (u) => ({
    view: 'front', tilt: 0.3, hip: [120, 46], a: 90,
    leg: [to(-20, 60, [1, lerp(0.9, 0.1, u), 0.5], 44), to(15, 10, [0.1, 0.3, 1], 30)], foot: [15, 0],
    arm: [to(lerp(26, 36, u), lerp(74, 62, u), [1, 0.2, -0.3], 24), to(24, 66, [1, -0.2, 0], 40)], back: [box(103, 40, 137, 100), ...seatFront] }) },
  'beinrueckseite-stehend': { hold: true, hot: 'legs', tip: 'head', pose: (u) => {
    // Vorderes Bein bleibt ganz gestreckt, die Ferse steht fest bei x = 140.
    const y = lerp(81, 70, u), x = 140 - Math.sqrt(78 ** 2 - (y - 8) ** 2), a = (-Math.asin((y - 8) / 78) * 180) / Math.PI;
    return {
      hip: [x, y], a: lerp(86, 36, u), b: lerp(88, 24, u), leg: [fk(a, a), to(x - 6, 5, [1, 0.2, 0])], foot: [lerp(0, 40, u), 0],
      arm: to(lerp(x + 4, x + 27, u), lerp(84, 55, u), [-1, 0.3, 0.5]), back: [mat(60, 180)],
    };
  } },
  'vorbeuge-sitzend': { hold: true, hot: 'legs back', tip: 'head', pose: (u) => ({
    hip: [84, 11], a: lerp(94, 42, u), b: lerp(92, 16, u), n: lerp(90, 8, u), leg: fk(0, 0), foot: 80,
    arm: to(lerp(110, 156, u), lerp(14, 22, u), [-0.6, 1, 0.3]), back: [mat(52, 190)],
  }) },
  'beinrueckseite-liegend': { hold: true, hot: 'legs', tip: 'foot', pose: (u) => {
    const thigh = lerp(96, 76, u), shin = lerp(5, 73, u);
    return {
      hip: [126, 11], a: 180, n: 180, rest: [[0, 0], [0, 1]], leg: [fk(thigh, shin), fk(0, 0)], foot: [shin, 80],
      arm: to(lerp(112, 108, u), lerp(42, 48, u), [-0.3, -1, 0.5], 7), back: [mat(36, 210)],
      // Handtuch von beiden Händen um die Fußsohle.
      gear: ({ near, far }) => {
        const sole = polar(polar(near.ankle, shin, 6), shin + 90, 3);
        return [[20, [bar(near.hand, sole, 2.6, CREAM, 0.3), bar(far.hand, sole, 2.6, CREAM, 0.3)]]];
      },
    };
  } },
  'graetsche-vorbeuge': { hold: true, hot: 'legs', tip: 'head', pose: (u) => {
    const F = 42, leg = [0.55, -0.04, 0.84];
    return {
      skew: 0.3, tilt: 0.65, hip: [88, F + 10], a: lerp(80, 38, u), b: lerp(80, 14, u), n: lerp(90, 8, u),
      leg: vec(leg), foot: 80, arm: to(lerp(112, 158, u), lerp(F + 16, F + 4, u), [-0.4, 1, 0.8], lerp(14, 12, u)), back: [plane(50, 176, F, 70)],
    };
  } },
  'quad-dehnung': { hold: true, hot: 'legs', tip: 'foot', pose: (u) => {
    const shin = lerp(-96, -262, u);
    const ankle = polar(polar([116, 82], -108, 40), -262, 38);
    return {
      hip: [116, 82], a: 89, leg: [fk(lerp(-94, -108, u), shin), to(118, 5, [1, 0.1, 0])], foot: [shin + 90, 0],
      arm: [to(lerp(122, ankle[0], u), lerp(80, ankle[1], u), [-1, 0, 0.5]), to(164, 116, [-0.3, -1, 0], -9)],
      back: wall(167, 183),
    };
  } },
  'knie-zur-wand': { hot: 'calves', tip: 'hip', slow: 2, pose: (u) => {
    const P = kneel(lerp(92, 106, u), 80);
    return {
      hip: P.hip, a: lerp(86, 80, u), leg: [feet(133, 5, [1, 0.6, 0]), P.leg], foot: [0, 185],
      arm: to(lerp(130, 151, u), lerp(56, 80, u), [-0.4, -1, 0.3], 9), back: [...wall(151, 169), mat(40, 150)],
    };
  } },
  wadendehnung: { hold: true, hot: 'calves', tip: 'hip', pose: (u) => ({
    hip: [lerp(98, 110, u), lerp(70, 63, u)], a: lerp(72, 60, u),
    leg: [to(60, 5, [1, 0.1, 0]), to(134, 5, [1, 0.3, 0])], arm: to(162, 108, [-0.3, -1, 0.3], 10), back: [...wall(165, 182), mat(40, 164)],
  }) },
  'vierfuessler-rockbacks': { hot: 'glutes back', tip: 'hip', slow: 2, pose: (u) => ({
    hip: polar([90, 6], lerp(93, 148, u), 40).slice(0, 2), a: lerp(8, -6, u), leg: fk(lerp(-87, -32, u), 182), foot: 185,
    arm: to(149, 4, [-0.3, 1, 0.3], 10), back: [mat(36, 180)],
  }) },
  'adduktoren-rockbacks': { hot: 'legs', tip: 'hip', slow: 2, pose: (u) => {
    const F = 40, hip = polar([90, F + 6], lerp(93, 140, u), 40).slice(0, 2);
    const y = -(hip[1] - F - 5) / 78, leg = [0.12, y, Math.sqrt(1 - y * y - 0.0144)];
    return {
      skew: 0.6, tilt: 0.5, hip, a: lerp(8, -4, u), leg: [vec(leg), fk(lerp(-87, -40, u), 182)], foot: [0, 185],
      arm: to(149, F + 4, [-0.3, 1, 0.3], 10), back: [plane(34, 180, F, 74)],
    };
  } },
  'jefferson-curl': { down: true, hot: 'back legs', tip: 'head', slow: 2, pose: (u) => ({
    ...tween(u,
      { hip: [116, 104], a: 90, b: 90, n: 90 },
      { hip: [111, 104], a: 74, b: 14, n: -30 },
      { hip: [103, 101], a: 12, b: -76, n: -106 }),
    leg: feet(117, 27, [1, 0.1, 0]), arm: fk(-90, -90), hold: 'dbOne', back: step(88, 128, 22),
  }) },
  'sprunggelenk-kreisen': { hot: 'calves', tip: 'foot', loop: 2.5, main: 0.25, pose: (u) => {
    const p = u * 2 * Math.PI, shin = -10 + 7 * Math.cos(p);
    return {
      hip: [100, 45], a: 94, leg: [fk(4, shin), feet(136)], foot: [42 * Math.sin(p), 0],
      arm: to(105, 44, [-1, 0, 0.5], 12), back: chair(84, 116, 37, 86),
      // Kreispfeil um den Fuß: ohne ihn sähe man nur ein Kippen.
      gear: ({ near }) => [[30, [(pr) => {
        const c = [near.ankle[0] + 5, near.ankle[1], near.ankle[2]];
        const pts = Array.from({ length: 12 }, (_, i) => pr(polar(c, 140 - i * 25, 17)));
        const tip = pts[11];
        return [stroke(`${lineD(...pts)}M${tip[0] + 1} ${tip[1] - 7}L${tip[0]} ${tip[1]} ${tip[0] + 7} ${tip[1] - 1}`, CREAM, 1.8, 0.9)];
      }]]],
    };
  } },
  'bein-kreuzen-liegend': { hold: true, hot: 'glutes legs', tip: 'foot', pose: (u) => {
    const F = 50;
    return {
      skew: 0.35, tilt: 0.85, hip: [126, F + 9], a: 180, n: 180, rest: [[0, F], [0, 1]],
      leg: [vec(lerp([1, 0, 0.1], [0.55, 0.14, -0.82], u)), vec([1, -0.04, 0])], foot: 75, arm: vec([0, -0.08, 1]), back: [plane(36, 212, F, 74)],
    };
  } },
  zehensitz: { hold: true, hot: 'calves', tip: 'hip', pose: (u) => {
    // Zehen aufgestellt, das Gesäß sinkt nach hinten auf die Fersen.
    const t = lerp(105, 154, u);
    return {
      hip: polar([138, 6], t, 40).slice(0, 2), a: lerp(90, 93, u), leg: fk(t - 180, 167), foot: -92,
      arm: to(lerp(130, 120, u), lerp(50, 33, u), [-1, 0, 0.4], 10), back: [mat(60, 180)],
      // Umgeknickte Zehen, sonst sähe man nur einen senkrechten Schuh.
      front: [bar([101, 3.5, 8], [112, 3.5, 8], 6.5, INK, 0.9)],
    };
  } },
  'fusssohle-ball': { hot: 'calves', tip: 'foot', slow: 1.5, main: 0.5, pose: (u) => ({
    hip: [114, 82], a: 89, leg: [to(lerp(129, 145, u), 18, [1, 0.5, 0]), to(111, 5, [1, 0.1, 0])],
    arm: [fk(-92, -80), to(158, 116, [-0.3, -1, 0], -9)], back: wall(161, 177),
    front: [...ball([139, 7, 9], 6.5, METAL)],
  }) },
};
