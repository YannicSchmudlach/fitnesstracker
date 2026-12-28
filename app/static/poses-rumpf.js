// Rumpfübungen: Crunches, Rotation, Ab-Rad, Gymnastikball und Halteübungen.
import {
  METAL, STEEL, PAD, INK, THIGH, SHIN, NECK, lerp, add, dir, polar, bar, disc, mat, plane,
  ball, tower, feet, fk, vec, to, shoulderOf, prone, pushup, tween, ON_MAT,
} from './figure-kit.js';

const shoulder = (hip, a, b) => shoulderOf([...hip, 0], a, b);
// Hände locker am Hinterkopf.
const behindHead = (hip, a, b, n) => {
  const h = polar(shoulder(hip, a, b), n, NECK);
  return to(h[0] + 4, h[1] - 2, [0.7, -0.15, 1], 13);
};
// Ab-Rad: die Hände halten die Achse.
const wheel = ({ near, far }) => [
  [far.hand[2] - 1, [disc(far.hand, 9, INK)]],
  [0, [bar(far.hand, near.hand, 3, METAL)]],
  [near.hand[2] + 1, [disc(near.hand, 9, STEEL), disc(near.hand, 2.6, METAL)]],
];
// Schienbeine liegen auf dem Gymnastikball.
const onBall = ({ near }) => [[-20, ball([near.ankle[0] + 2, 19, 0], 19)]];
// Seitstütz: Unterarm am Boden, Rumpf und Beine zwischen Schulter und Knöcheln.
const sidePlank = (u) => {
  const sh = lerp([68, 42.5], [64, 50], u), hipY = lerp(14, 39, u);
  const hip = [sh[0] + Math.sqrt(46 * 46 - (sh[1] - hipY) ** 2), hipY];
  const a = (Math.atan2(sh[1] - hipY, sh[0] - hip[0]) * 180) / Math.PI;
  // Beine als gerade Linie zu den Füßen, die beim Heben minimal mitrutschen.
  const line = (-Math.asin((hipY - 12) / 77.8) * 180) / Math.PI;
  return {
    view: 'front', slim: 0.72, tilt: 0.28, hip, a, n: a + 4,
    leg: [fk(line - 3, line - 3), fk(line + 3, line + 3)],
    foot: 0, arm: [{ to: [hip[0] - 118, hip[1] + 10, 4], pole: [0, 1, 0.2] }, vec([0, -1, 0], [-0.7, 0, 0.7])], back: [mat()],
  };
};

export default {
  'cable-crunches': { hot: 'abs', tip: 'head', pose: (u) => {
    const hip = lerp([100, 46], [93, 45], u), a = lerp(78, 46, u), b = lerp(74, -12, u), n = lerp(72, -40, u);
    const head = polar(shoulder(hip, a, b), n, NECK);
    return {
      hip, a, b, n, leg: to(64, 9, [1, -0.6, 0]), foot: 180, arm: to(head[0] + 9, head[1] + 1, [0.4, -1, 0.5], 6), hold: 'rope',
      back: [mat(44, 150), ...tower(188, 172), bar([188, 168], [166, 168], 4)], cableTo: [166, 164],
    };
  } },
  seitbeugen: { hot: 'abs', tip: 'head', pose: (u) => {
    const hip = [120, 80], a = lerp(77, 95, u), b = lerp(56, 110, u);
    const chest = shoulder(hip, a, b), s = add(chest, dir(b - 90), 15), head = polar(chest, b, NECK);
    return {
      view: 'front', hip, a, b, leg: to(12, 5, [0.2, 0, 1], 0),
      arm: [to(s[0] - 113, s[1] - 50, [1, 0, -0.3], 0), to(120 - head[0] + 9, head[1] + 1, [1, 0.3, -0.2], -3)], hold: 'dbNear',
    };
  } },
  'pallof-press': { hot: 'abs', pose: (u) => ({
    hip: [92, 76], a: 89, skew: 0.12, tilt: 0.5, leg: to(94, 5, [1, 0.2, 0], 13), arm: to(lerp(109, 142, u), 110, [-0.3, -1, 0.8], 2), hold: 'grip',
    // Der Turm steht seitlich hinter der Figur, das Kabel zieht quer.
    gear: ({ both }) => [
      [-70, [bar([112, 0, -80], [112, 140, -80], 7), bar([100, 1, -80], [126, 1, -80], 4), disc([112, 110, -80], 4.5, METAL)]],
      [-8, [bar([112, 110, -80], both, 1.6, METAL)]],
    ],
  }) },
  holzhacker: { hot: 'abs shoulders', pose: (u) => {
    const hand = lerp([82, 142], [139, 79], u);
    return {
      view: 'front', hip: lerp([119, 81.5], [123, 73], u), a: lerp(92, 82, u), b: lerp(104, 66, u), n: lerp(100, 70, u), twist: lerp(-28, 28, u),
      leg: to(19, 5, [0.5, 0, 1], 0),
      arm: [to(hand[0] - 120, hand[1], [0.2, -1, 0.3], 16), to(120 - hand[0], hand[1], [-0.2, -1, 0.3], 16)],
      back: [...tower(40, 170), bar([40, 166], [52, 166], 4)],
      gear: ({ both }) => [[30, [bar([52, 164, 0], both, 1.6, METAL), disc([52, 164, 0], 4.5), disc(both, 4, PAD)]]],
    };
  } },
  'ab-rad': { down: true, hot: 'abs', tip: 'head', pose: (u) => {
    const knee = [76, 7], t = lerp(98, 36, u), hip = polar([...knee, 0], t, THIGH).slice(0, 2);
    return {
      hip, a: lerp(16, 1, u), n: lerp(-6, 4, u), leg: fk(t + 180, 181), foot: 180,
      arm: to(lerp(118, 202, u), 10, [-0.3, 1, 0.5], 9), back: [mat(30, 224)], gear: wheel,
    };
  } },
  'ab-rad-stehend': { down: true, hot: 'abs shoulders', tip: 'head', pose: (u) => {
    const theta = lerp(93, 24, u), hip = polar([52, 5, 0], theta, THIGH + SHIN - 0.3).slice(0, 2);
    return {
      hip, a: lerp(-42, 3, u), n: lerp(-55, 6, u), leg: fk(theta + 180, theta + 180), foot: lerp(0, -55, u),
      arm: to(lerp(97, 212, u), 10, [-0.5, 1, 0.5], 9), back: [mat(30, 230)], gear: wheel,
    };
  } },
  'russian-twists': { hot: 'abs', pose: (u) => {
    // Füße angehoben, das Gewicht wandert von Hüfte zu Hüfte.
    const z = lerp(22, -22, u), floor = 14, y = floor + 34 + 8 * Math.sin(Math.PI * u);
    return {
      hip: [98, floor + 12], a: 122, n: 112, skew: 0.35, tilt: 0.6, twist: lerp(-45, 45, u), rest: [[0, floor + 3], [0, 1]],
      leg: to(162, floor + 14, [0, 1, 0], 7), foot: 15, arm: [to(112, y, [-0.3, -0.3, 1], z), to(112, y, [-0.3, -0.3, 1], -z)],
      back: [plane(36, 196, floor, 32)], gear: ({ both }) => [[both[2] + 3, [disc(both, 8), disc(both, 2.6, METAL)]]],
    };
  } },
  'v-ups': { hot: 'abs', pose: (u) => {
    const a = lerp(178, 122, u), arm = lerp(179, 14, u), leg = lerp(2, 50, u);
    return { rest: ON_MAT, hip: [118, 12], a, n: a, arm: fk(arm, arm), leg: fk(leg, leg), foot: lerp(40, 80, u), back: [mat(20, 210)] };
  } },
  'beinheben-liegend': { hot: 'abs', tip: 'foot', pose: (u) => {
    const leg = lerp(7, 91, u);
    return { rest: ON_MAT, hip: [112, 12], a: 180, n: 180, arm: fk(-4, 0), leg: fk(leg, leg), foot: leg + 55, back: [mat(36, 204)] };
  } },
  'fahrrad-crunches': { hot: 'abs', tip: 'foot', pose: (u) => {
    const hip = [116, 12], a = 170, b = 130, n = 120, h = polar(shoulder(hip, a, b), n, NECK);
    const leg = (k) => to(...add(lerp([138, 42], [192, 24], k), [0, 1, 0], 6 * Math.sin(Math.PI * k)).slice(0, 2), [0, 1, 0]);
    // Der Ellbogen der Gegenseite zum angezogenen Knie kommt nach vorn.
    const arm = (k) => to(h[0] + 4, h[1] - 2, lerp([-0.2, 0.1, 1], [1, -0.1, 0.25], k), 12);
    return {
      rest: ON_MAT, hip, a, b, n, skew: 0.5, tilt: 0.25, twist: lerp(-55, 55, u),
      leg: [leg(u), leg(1 - u)], foot: [lerp(20, 60, u), lerp(60, 20, u)], arm: [arm(u), arm(1 - u)], back: [mat(44, 210)],
    };
  } },
  'ball-crunches': { hot: 'abs', tip: 'head', pose: (u) => {
    const hip = [126, 53], a = lerp(181, 168, u), b = lerp(196, 132, u), n = lerp(202, 122, u);
    return {
      rest: [[92, 30], [-0.3, 0.95]], hip, a, b, n, leg: feet(168), arm: behindHead(hip, a, b, n),
      back: [mat(44, 196), ...ball([104, 25, 0], 25)],
    };
  } },
  'ball-knieziehen': { hot: 'abs', tip: 'foot', pose: (u) => {
    const ankle = lerp([43, 41], [101, 41], u);
    return {
      hip: lerp([120, 47], [122, 61], u), a: lerp(8, -8, u), n: lerp(6, -8, u), leg: to(ankle[0], ankle[1], [0.6, -1, 0]), foot: lerp(215, 195, u),
      arm: to(168, 4, [-1, 0.2, 0.5], 11), back: [mat()], gear: onBall,
    };
  } },
  'ball-pike': { hot: 'abs shoulders', tip: 'hip', pose: (u) => {
    const hip = lerp([120, 47], [138, 90], u), leg = lerp(186, 220, u);
    return {
      hip, a: lerp(8, -50, u), n: lerp(6, -72, u), leg: fk(leg, leg), foot: lerp(215, 250, u),
      arm: to(168, 4, [-1, 0.2, 0.5], 11), back: [mat()], gear: onBall,
    };
  } },
  'sit-ups': { hot: 'abs', tip: 'head', pose: (u) => {
    const hip = [108, 12], a = lerp(180, 80, u), b = lerp(180, 72, u);
    const h = add(add(shoulder(hip, a, b), dir(b - 90), 10), dir(b), -9);
    return {
      rest: ON_MAT, hip, a, b, n: b, leg: feet(150), arm: to(h[0], h[1], [...add(dir(a + 180), dir(a - 90), 0.4).slice(0, 2), 0.8], 3),
      back: [mat(40, 180)],
    };
  } },
  'sit-ups-schraegbank': { hot: 'abs', tip: 'head', pose: (u) => {
    const hip = [122, 54], a = lerp(201, 100, u), b = lerp(201, 86, u), n = lerp(198, 84, u);
    return {
      rest: [[100, 36], [-0.36, 0.93]], hip, a, b, n, leg: to(170, 52, [0, 1, 0]), foot: 20, arm: behindHead(hip, a, b, n),
      back: [bar([46, 13], [134, 46], 9, PAD, 0.9), bar([52, 12], [50, 1], 6), bar([130, 42], [130, 1], 7), bar([36, 2], [190, 2], 4),
        bar([134, 46], [172, 44], 5), bar([172, 62], [172, 1], 5)],
      front: [disc([167, 61, 12], 6.5, PAD), disc([163, 45, 12], 6.5, PAD)],
    };
  } },
  'flutter-kicks': { climb: true, hot: 'abs legs', tip: 'foot', pose: (u) => {
    const near = lerp(6, 18, u), far = lerp(18, 6, u);
    return {
      rest: ON_MAT, hip: [108, 13], a: 179, b: 168, n: 158, leg: [fk(near, near), fk(far, far)], foot: [near + 45, far + 45],
      arm: fk(-6, 2), back: [mat(36, 200)],
    };
  } },
  'toe-touches': { hot: 'abs', pose: (u) => {
    const a = lerp(180, 164, u), b = lerp(180, 126, u), arm = lerp(92, 54, u);
    return { rest: ON_MAT, hip: [122, 12], a, b, n: lerp(180, 118, u), leg: fk(91, 91), foot: 170, arm: fk(arm, arm), back: [mat(44, 160)] };
  } },
  'plank-schultertippen': { alternate: true, hot: 'abs shoulders', pose: (u, side = 0) => {
    // Schräg von vorn, damit zu sehen ist, welche Hand zur Gegenschulter geht.
    const P = prone(21.3, 48), floor = 15, hip = add(P.hip, [0, floor]).slice(0, 2), sh = shoulder(hip, 21.3);
    const hand = add(lerp([167, floor + 4], [sh[0] + 1, sh[1] - 5], u), [1, 0, 0], 12 * Math.sin(Math.PI * u));
    const stay = to(167, floor + 4, [-1, 0.25, 0.7], 13), tap = to(hand[0], hand[1], [-0.3, -1, 0.8], lerp(13, -7, u));
    return { ...P, hip, skew: 0.8, tilt: 0.6, arm: side ? [stay, tap] : [tap, stay], tipFar: !!side, back: [plane(28, 204, floor, 24)] };
  } },
  'seitstuetz-hueftheben': { hot: 'abs', tip: 'hip', pose: (u) => sidePlank(u) },
  bauchmaschine: { hot: 'abs', tip: 'head', pose: (u) => {
    const hip = [100, 48], a = lerp(96, 76, u), b = lerp(100, 34, u), n = lerp(98, 22, u);
    const s = shoulder(hip, a, b), front = add(s, dir(b - 90), 13);
    return {
      hip, a, b, n, leg: feet(146, 12), arm: to(front[0] + 4, front[1] + 3, [0.3, -1, 0.5], 12), hold: 'grip',
      back: [bar([86, 41], [118, 41], 8, PAD, 0.9), bar([100, 38], [100, 2], 7), bar([52, 2], [164, 2], 4), bar([66, 2], [66, 126], 7),
        bar([66, 68], [86, 56], 4), disc([86, 56], 5, METAL)],
      gear: () => [[30, [bar([86, 56, 0], add(front, [0, -6, 0]), 4, STEEL), disc(add(front, [0, -5, 0]), 7, PAD)]],
        [32, [disc([152, 15, 12], 6, PAD), bar([150, 14], [132, 2], 4)]]],
    };
  } },
  'knieheben-stuetz': { hot: 'abs', tip: 'foot', pose: (u) => {
    const thigh = lerp(-88, 16, u), shin = lerp(-90, -84, u);
    return {
      hip: [102, lerp(88, 90, u)], a: lerp(90, 94, u), leg: fk(thigh, shin), foot: lerp(-30, 0, u), arm: fk(-90, 0), hold: 'grip',
      back: [bar([72, 0], [72, 150], 7), bar([58, 2], [150, 2], 4), bar([87, 96], [87, 134], 9, PAD, 0.9), bar([72, 100], [104, 101], 4)],
      gear: ({ near, far }) => [far, near].map((L) => [L.hand[2] - 0.5, [bar(add(L.elbow, [-4, -5, 0]), add(L.hand, [-3, -5, 0]), 6, PAD, 0.9)]]),
    };
  } },
  superman: { hot: 'back glutes', tip: 'hand', pose: (u) => {
    const a = lerp(1, 17, u), arm = lerp(0, 24, u), leg = lerp(181, 160, u);
    return { hip: [106, 12], a, b: lerp(1, 24, u), n: lerp(0, 30, u), leg: fk(leg, leg), foot: leg + 10, arm: fk(arm, arm), back: [mat(24, 222)] };
  } },
  'bear-plank': { hold: true, hot: 'abs legs shoulders', tip: 'hip', pose: (u) => ({
    hip: [102, lerp(46, 52, u)], a: lerp(10, 2, u), n: 2, leg: to(66, lerp(11, 18, u), [0.6, -1, 0]), foot: -80,
    arm: to(149, 4, [-1, 0.2, 0.4], 11), back: [mat()],
  }) },
  'hohe-plank': { hold: true, hot: 'abs shoulders', tip: 'hip', pose: (u) => {
    const low = { hip: [119, 46], a: 12, leg: [265, 178] }, high = { hip: prone(21.3, 55).hip, a: 21.3, leg: [201.3, 201.3] };
    const P = tween(u, low, high);
    return { hip: P.hip, a: P.a, leg: fk(...P.leg), foot: -90, ...{ arm: pushup(21.3, 55, [174, 4]).arm }, back: [mat()] };
  } },
};
