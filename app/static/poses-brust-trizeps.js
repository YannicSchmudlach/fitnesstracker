// Brust und Trizeps: Bank, Kabel, Maschinen.
import {
  METAL, PAD, BACK1, BACK2, lerp, add, dir, polar, unit, bar, disc, cable, bench, feet, fk, vec, to, UP,
  plate, lying, press,
} from './figure-kit.js';

// Stange durch beide Hände, die Scheiben sitzen außerhalb der Hände.
const loadedBar = (l, r, ext = 20, radius = 0) => {
  const over = unit([0, 1, 2].map((i) => r[i] - l[i])), a = add(l, over, -ext), b = add(r, over, ext);
  const weight = (p) => (radius ? [disc(p, radius), disc(p, 2.4, METAL)] : plate(p));
  return [[l[2] - ext, weight(a)], [(l[2] + r[2]) / 2 - 1, [bar(a, b, 3, METAL)]], [r[2] + ext, weight(b)]];
};
const szBar = ({ near, far }) => loadedBar(far.hand, near.hand, 11, 7);

const incline = [bar([122, 36], [120, 2], 6), bar([80, 58], [80, 2], 5), bar([66, 2], [138, 2], 4), bar([121, 36], [146, 36], 8, PAD, 0.9), bar([124, 36], [70, 67], 9, PAD, 0.9)];
const onIncline = { hip: [130, 50], a: 150, leg: feet(172), rest: [[126.3, 39.9], [0.5, 0.866]] };
// Offene Arme liegen in der Tiefe, darum der Blick schräg von oben.
const fly = (u) => vec(lerp([0, 1, 0.12], [0.1, -0.12, 1], u), lerp([0, 1, -0.12], [0, 0.45, 0.9], u));

// Zwei Kabeltürme von vorn, Rollen auf Höhe y.
const crossover = (y) => ({
  view: 'front', tilt: 0.18, hip: [120, 80], leg: to(13, 5, [0.2, 0, 1], 0), hold: 'grip',
  back: [28, 212].flatMap((x) => [bar([x, 0], [x, 186], 6), bar([x - 9, 2], [x + 9, 2], 4), disc([x, y], 4.5)]),
  gear: ({ near, far }) => [[near.hand[2] - 0.3, [bar([212, y], near.hand, 1.4, METAL)]], [far.hand[2] - 0.3, [bar([28, y], far.hand, 1.4, METAL)]]],
});

const pressMachine = (hand, pivot) => ({
  arm: to(hand[0], hand[1], [-0.6, -0.5, 1], 18), hold: 'grip',
  gear: ({ near, far }) => [
    [-50, [bar(pivot, far.hand, 4), disc(pivot, 5, METAL)]],
    [-1, [bar(pivot, near.hand, 4)]],
  ],
});

export default {
  'schraegbankdruecken-langhantel': { down: true, hot: 'chest shoulders', pose: (u) => ({
    ...onIncline, arm: press([0.55, -0.36, 0.75])(u), hold: 'plate',
    back: [bar([66, 2], [66, 128], 6), bar([66, 122], [75, 122], 4, METAL), bar([75, 122], [75, 130], 3, METAL), ...incline],
  }) },
  negativbankdruecken: { down: true, hot: 'chest', pose: (u) => ({
    hip: [126, 54], a: 198, n: 198, leg: to(169, 36, [0.1, 1, 0]), foot: -20,
    arm: vec(lerp([0, 1, 0], [0.75, -0.4, 0.55], u), UP), hold: 'plate', rest: [[83, 30], [-0.31, 0.95]],
    back: [bar([74, 22], [72, 2], 6), bar([128, 40], [130, 2], 6), bar([56, 2], [188, 2], 4), bar([61, 22], [134, 46], 9, PAD, 0.9), bar([134, 44], [160, 68], 6), bar([160, 68], [171, 28], 5)],
    front: [disc([160, 66, 12], 7, PAD), disc([171, 29, 12], 6, PAD)],
  }) },
  'bankdruecken-multipresse': { down: true, hot: 'chest', pose: (u) => lying(u, {
    arm: to(103, lerp(97, 65, u), [0.7, -0.5, 0.8], 18), hold: 'plate',
    back: [bar([86, 2], [86, 158], 7), bar([74, 2], [120, 2], 4), bar([103, 2], [103, 158], 3, METAL), bar([86, 156], [103, 156], 6), ...bench(52, 152)],
  }) },
  'enges-bankdruecken': { down: true, hot: 'arms chest', tip: 'hand', pose: (u) => lying(u, {
    arm: fk(lerp(90, -14, u), lerp(90, 108, u)), skew: 0.7, tilt: 0.3,
    gear: ({ near, far }) => loadedBar(far.hand, near.hand, 24),
  }) },
  fliegende: { down: true, hot: 'chest', pose: (u) => lying(u, { arm: fly(u), hold: 'db', skew: 0.9, tilt: 0.25 }) },
  'fliegende-schraegbank': { down: true, hot: 'chest shoulders', pose: (u) => ({
    ...onIncline, arm: fly(u), hold: 'db', skew: 0.9, tilt: 0.25, back: incline,
  }) },
  'cable-crossover': { hot: 'chest', pose: (u) => ({
    ...crossover(174), arm: to(lerp(60, 3, u), lerp(140, 87, u), [0.6, lerp(-1, 0.2, u), -0.2], lerp(0, 20, u)),
  }) },
  'cable-crossover-unten': { hot: 'chest shoulders', pose: (u) => ({
    ...crossover(14), arm: to(lerp(46, 3, u), lerp(88, 130, u), [1, -0.6, -0.2], lerp(0, 46, u)),
  }) },
  'fliegende-kabel-einarmig': { hot: 'chest', pose: (u) => {
    const t = lerp(0, 1.75, u);
    return {
      view: 'front', tilt: 0.3, hip: [112, 80], leg: to(14, 5, [0.2, 0, 1], 0),
      arm: [to(15 - 8 + 47 * Math.cos(t), 122, [0.2, -1, -0.3], 47 * Math.sin(t)), to(19, 86, [1, 0, -0.2], 2)],
      back: [bar([206, 0], [206, 170], 7), bar([194, 2], [218, 2], 4), disc([206, 128], 5)],
      gear: ({ near }) => [[near.hand[2] - 0.3, cable([206, 128, 0], near.hand)], [near.hand[2] + 3, [bar(add(near.hand, [0, -6, 0]), add(near.hand, [0, 6, 0]), 4, METAL)]]],
    };
  } },
  brustpresse: { hot: 'chest arms', pose: (u) => ({
    hip: [92, 46], a: 92, leg: feet(136), ...pressMachine([lerp(103, 137, u), 85], [122, 162]),
    back: [bar([62, 2], [62, 166], 7), bar([62, 164], [122, 164], 6), bar([48, 2], [128, 2], 4), bar([92, 36], [92, 2], 6), bar([62, 70], [78, 74], 5),
      bar([80, 48], [78, 100], 10, PAD, 0.9), bar([80, 38], [108, 38], 8, PAD, 0.9)],
  }) },
  'schraegbrustpresse': { hot: 'chest shoulders', pose: (u) => ({
    hip: [102, 44], a: 114, n: 100, leg: feet(150), ...pressMachine([lerp(98, 121, u), lerp(84, 115, u)], [52, 112]),
    back: [bar([52, 2], [52, 114], 7), bar([38, 2], [134, 2], 4), bar([100, 34], [100, 2], 6), bar([52, 60], [72, 60], 5),
      bar([90, 40], [68, 90], 10, PAD, 0.9), bar([90, 35], [118, 37], 8, PAD, 0.9)],
  }) },
  'brustdruecken-kabel': { hot: 'chest arms', pose: (u) => ({
    hip: [110, 76], a: 80, leg: [feet(138, 5, [1, 0.3, 0]), feet(82, 5, [1, 0.3, 0])], foot: [0, -20],
    arm: to(lerp(128, 165, u), lerp(115, 118, u), [-0.7, -0.2, 1], 15), hold: 'grip',
    back: [bar([34, 0], [34, 168], 7), bar([24, 2], [46, 2], 4), disc([40, 132], 5)],
    gear: ({ near, far }) => [[far.hand[2] - 0.5, [bar([40, 132], far.hand, 1.4, METAL)]], [near.hand[2] - 0.5, [bar([40, 132], near.hand, 1.4, METAL)]]],
  }) },
  'landmine-press': { hot: 'shoulders chest arms', pose: (u) => {
    const anchor = [208, 5, 0], ang = lerp(127, 112, u), hand = polar(anchor, ang, 146);
    return {
      hip: [104, 77], a: 83, leg: [feet(126, 5, [1, 0.3, 0]), feet(80, 5, [1, 0.3, 0])], foot: [0, -15],
      arm: [to(hand[0], hand[1], [-0.3, -1, 0.4], 6), to(103, 84, [-1, 0, -0.3], 12)],
      back: [bar([196, 2], [222, 2], 5), disc(anchor, 4.5, METAL)],
      gear: ({ near }) => {
        const end = polar(near.hand, ang, 7), weight = polar(near.hand, ang, -13);
        return [[near.hand[2] - 0.3, [bar(anchor, [...end.slice(0, 2), near.hand[2]], 3.5, METAL), disc([...weight.slice(0, 2), near.hand[2]], 10), disc([...weight.slice(0, 2), near.hand[2]], 2.6, METAL)]]];
      },
    };
  } },
  'french-press': { down: true, hot: 'arms', pose: (u) => lying(u, {
    arm: fk(lerp(97, 101, u), lerp(94, 200, u)), gear: szBar,
  }) },
  'french-press-schraegbank': { down: true, hot: 'arms', pose: (u) => ({
    ...onIncline, arm: fk(lerp(90, 94, u), lerp(90, 196, u)), gear: szBar, back: incline,
  }) },
  'trizeps-kickback': { hot: 'arms', pose: (u) => {
    const arm = lerp(-90, -178, u);
    return { hip: [96, 77], a: 17, n: 14, leg: feet(108, 5, [1, 0.2, 0]), arm: fk(186, arm), hold: 'db' };
  } },
  'trizepsstrecken-kabel-ueber-kopf': { hot: 'arms', pose: (u) => ({
    hip: [112, 77], a: 68, n: 66, leg: [feet(140, 5, [1, 0.3, 0]), feet(84, 5, [1, 0.3, 0])], foot: [0, -15],
    arm: fk(lerp(68, 62, u), lerp(190, 52, u)), hold: 'rope', cableTo: [50, 134],
    back: [bar([42, 0], [42, 170], 7), bar([32, 2], [54, 2], 4), disc([50, 134], 5)],
  }) },
  trizepsmaschine: { hot: 'arms', pose: (u) => {
    const s = polar(polar([92, 45, 0], 82, BACK1), 82, BACK2), elbow = add(s, dir(-14), 27);
    return {
      hip: [92, 45], a: 82, leg: feet(134), arm: fk(-14, lerp(104, -8, u)), hold: 'grip',
      back: [bar([92, 34], [92, 2], 6), bar([66, 2], [168, 2], 4), bar([80, 37], [106, 37], 8, PAD, 0.9), bar([142, 70], [146, 2], 6),
        bar(add(s, [6, -14, 0]), add(elbow, [6, -8, 0]), 9, PAD, 0.9), bar(add(elbow, [6, -10, 0]), [142, 66], 5)],
      gear: ({ near, far }) => [
        [-50, [bar(far.elbow, far.hand, 3.5)]],
        [near.hand[2] - 0.4, [bar(near.elbow, near.hand, 3.5, METAL)]],
        [near.elbow[2] + 4, [disc(near.elbow, 4.5, METAL)]],
      ],
    };
  } },
  'dips-maschine': { down: true, hot: 'arms chest', tip: 'chest', pose: (u) => {
    const hip = lerp([113, 110], [108, 92], u), knee = [hip[0] + 3, hip[1] - 39.9];
    return {
      hip, a: lerp(85, 72, u), leg: fk(-86, 182), foot: 190, arm: to(122, 108, [-1, 0.3, 0.3], 15),
      back: [bar([172, 0], [172, 178], 8), bar([92, 2], [186, 2], 4), bar([172, 104], [146, 108], 5), bar([172, knee[1] - 12], [knee[0] - 8, knee[1] - 9], 5),
        bar([knee[0] - 34, knee[1] - 7], [knee[0] + 2, knee[1] - 7], 8, PAD, 0.9)],
      gear: ({ near, far }) => [
        [-40, [bar([146, 108, 0], far.hand, 4), bar(add(far.hand, [-7, 0, 0]), add(far.hand, [7, 0, 0]), 4.5, METAL)]],
        [near.hand[2] - 0.4, [bar([146, 108, 0], near.hand, 4), bar(add(near.hand, [-7, 0, 0]), add(near.hand, [7, 0, 0]), 4.5, METAL)]],
      ],
    };
  } },
  bankdips: { down: true, hot: 'arms', tip: 'hip', pose: (u) => ({
    hip: lerp([106, 45], [109, 23], u), a: 93, leg: feet(171), foot: 45,
    arm: to(98, 43, [-1, 0.3, 0.2], 12), back: bench(50, 101),
  }) },
};
