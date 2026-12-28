// Rücken: Kreuzheben, Rudern, Züge, Reverse Flys, Shrugs, Rückenstrecker.
import {
  METAL, PAD, INK, THIGH, SHIN, lerp, add, dir, polar, bar, box, disc,
  plate, tower, dbBar, feet, fk, vec, to, hanging, shoulderOf, lying,
} from './figure-kit.js';

// Stange in den Händen, Schultern bleiben senkrecht über bzw. vor ihr.
const pull = (u, hip, a, x, dx, len, extra) => ({
  hip, a, leg: feet(x, 5, [1, 0.3, 0]), arm: to(...hanging(shoulderOf([...hip, 0], a), dx, len), [-1, 0, 0.2], 10), hold: 'plate', ...extra,
});

// Langhantel von vorn: Stange quer, Scheiben als Kanten.
const frontBar = ({ near, far }) => {
  const y = (near.hand[1] + far.hand[1]) / 2, z = near.hand[2] + 4;
  return [[z, [bar([54, y, z], [186, y, z], 3, METAL), ...[58, 182].map((x) => bar([x, y - 12, z], [x, y + 12, z], 7))]]];
};

// Schultern hochziehen: Arme bleiben lang, Gewicht steigt mit.
const shrug = (u, hand, barbell) => ({
  view: 'front', tilt: 0.1, hip: [120, 82], leg: to(11, 5, [0.2, 0, 1], 0), shrug: lerp(0, 8, u),
  arm: to(hand, 77.5 + 8 * u, [1, 0, -0.3], 3), ...(barbell ? { gear: frontBar } : { hold: 'db' }),
});

// Schrägbank, auf der man mit der Brust liegt.
const PRONE_HIP = [92, 68];
const under = (along, off = 14) => add(polar(PRONE_HIP, 40, along), dir(-50), off).slice(0, 2);
const proneBench = [
  bar(under(20), [under(20)[0], 2], 6), bar([76, 2], [150, 2], 4), bar(under(42), [146, 2], 5), bar(under(2), under(44), 9, PAD, 0.9),
];
const onIncline = (over) => ({ hip: PRONE_HIP, a: 40, n: 40, leg: feet(48, 5, [1, -0.2, 0]), back: proneBench, ...over });

export default {
  kreuzheben: { hot: 'back glutes legs', pose: (u) => pull(u, lerp([84, 51], [112, 82.5], u), lerp(23, 90, u), 112, lerp(-3, 8, u), 50.3) },
  'sumo-kreuzheben': { hot: 'glutes legs back', tip: 'hip', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120, lerp(24, 74, u)], leg: to(39, 5, [1, 0.3, 0.35], 0), foot: 0,
    arm: to(11, lerp(20, 70, u), [1, 0, -0.3], 8), gear: frontBar,
  }) },
  'trap-bar-kreuzheben': { hot: 'legs glutes back', tip: 'hand', pose: (u) => {
    const y = lerp(35, 77, u);
    return {
      view: 'front', tilt: 0.3, hip: [120, lerp(39, 82, u)], leg: to(12, 5, [0.5, 0.3, 1], 0), arm: to(24, y, [1, 0, -0.3], 0),
      // Sechseck-Rahmen um die Person, die Griffe sitzen erhöht.
      gear: ({ near, far }) => {
        const h = y - 17, P = [[34, 0], [16, 22], [-16, 22], [-34, 0], [-16, -22], [16, -22], [34, 0]].map(([x, z]) => [120 + x, h, z]);
        const edges = (i) => i.map((k) => bar(P[k], P[k + 1], 3.5, METAL));
        const sleeves = [1, -1].flatMap((s) => [bar([120 + 34 * s, h, 0], [120 + 58 * s, h, 0], 4, METAL), bar([120 + 50 * s, h - 17, 0], [120 + 50 * s, h + 17, 0], 8)]);
        const grips = [near, far].flatMap((L) => [bar(add(L.hand, [0, 0, -9]), add(L.hand, [0, 0, 9]), 3.5, METAL), bar([L.hand[0], h, 9], add(L.hand, [0, 0, 9]), 2.5, METAL)]);
        return [[-40, edges([3, 4, 5])], [50, [...edges([0, 1, 2]), ...sleeves]], [6, grips]];
      },
    };
  } },
  'rack-pulls': { hot: 'back glutes', tip: 'hand', pose: (u) => pull(u, lerp([97, 71], [112, 82.5], u), lerp(40, 90, u), 112, lerp(4, 8, u), 50.3, {
    back: [bar([98, 0], [98, 150], 5), bar([180, 0], [180, 150], 5), bar([98, 148], [180, 148], 4), bar([98, 45], [180, 45], 4, METAL)],
  }) },
  'rumaenisches-kreuzheben-langhantel': { down: true, hot: 'glutes legs', tip: 'chest', pose: (u) => pull(u, lerp([117, 82.3], [93, 77], u), lerp(90, 14, u), 117, lerp(7, -11, u), 49) },
  langhantelrudern: { hot: 'back', pose: (u) => ({
    hip: [94, 73], a: 28, leg: feet(108, 5, [1, 0.3, 0]), arm: to(...lerp([137, 45], [119, 80], u), [-1, 0.6, 0.35], 11), hold: 'plate',
  }) },
  'pendlay-rudern': { hot: 'back', pose: (u) => ({
    hip: [90, 62], a: 4, leg: feet(108, 5, [1, 0.3, 0]), arm: to(...lerp([138, 16], [129, 54], u), [-1, 0.8, 0.5], 13), hold: 'plate',
  }) },
  't-bar-rudern': { hot: 'back', pose: (u) => ({
    hip: [98, 68], a: 36, leg: feet(112, 5, [1, 0.3, 0]), arm: to(...lerp([137, 48], [124, 75], u), [-1, 0.5, 0.3], 5),
    gear: ({ near }) => {
      const h = [near.hand[0], near.hand[1], 0], pivot = [34, 5, 0], end = add(pivot, add(h, pivot, -1), 1.2);
      return [[-1, [bar(pivot, end, 4.5, METAL), disc(pivot, 5), ...plate(add(pivot, add(h, pivot, -1), 1.13))]],
        [near.hand[2] + 1, [bar(add(h, [-5, 0, 0]), add(h, [5, 0, 0]), 4.5, METAL)]]];
    },
  }) },
  'rudern-brustgestuetzt': { hot: 'back', pose: (u) => onIncline({ arm: to(...lerp([130, 48.5], [114, 80], u), [-1, 0.7, 0.3], 11), hold: 'db' }) },
  rudermaschine: { hot: 'back', pose: (u) => ({
    hip: [92, 45], a: 87, leg: feet(134), arm: to(...lerp([143, 82], [103, 76], u), [-1, -0.3, 0.45], 9), hold: 'grip',
    back: [bar([80, 39], [106, 39], 8, PAD, 0.9), bar([92, 36], [92, 2], 6), bar([70, 2], [180, 2], 4), bar([110, 72], [152, 58], 5), bar([152, 58], [156, 2], 6), bar([109, 66], [111, 90], 9, PAD, 0.9)],
    gear: ({ near, far }) => [far, near].map((L, i) => [i ? L.hand[2] - 0.5 : -20, [bar([160, 8, L.hand[2]], L.hand, 3.5, METAL), disc([160, 8, L.hand[2]], 4)]]),
  }) },
  'rudern-kabel-einarmig': { hot: 'back', pose: (u) => ({
    hip: [102, 72], a: 74, twist: lerp(52, -55, u), skew: 0.7, tilt: 0.25, leg: [feet(76, 5, [1, 0.2, 0]), feet(134, 5, [1, 0.4, 0])],
    arm: [to(...lerp([169, 98], [110, 90], u), [-1, -0.3, 0.4], 11), to(124, 78, [-1, 0.3, -0.5])],
    back: tower(196, 112), cableTo: [190, 86],
  }) },
  'latzug-eng': { hot: 'back arms', pose: (u) => ({
    hip: [108, 45], a: lerp(94, 104, u), leg: feet(150), arm: to(...lerp([117, 139], [113, 93], u), [0.1, -1, 0.5], 4),
    back: [bar([94, 39], [124, 39], 8, PAD, 0.9), bar([108, 36], [108, 2], 6), bar([80, 2], [184, 2], 4), bar([178, 2], [178, 182], 6), bar([124, 182], [178, 182], 5), disc([126, 176], 5)],
    front: [bar([136, 57, 12], [152, 57, 12], 9, PAD, 0.9), bar([152, 57, 12], [178, 57], 4)],
    gear: ({ near, far }) => {
      const m = lerp(near.hand, far.hand, 0.5), ring = add(m, [1, 11, 0]);
      return [[near.hand[2] + 1, [bar(far.hand, ring, 3, METAL), bar(near.hand, ring, 3, METAL)]], [-2, [bar(ring, [126, 176, 0], 1.4, METAL)]]];
    },
  }) },
  'ueberzuege-kabel': { hot: 'back', pose: (u) => {
    const a = lerp(36, -76, u);
    return { hip: [94, 79], a: 68, leg: feet(104, 5, [1, 0.3, 0]), arm: fk(a + 4, a - 4), hold: 'grip', back: tower(196, 178), cableTo: [188, 170] };
  } },
  'ueberzuege-bank': { down: true, hot: 'back chest', pose: (u) => lying(u, {
    arm: fk(lerp(94, 166, u), lerp(84, 190, u)),
    // Die Hantel liegt in Verlängerung der Unterarme.
    gear: ({ near, both }) => {
      const d = (Math.atan2(near.hand[1] - near.elbow[1], near.hand[0] - near.elbow[0]) * 180) / Math.PI;
      return [[20, dbBar(polar(both, d, 3), d, 8)]];
    },
  }) },
  klimmzugmaschine: { hot: 'back arms', tip: 'chest', pose: (u) => {
    const hip = lerp([120, 80], [116, 128], u);
    return {
      hip, a: 88, leg: fk(-80, -178), foot: 190, arm: to(132, 176, [0.5, -1, 0.5], 14),
      back: [bar([188, 0], [188, 188], 7), bar([60, 2], [196, 2], 4), bar([132, 176], [188, 182], 5), box(178, 20, 198, 60, INK)],
      gear: ({ near }) => {
        const y = near.knee[1] - 9, x = near.knee[0];
        return [[-30, [bar([x, y - 2], [188, y - 8], 5), bar([x - 16, y], [x + 8, y], 8, PAD, 0.9)]], [near.hand[2] - 0.5, [disc(near.hand, 3.5, METAL)]]];
      },
    };
  } },
  'reverse-flys': { hot: 'back shoulders', pose: (u) => ({
    hip: [100, 72], a: 18, skew: 0.9, tilt: 0.2, leg: feet(112, 5, [1, 0.3, 0]),
    arm: vec(lerp([0.12, -1, 0.1], [0.05, -0.12, 1], u), lerp([0.3, -1, -0.05], [0.18, -0.12, 1], u)), hold: 'db',
  }) },
  'reverse-butterfly': { hot: 'back shoulders', pose: (u) => ({
    hip: [100, 45], a: 89, skew: 0.8, tilt: 0.45, leg: feet(137),
    arm: vec(lerp([1, -0.03, 0.08], [-0.2, -0.03, 1], u), lerp([1, 0, -0.12], [0.1, 0, 1], u)), hold: 'grip',
    back: [bar([86, 39], [114, 39], 8, PAD, 0.9), bar([100, 36], [100, 2], 6), bar([80, 2], [170, 2], 4), bar([154, 2], [154, 146], 7), bar([116, 146], [154, 146], 5), bar([116, 70], [154, 70], 5)],
    gear: ({ near, far }) => [far, near].map((L) => [-20, [bar([116, 146, 0], add(L.hand, [0, 6, 0]), 2.6, METAL)]]).concat([[0.6, [bar([113, 66, 0], [113, 92, 0], 8, PAD, 0.9)]]]),
  }) },
  'reverse-flys-kabel': { hot: 'back shoulders', pose: (u) => ({
    view: 'front', tilt: 0.14, hip: [120, 82], leg: to(14, 5, [0.2, 0, 1], 0),
    arm: vec(lerp([-0.55, -0.02, 1], [1, -0.02, 0.05], u), lerp([-0.45, 0, 1], [1, 0.02, 0.05], u)),
    back: [...[24, 216].flatMap((x) => [bar([x, 0], [x, 160], 7), bar([x - 10, 2], [x + 10, 2], 4)])],
    gear: ({ near, far }) => [[near.hand[2] - 0.2, [[near, 26], [far, 214]].flatMap(([L, x]) => [bar([x, 134, 0], L.hand, 1.4, METAL), disc([x, 134, 0], 4.5), disc(L.hand, 3.6, PAD)])]],
  }) },
  'reverse-flys-schraegbank': { hot: 'back shoulders', pose: (u) => onIncline({
    skew: 0.9, tilt: 0.2, hold: 'db',
    arm: vec(lerp([0.1, -1, 0.08], [0.05, -0.08, 1], u), lerp([0.22, -1, -0.05], [0.2, -0.05, 1], u)),
  }) },
  shrugs: { hot: 'shoulders', tip: 'hand', pose: (u) => shrug(u, 22, false) },
  'shrugs-langhantel': { hot: 'shoulders', tip: 'hand', pose: (u) => shrug(u, 19, true) },
  hyperextensions: { hot: 'back glutes', tip: 'head', pose: (u) => {
    const ankle = [66, 26, 0], hip = polar(ankle, 45, THIGH + SHIN - 0.2), a = lerp(-42, 45, u);
    const s = shoulderOf(hip, a), grip = add(add(s, dir(a), -11), dir(a - 90), 10);
    const pad = (along) => add(polar(ankle, 45, along), dir(-45), 13).slice(0, 2);
    return {
      hip: hip.slice(0, 2), a, leg: fk(225, 225), foot: -45, arm: to(grip[0], grip[1], [-0.3, -1, 0.5], 3),
      back: [bar(pad(50), pad(72), 10, PAD, 0.9), bar(pad(60), [pad(60)[0], 2], 6), bar([50, 2], [160, 2], 4), bar([52, 30], [pad(60)[0], 14], 5),
        bar([50, 32], [68, 10], 5, METAL)],
      front: [disc([58, 31, 10], 6, PAD)],
    };
  } },
  'reverse-hyperextensions': { hot: 'glutes back', tip: 'foot', pose: (u) => {
    const leg = lerp(-94, -181, u);
    return {
      hip: [108, 86], a: 0, n: 4, leg: fk(leg, leg), foot: lerp(-4, -90, u), arm: to(166, 68, [-0.5, -0.3, 1], 13),
      back: [bar([120, 72], [120, 2], 7), bar([164, 72], [164, 2], 7), bar([106, 2], [180, 2], 4), bar([112, 73], [172, 73], 9, PAD, 0.9)],
    };
  } },
};
