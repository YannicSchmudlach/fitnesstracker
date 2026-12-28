// Weitere Beinübungen: Kniebeuge-Varianten, Maschinen, Beinbeuger, Waden und Sprünge.
import {
  METAL, PAD, THIGH, SHIN, BACK1, BACK2, lerp, add, dir, polar, bar, box, disc, mat, step, tower, cable, wall,
  inward, fk, to, feet, tween, stance, shoulderOf,
} from './figure-kit.js';

const shoulder = (P) => shoulderOf([...P.hip, 0], P.a);
/** Langhantel hinten auf den Schultern, Hände greifen an die Stange. */
const backBar = (P) => {
  const bb = add(shoulder(P), dir(P.a + 90), 10);
  return { ...P, arm: to(bb[0] + 5, bb[1] - 2, [-0.3, -1, 0.25], 19), bb };
};
/** Ferse heben und senken um den Fußballen; angle = Richtung Ballen -> Knöchel. */
const onToes = (toe, angle) => ({ ankle: polar([...toe, 0], angle, 9.5), foot: angle - 167 });
/** Beinpresse: Sitz, Rahmen und Fußplatte (Mitte face, quer zur Schubrichtung 35°). */
const pressBack = (face, from = -20, len = 22) => [
  bar([79, 30], [42, 68], 10, PAD, 0.9), bar([74, 29], [96, 29], 8, PAD, 0.9), bar([78, 24], [78, 2], 7), bar([40, 2], [200, 2], 4),
  bar([104, 22], [180, 75], 5), bar([180, 75], [180, 2], 5), bar(polar(face, 125, from), polar(face, 125, len), 7, METAL),
];
const PRESS = { rest: [[84, 34], [0.72, 0.7]], hip: [80, 42], a: 135 };
/** Schräge Trittplatte unter einem Fuß. */
const footPlate = (ankle, angle) => {
  const c = polar(polar([ankle[0], ankle[1], 0], angle - 90, 8), angle, 3);
  return [bar(polar(c, angle, -16), polar(c, angle, 18), 5, METAL), bar(c, [c[0] + 8, 2], 4)];
};

export default {
  frontkniebeugen: { down: true, hot: 'legs abs', tip: 'hip', pose: (u) => {
    const P = stance(u, [121, 82.7], [102, 46], 89, 72), s = shoulder(P);
    // Oberarme zeigen nach vorn, die Stange liegt auf den vorderen Schultern.
    return { ...P, arm: fk(-14, 168), bb: [s[0] + 4, s[1] - 2, 0] };
  } },
  'kniebeugen-multipresse': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    // Die Stange läuft senkrecht in der Führung, die Hüfte folgt ihr.
    const a = lerp(88, 70, u), x = 112 - (46 * Math.cos((a * Math.PI) / 180) + 10 * Math.cos(((a + 90) * Math.PI) / 180));
    const P = backBar({ hip: [x, lerp(82, 47, u)], a, leg: feet(131, 5, [1, 0.3, 0]) });
    return {
      ...P, back: [bar([105, 2], [105, 184], 5, METAL), bar([92, 2], [152, 2], 4), bar([94, 184], [130, 184], 4), bar([105, P.bb[1]], [P.bb[0], P.bb[1]], 4)],
    };
  } },
  'hack-squat': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const hip = lerp([111, 85], [128, 58], u), a = 121;
    const s = shoulderOf([...hip, 0], a), pad = (p, k) => polar(p, a + 90, k);
    return {
      hip, a, leg: to(150, 22, [1, 0.6, 0]), foot: 32, arm: to(s[0] + 9, s[1] - 1, [0.2, -1, 0.4], 14),
      back: [bar([66, 160], [142, 34], 5), bar([60, 160], [60, 2], 4), bar([50, 2], [190, 2], 4), ...footPlate([150, 22], 32),
        bar(pad([...hip, 0], 12), pad(s, 12), 9, PAD, 0.9)],
      front: [disc([s[0] + 2, s[1] + 9, 10], 6, PAD)],
    };
  } },
  'pendulum-squat': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    // Die Schultern schwingen im Bogen um den Drehpunkt des Pendelarms.
    const pivot = [38, 132, 0], s = polar(pivot, lerp(-6, -37, u), 64), a = lerp(97, 100, u);
    const hip = polar(s, a + 180, 46), pad = add(s, [-2, 9, 0]);
    return {
      hip: hip.slice(0, 2), a, leg: to(128, 9, [1, 0.5, 0]), foot: 16, arm: to(s[0] + 11, s[1] - 2, [0.2, -1, 0.4], 14),
      back: [bar([38, 2], [38, 132], 7), bar([24, 2], [176, 2], 4), ...footPlate([128, 9], 16), bar(pivot, pad, 5, METAL),
        disc(polar(pivot, lerp(-6, -37, u) + 6, 30), 13), disc(pivot, 5, METAL), bar(polar(hip, a + 90, 12), polar(s, a + 90, 12), 8, PAD, 0.9)],
      front: [disc([pad[0] + 3, pad[1], 10], 6, PAD)],
    };
  } },
  'box-squats': { down: true, hot: 'glutes legs', tip: 'hip', pose: (u) =>
    ({ ...backBar(stance(u, [119, 82.6], [83, 47.5], 88, 60, 122)), back: step(62, 96, 38) }) },
  'sumo-squats': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const y = lerp(77, 48, u);
    return {
      view: 'front', tilt: 0.12, hip: [120, y], leg: to(34, 5, [1, 0.25, 0.25], 0), foot: 0,
      arm: to(3, y - 3, [1, 0, 0.2], 6), hold: 'dbUp',
    };
  } },
  'sissy-squats': { down: true, hot: 'legs', tip: 'hip', pose: (u) => {
    const { ankle, foot } = onToes([132, 3], lerp(167, 122, u));
    const knee = polar(ankle, lerp(91, 36, u), SHIN), a = lerp(92, 138, u), hip = polar(knee, a, THIGH - 0.2);
    return {
      hip: hip.slice(0, 2), a, leg: to(ankle[0], ankle[1], [1, 0.1, 0]), foot, arm: to(137, 90, [0, -1, 0.3], 10),
      back: [bar([140, 2], [140, 92], 6), bar([128, 2], [156, 2], 4), disc([138, 91], 4, METAL)],
    };
  } },
  'ausfallschritte-gehen': { alternate: true, down: true, hot: 'legs glutes', tip: 'hip', pose: (u, side = 0) => {
    const hip = lerp([78, 82.5], [116, 47], u);
    const lead = feet(lerp(80, 152, u), 5 + 20 * Math.sin(Math.PI * u), [1, 0.4, 0]);
    const rear = feet(lerp(76, 78, u), lerp(5, 16, u), [1, -0.5, 0]);
    return {
      hip, a: 90, arm: to(hip[0], hip[1] + BACK1 + BACK2 - 50.8, [-1, 0, 0.2], 11), hold: 'db',
      leg: side ? [rear, lead] : [lead, rear], foot: side ? [lerp(0, -65, u), 0] : [0, lerp(0, -65, u)], tipFar: !!side,
      back: [96, 130, 164].map((x) => inward([x, -5, 0], [x + 20, -5, 0])),
    };
  } },
  'seitliche-ausfallschritte': { alternate: true, down: true, hot: 'legs glutes', tip: 'hip', pose: (u, side = 0) => {
    const s = side ? -1 : 1, hip = lerp([120, 68], [120 + 20 * s, 47], u);
    return {
      view: 'front', tilt: 0.16, hip, a: 90, leg: to(52, 5, [0.5, 0.35, 1], 0), foot: 0,
      arm: [1, -1].map((m) => to((hip[0] - 120) * m + 3, hip[1] + 26, [1, -0.6, 0], 20)),
      back: [mat()],
    };
  } },
  'step-ups': { hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const P = tween(u,
      { x: 118, y: 73, a: 74, fx: 110, fy: 5, foot: 0 },
      { x: 139, y: 101, a: 78, fx: 122, fy: 36, foot: -35 },
      { x: 150, y: 118.6, a: 89, fx: 147, fy: 41, foot: 0 });
    return {
      hip: [P.x, P.y], a: P.a, leg: [feet(152, 41, [1, 0.5, 0]), feet(P.fx, P.fy, [1, 0.2, 0])], foot: [0, P.foot],
      arm: to(...add(shoulderOf([P.x, P.y, 0], P.a), [1, -50.6, 0]).slice(0, 2), [-1, 0, 0.2], 11), hold: 'db',
      back: step(136, 184, 36),
    };
  } },
  'beinpresse-einbeinig': { down: true, hot: 'legs glutes', tip: 'foot', pose: (u) => {
    const ankle = polar([80, 42, 0], 35, lerp(76, 49, u));
    return {
      ...PRESS, leg: [to(ankle[0], ankle[1], [-0.6, 1, 0]), to(122, 8, [0.3, 1, 0])], foot: [125, 0],
      arm: to(86, 44, [-1, 0, 0.4], 14), back: pressBack(polar(ankle, 35, 8)),
    };
  } },
  'beinbeuger-liegend': { hot: 'legs', tip: 'foot', pose: (u) => {
    const knee = [65, 50, 0], shin = lerp(182, 68, u), ankle = polar(knee, shin, SHIN);
    const roll = polar(polar(ankle, shin + 180, 4), shin - 90, 9);
    return {
      hip: [105, 50], a: 0, n: 4, leg: fk(180, shin), foot: shin + 90, arm: to(156, 27, [-0.4, -0.2, 1], 12),
      rest: [[0, 42], [0, 1]],
      back: [bar([74, 40], [70, 2], 6), bar([150, 40], [154, 2], 6), bar([54, 2], [176, 2], 4), bar([68, 41], [160, 41], 9, PAD, 0.9),
        bar([150, 27], [164, 27], 4, METAL), bar(knee, roll, 4, METAL)],
      front: [disc([roll[0], roll[1], 12], 6.5, PAD)],
    };
  } },
  'beinbeuger-kabel': { hot: 'legs', tip: 'foot', pose: (u) => {
    const shin = lerp(-93, -188, u);
    return {
      hip: [117, 83], a: 76, leg: [fk(-92, shin), feet(122, 5, [1, 0.2, 0])], foot: [shin + 90, 0],
      arm: to(172, 112, [0, -1, 0.3], 10), back: tower(178, 140),
      gear: ({ near }) => [[near.ankle[2] - 0.5, cable([172, 12, 0], near.ankle)], [near.ankle[2] + 3, [disc(near.ankle, 4.5, PAD)]]],
    };
  } },
  'good-mornings': { down: true, hot: 'glutes legs back', tip: 'chest', pose: (u) => {
    const P = backBar(stance(u, [118, 82.3], [97, 79.5], 89, 12));
    return { ...P, n: lerp(89, 22, u) };
  } },
  'nordic-curls': { down: true, hot: 'legs', tip: 'head', slow: 1.5, pose: (u) => {
    const knee = [94, 9, 0], a = lerp(90, 24, u), hip = polar(knee, a, THIGH), s = polar(hip, a, 46);
    const hand = add(s, lerp([13, -10, 0], [12, -41, 0], u));
    return {
      hip: hip.slice(0, 2), a, leg: fk(a + 180, 180), foot: 180, arm: to(hand[0], Math.max(5, hand[1]), [-0.4, -0.5, 1], 13),
      back: [mat(), bar([46, 2], [46, 26], 6), bar([36, 2], [66, 2], 4)],
      front: [disc([57, 19, 10], 7, PAD)],
    };
  } },
  'reverse-nordic-curls': { down: true, hot: 'legs', tip: 'head', slow: 1.3, pose: (u) => {
    const a = lerp(90, 137, u), hip = polar([128, 9, 0], a, THIGH);
    return { hip: hip.slice(0, 2), a, leg: fk(a + 180, 180), foot: 180, arm: fk(a - 97, a - 88), back: [mat()] };
  } },
  'glute-ham-raise': { hot: 'legs glutes', tip: 'head', pose: (u) => {
    const knee = [106, 62, 0], a = lerp(-4, 86, u), hip = polar(knee, a, THIGH), s = polar(hip, a, 46);
    const hand = add(polar(s, a + 180, 8), dir(a - 90), 12);
    return {
      hip: hip.slice(0, 2), a, leg: fk(a + 180, 180), foot: 270, arm: to(hand[0], hand[1], [0.2, -1, 0.8], 7),
      back: [bar([118, 40], [124, 2], 7), bar([68, 48], [60, 2], 6), bar([44, 2], [142, 2], 4), bar([60, 48], [116, 40], 5),
        bar([59, 44], [59, 76], 6, METAL), disc([116, 42], 14, PAD)],
      front: [disc([72, 72, 10], 5.5, PAD), disc([72, 52, 10], 5.5, PAD)],
    };
  } },
  'wadenheben-maschine': { hot: 'calves', tip: 'head', pose: (u) => {
    const { ankle, foot } = onToes([126, 16], lerp(188, 112, u));
    const hip = [ankle[0], ankle[1] + 77.9], s = shoulderOf([...hip, 0], 90);
    return {
      hip, leg: to(ankle[0], ankle[1], [1, 0, 0]), foot, arm: to(s[0] + 13, s[1] - 1, [0.2, -1, 0.3], 14),
      back: [...step(124, 156, 11), bar([66, 2], [66, 178], 7), bar([54, 2], [130, 2], 4), bar([66, s[1] + 8], [s[0] - 4, s[1] + 5], 6, METAL), box(58, 90, 74, 116, PAD)],
      front: [bar([s[0] - 9, s[1] + 3, 10], [s[0] + 7, s[1] + 3, 10], 9, PAD)],
    };
  } },
  'wadenheben-sitzend': { hot: 'calves', tip: 'hand', pose: (u) => {
    const { ankle, foot } = onToes([141, 15], lerp(190, 118, u));
    // Kniehöhe folgt dem Knöchel (Unterschenkel fast senkrecht), das Polster liegt darauf.
    const hip = [98, 50], y = ankle[1] + 37.6;
    const knee = [hip[0] + Math.sqrt(THIGH * THIGH - (y - hip[1]) ** 2), y];
    const pad = [knee[0] - 7, knee[1] + 11];
    return {
      hip, a: 88, leg: to(ankle[0], ankle[1], [1, 0.6, 0]), foot, arm: to(pad[0] - 2, pad[1] + 4, [-0.5, -1, 0.5], 13),
      back: [...step(139, 168, 10), bar([100, 44], [100, 2], 7), bar([82, 2], [186, 2], 4), bar([84, 43], [114, 43], 8, PAD, 0.9),
        bar([pad[0], pad[1] + 2], [180, pad[1] - 6], 4, METAL), bar([180, pad[1] - 6], [180, 2], 4)],
      front: [bar([pad[0] - 6, pad[1], 10], [pad[0] + 7, pad[1], 10], 9, PAD), disc([170, pad[1] - 4, 12], 13)],
    };
  } },
  'wadenheben-beinpresse': { hot: 'calves', tip: 'foot', pose: (u) => {
    const ankle = polar([80, 42, 0], 35, 76.5), foot = lerp(140, 72, u);
    // Nur der Fußballen liegt auf der Unterkante der Platte, die Ferse hängt frei.
    const ball = polar(polar(ankle, foot, 10), foot - 90, 6);
    const reach = (ball[0] - ankle[0]) * Math.cos((35 * Math.PI) / 180) + (ball[1] - ankle[1]) * Math.sin((35 * Math.PI) / 180);
    const side = (ball[0] - ankle[0]) * Math.cos((125 * Math.PI) / 180) + (ball[1] - ankle[1]) * Math.sin((125 * Math.PI) / 180);
    const face = polar(ankle, 35, reach + 2.5);
    return { ...PRESS, leg: to(ankle[0], ankle[1], [-0.6, 1, 0]), foot, arm: to(86, 44, [-1, 0, 0.4], 14), back: pressBack(face, side - 15, side + 13) };
  } },
  'donkey-wadenheben': { hot: 'calves', tip: 'hip', pose: (u) => {
    const { ankle, foot } = onToes([104, 16], lerp(188, 112, u));
    const hip = [ankle[0] - 1, ankle[1] + 77.8], a = lerp(6, 0, u);
    const load = [hip[0] + 11, hip[1] + 14];
    return {
      hip, a, n: 12, leg: to(ankle[0], ankle[1], [1, 0, 0]), foot, arm: to(174, 74, [-0.2, -1, 0.1], 9),
      back: [...step(102, 132, 11), bar([160, 68], [160, 2], 6), bar([146, 2], [188, 2], 4), bar([140, 68], [182, 68], 8, PAD, 0.9),
        bar([40, 2], [40, load[1] - 6], 6), bar([28, 2], [56, 2], 4), bar([40, load[1] - 6], [load[0], load[1]], 5, METAL)],
      front: [disc([60, load[1] - 2, 10], 12), bar([load[0] - 10, load[1] - 2, 10], [load[0] + 9, load[1] - 2, 10], 8, PAD)],
    };
  } },
  schienbeinheben: { hot: 'calves', tip: 'head', pose: (u) => {
    // Fersen bleiben am Boden, nur die Fußspitzen kommen hoch; der Pfeil dort zeigt die Richtung.
    const lift = lerp(0, 34, u), ankle = polar([127, 1, 0], 45 + lift, 6);
    return {
      hip: [102, 76], a: 93, leg: to(ankle[0], ankle[1], [1, 0.4, 0]), foot: lift, arm: fk(-91, -87), back: wall(62, 91, 160),
      front: [inward([160, 8], [156, 26])],
    };
  } },
  'squat-jumps': { hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const P = tween(u,
      { x: 103, y: 50, a: 52, ax: 119, ay: 5, foot: 0, up: -140, low: -125 },
      { x: 121, y: 89, a: 86, ax: 120, ay: 13, foot: -35, up: -30, low: 0 },
      { x: 121, y: 112, a: 91, ax: 118, ay: 35, foot: -55, up: 75, low: 88 });
    return {
      hip: [P.x, P.y], a: P.a, leg: feet(P.ax, P.ay, [1, 0.3, 0]), foot: P.foot, arm: fk(P.up, P.low),
      back: [-14, 0, 14].map((d) => bar([120 + d, 2], [120 + d * 1.9, 9], 2, METAL)),
    };
  } },
  'box-jumps': { loop: 5, main: 0.32, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    // Kreislauf: Stand, Ausholen, Absprung, Flug, Landung, Aufrichten, einzeln absteigen.
    const K = (x, y, a, near, far, up, low) => ({ x, y, a, near, far, up, low });
    // Zeitpunkte: weite Wege bekommen mehr Zeit; der Stand oben liegt auf 0,5, damit der Bildausschnitt ihn mitmisst.
    const T = [0, 0.07, 0.21, 0.32, 0.41, 0.5, 0.63, 0.72, 0.87, 1], i = Math.max(0, T.findIndex((t) => t >= u) - 1);
    const P = tween((i + (u - T[i]) / (T[i + 1] - T[i])) / 9, K(66, 82, 88, [68, 5], [68, 5], -92, -88), K(56, 54, 52, [72, 5], [72, 5], -125, -112), K(84, 92, 70, [88, 24], [88, 24], -50, -30),
      K(108, 118, 66, [115, 70], [115, 70], -5, 35), K(142, 93, 62, [156, 45], [156, 45], -20, 5), K(155, 122, 88, [156, 45], [156, 45], -92, -88),
      K(128, 97, 78, [156, 45], [114, 24], -92, -88), K(104, 76, 82, [150, 48], [96, 5], -92, -88), K(82, 80, 88, [96, 24], [84, 5], -92, -88), K(66, 82, 88, [68, 5], [68, 5], -92, -88));
    return { hip: [P.x, P.y], a: P.a, leg: [feet(...P.near, [1, 0.3, 0]), feet(...P.far, [1, 0.3, 0])], foot: 0, arm: fk(P.up, P.low), back: step(136, 188, 40) };
  } },
};
