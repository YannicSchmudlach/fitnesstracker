// Grundstock: die Übungen der mitgelieferten Pläne.
import {
  CREAM, METAL, PAD, WOOD, THIGH, SHIN, BACK1, BACK2, NECK, rad, lerp, add, dir, polar, ik, bar, box, mat, plane,
  bench, inward, chair, wall, tower, STAND, feet, fk, vec, to, UP, stance, hanging, shoulderOf, prone, pushup,
  ON_BENCH, ON_MAT, lying, press, seatedFront, seatFront, seatedSide, legSeat,
} from './figure-kit.js';

// Jede Übung: pose(u, seite) von Start (u=0) bis Ende (u=1).
// down: Start->Ende ist das Absenken. tip: was der Bewegungspfeil verfolgt. hot: beanspruchte Partien.
export default {
  bankdruecken: { down: true, hot: 'chest', pose: (u) => lying(u, { arm: press([0.7, -0.3, 0.65])(u), hold: 'plate' }) },
  'kurzhantel-bankdruecken': { down: true, hot: 'chest', pose: (u) => lying(u, { arm: press([0.5, -0.15, 0.85])(u), hold: 'db' }) },
  schraegbank: { down: true, hot: 'chest shoulders', pose: (u) => ({
    hip: [130, 50], a: 150, leg: feet(172), arm: press([0.55, -0.36, 0.75])(u), hold: 'db',
    rest: [[126.3, 39.9], [0.5, 0.866]],
    back: [bar([122, 36], [120, 2], 6), bar([80, 58], [80, 2], 5), bar([66, 2], [138, 2], 4), bar([121, 36], [146, 36], 8, PAD, 0.9), bar([124, 36], [70, 67], 9, PAD, 0.9)],
  }) },
  butterfly: { hot: 'chest', pose: (u) => {
    const t = rad(lerp(84, -17, u));
    const hand = [15 + 50 * Math.sin(t), 89, 50 * Math.cos(t)];
    return seatedFront({
      arm: { to: hand, pole: [0.5, -1, -0.2] }, hold: 'grip',
      back: [box(100, 40, 140, 112), ...seatFront, bar([78, 2], [78, 126], 6), bar([162, 2], [162, 126], 6), bar([78, 126], [96, 126], 6), bar([144, 126], [162, 126], 6)],
    });
  } },
  schulterdruecken: { hot: 'shoulders', pose: (u) => seatedFront({
    arm: vec(lerp([0.87, -0.5, 0.12], [0.12, 1, 0], u), lerp([0, 1, 0.05], [-0.04, 1, 0], u)), hold: 'dbFront',
    back: [box(103, 40, 137, 108), ...seatFront],
  }) },
  'schulterdruecken-eine-hantel': { hot: 'shoulders', pose: (u) => seatedSide({
    // Der Weg wölbt sich nach vorn, sonst ginge die Hantel durchs Gesicht.
    arm: to(...add(lerp([125, 86], [113, 141.3], u), [12, 0, 0], Math.sin(Math.PI * u)).slice(0, 2), [0.2, -1, 0.5], 4), hold: 'dbUp',
  }) },
  seitheben: { hot: 'shoulders', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120, 82], leg: to(12, 5, [0.2, 0, 1], 0),
    arm: vec(lerp([0.2, -1, 0], [1, -0.02, 0.1], u), lerp([0.03, -1, 0.12], [0.97, -0.05, 0.25], u)), hold: 'db',
  }) },
  trizepsdruecken: { hot: 'arms', pose: (u) => ({
    hip: [98, 81], a: 80, leg: feet(104, 5, [1, 0.2, 0]), arm: fk(-90, lerp(20, -84, u)), hold: 'grip',
    back: tower(150, 150), cableTo: [138, 146],
  }) },
  'trizepsdruecken-ueber-kopf': { down: true, hot: 'arms', pose: (u) => seatedSide({
    arm: fk(92, lerp(90, 200, u)), hold: 'dbUp',
  }) },
  liegestuetze: { down: true, hot: 'chest arms', tip: 'chest', pose: (u) => pushup(lerp(21.3, 11.5, u), 48, [167, 4], { back: [mat()] }) },
  'erhoehte-liegestuetze': { down: true, hot: 'chest', tip: 'chest', pose: (u) => pushup(lerp(36.5, 28.5, u), 32, [163, 43.5], {
    back: [box(154, 0, 196, 40), bar([154, 40], [196, 40], 3, METAL)],
  }) },
  'enge-liegestuetze': { down: true, hot: 'arms chest', tip: 'head', pose: (u) => {
    // Schräg von vorn: nur so ist zu sehen, dass die Hände unter der Brust fast zusammenstehen.
    const P = prone(lerp(21.3, 11.5, u), 48), floor = 15;
    return { ...P, hip: add(P.hip, [0, floor]).slice(0, 2), skew: 0.8, tilt: 0.65, arm: to(163, floor + 4, [-1, 0.25, 0.3], 3),
      back: [plane(26, 206, floor, 24), ...[1, -1].map((s) => inward([163, floor, 21 * s], [163, floor, 10 * s]))] };
  } },
  'pike-liegestuetze': { down: true, hot: 'shoulders arms', tip: 'chest', pose: (u) => {
    const ankle = [66, 12, 0], leg = lerp(64, 48, u), hip = polar(ankle, leg, THIGH + SHIN);
    return {
      hip: hip.slice(0, 2), a: lerp(-54, -51, u), n: lerp(-52, -40, u), leg: fk(leg + 180, leg + 180), foot: -50,
      arm: to(157, 4, [-1, 0.3, 0.6], 11), back: [mat()],
    };
  } },
  bodendruecken: { down: true, hot: 'chest arms', pose: (u) => ({
    hip: [135, 12], a: 180, leg: feet(186), arm: press([0.65, -0.2, 0.73])(u), hold: 'db', rest: ON_MAT, back: [mat(52, 206)],
  }) },
  'enges-bodendruecken': { down: true, hot: 'arms chest', pose: (u) => ({
    hip: [135, 12], a: 180, leg: feet(186), arm: fk(lerp(90, -12, u), lerp(90, 106, u)), hold: 'dbUp', rest: ON_MAT, back: [mat(52, 206)],
  }) },
  rudern: { hot: 'back', pose: (u) => ({
    hip: [88, 32], a: 90, leg: feet(163, 20), foot: 70, arm: to(...lerp([138.8, 72], [103, 55], u), [-1, -0.2, 0.45], 5), hold: 'grip',
    back: [...tower(196, 90), bar([70, 22], [112, 22], 8, PAD, 0.9), bar([92, 20], [92, 2], 6), bar([92, 4], [196, 4], 4), bar([171, 8], [164, 38], 5, METAL)], cableTo: [188, 52],
  }) },
  // Abweichend von plans.json schräg von der Seite: von vorn wäre der Zug zum Körper nicht zu sehen.
  'breites-rudern': { hot: 'back', pose: (u) => ({
    hip: [88, 32], a: 92, leg: feet(163, 20), foot: 70, skew: 0.75, tilt: 0.28,
    arm: to(...lerp([141, 70], [108, 63], u), [-0.5, 0.45, 1], lerp(22, 33, u)), hold: 'none', barbell: 'wide',
    back: [bar([70, 22], [112, 22], 8, PAD, 0.9), bar([92, 20], [92, 2], 6), bar([92, 4], [196, 4], 4), bar([171, 8], [164, 38], 5, METAL), ...tower(196, 90)],
  }) },
  latzug: { down: false, hot: 'back', pose: (u) => seatedFront({
    arm: vec(lerp([0.5, 0.87, 0], [0.58, -0.8, 0.15], u), lerp([0.5, 0.87, 0], [0.42, 0.9, 0], u)),
    back: [bar([166, 2], [166, 156], 6), bar([120, 156], [166, 156], 6), ...seatFront], barbell: 'lat',
    front: [bar([96, 44, 26], [144, 44, 26], 9, PAD, 0.9)],
  }) },
  klimmzuege: { hot: 'back arms', tip: 'chest', pose: (u) => {
    const y = lerp(153.8, 193, u) - BACK1 - BACK2;
    return {
      view: 'front', hip: [120, y], leg: to(7, y - 77.9, [0, 0, 1], 0), foot: 0,
      arm: to(30, 200, [1, -0.35, 0.1], 0),
      back: [bar([58, 0], [58, 204], 6), bar([182, 0], [182, 204], 6), bar([58, 200], [182, 200], 5, METAL)],
    };
  } },
  bizepscurls: { hot: 'arms', pose: (u) => ({ hip: [118, 82], leg: STAND, arm: fk(-87, lerp(-84, 46, u)), hold: 'db' }) },
  'bizepscurl-beidhaendig': { hot: 'arms', pose: (u) => ({ hip: [118, 82], leg: STAND, arm: fk(-85, lerp(-76, 40, u)), hold: 'dbOne' }) },
  'einarmiges-rudern': { hot: 'back', pose: (u) => ({
    hip: [90, 80], a: 20, leg: [feet(96, 5, [1, 0.2, 0]), feet(100, 5, [1, 0.2, 0])],
    arm: [to(...lerp([134, 45.3], [107, 78], u), [-1, 0.7, 0.3]), to(146, 49, [-1, 0, 0])], hold: 'dbNear',
    back: chair(134, 176, 46),
  }) },
  'vorgebeugtes-rudern': { hot: 'back', pose: (u) => ({
    hip: [96, 80], a: 30, leg: feet(107, 5, [1, 0.2, 0]), arm: to(...lerp([136, 52.5], [121, 80], u), [-0.7, 1, 0.4]), hold: 'db',
  }) },
  ueberzuege: { down: true, hot: 'back chest', pose: (u) => ({
    hip: [140, 12], a: 180, leg: feet(190), arm: fk(lerp(97, 171, u), lerp(82, 182, u)), hold: 'dbOver', rest: ON_MAT, back: [mat(32, 212)],
  }) },
  'w-heben': { hot: 'back shoulders', tip: 'head', pose: (u) => {
    // Schräge Draufsicht: die Arme liegen in der Tiefe und bilden so von oben das W.
    const a = lerp(0, 15, u);
    const floor = 58;
    return {
      top: true, hip: [108, floor + 9], a, n: a, tilt: 0.95, skew: 0.12, leg: fk(180, 180), foot: 185,
      arm: vec(lerp([-0.5, -0.06, 0.9], [-0.55, 0.15, 0.85], u), lerp([1, -0.02, 0.1], [1, 0.22, 0.12], u)),
      back: [plane(14, 214, floor, 60)],
      shadow: floor,
    };
  } },
  rueckenstrecken: { hot: 'back glutes', tip: 'head', pose: (u) => {
    const b = lerp(9, 30, u), arm = 180 + lerp(5, 22, u);
    return { hip: [112, 12], a: lerp(2, 10, u), b, n: lerp(8, 20, u), leg: fk(181.5, 181.5), foot: 188, arm: fk(arm, arm), back: [mat()] };
  } },
  tischrudern: { hot: 'back arms', tip: 'chest', pose: (u) => {
    const line = lerp(5, 20, u), hip = polar([196, 8, 0], 180 - line, THIGH + SHIN);
    return {
      hip: hip.slice(0, 2), a: 180 - line, leg: fk(-line, -line), foot: 78, arm: to(88, 66, [0.4, -0.6, 0.8], 13),
      back: [bar([96, 64], [96, 2], 6, WOOD), bar([200, 64], [200, 2], 6, WOOD), bar([88, 66], [208, 66], 6, WOOD, 0.9)],
    };
  } },
  'face-pulls': { hot: 'back shoulders', pose: (u) => ({
    hip: [92, 82], leg: feet(95, 5, [1, 0.2, 0]),
    arm: vec(lerp([1, 0.08, 0], [-0.45, 0.02, 0.9], u), lerp([1, 0.14, 0], [0.55, 0.68, -0.5], u)), hold: 'rope',
    back: tower(176, 150), cableTo: [165, 140],
  }) },
  squats: { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const P = stance(u, [124, 82.7], [97, 49], 86, 42);
    const bb = add(shoulderOf([...P.hip, 0], P.a), dir(P.a + 90), 10);
    return { ...P, arm: to(bb[0] + 5, bb[1] - 2, [-0.3, -1, 0.25], 19), bb };
  } },
  beinpresse: { down: true, hot: 'legs glutes', tip: 'foot', pose: (u) => {
    const ankle = polar([80, 42, 0], 35, lerp(77, 55, u));
    const face = polar(ankle, 35, 8);
    return {
      rest: [[84, 34], [0.72, 0.7]], hip: [80, 42], a: 135, leg: to(ankle[0], ankle[1], [-0.6, 1, 0]), foot: 125, arm: to(92, 36, [-1, 0, 0.4], 14),
      back: [bar([79, 30], [42, 68], 10, PAD, 0.9), bar([74, 29], [96, 29], 8, PAD, 0.9), bar([78, 24], [78, 2], 7), bar([40, 2], [200, 2], 4),
        bar([104, 22], [180, 75], 5), bar([180, 75], [180, 2], 5), bar(polar(face, 125, -20), polar(face, 125, 22), 7, METAL)],
    };
  } },
  beinbeuger: { hot: 'legs', tip: 'foot', pose: (u) => legSeat(u, lerp(-14, -102, u), -1) },
  beinstrecker: { hot: 'legs', tip: 'foot', pose: (u) => legSeat(u, lerp(-96, -8, u), 1) },
  kniebeugen: { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const arm = lerp(-86, -5, u);
    return { ...stance(u, [117, 82.7], [92, 45], 89, 62), n: lerp(89, 78, u), arm: fk(arm, arm) };
  } },
  'goblet-squat': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const P = stance(u, [117, 82.7], [95, 47], 89, 70);
    const s = shoulderOf([...P.hip, 0], P.a);
    return { ...P, arm: to(s[0] + 17, s[1] - 13, [0, -1, 0.35], 4), hold: 'dbUp' };
  } },
  'rumaenisches-kreuzheben-kurzhanteln': { down: true, hot: 'glutes legs', tip: 'chest', pose: (u) => {
    const P = stance(u, [117, 82.3], [95, 75.5], 90, 23);
    return { ...P, arm: to(...hanging(shoulderOf([...P.hip, 0], P.a), lerp(1, -12, u), lerp(50.9, 49.2, u)), [-1, 0, 0.2], 10), hold: 'db' };
  } },
  'einbeiniges-kreuzheben': { down: true, hot: 'glutes legs', tip: 'chest', pose: (u) => {
    const hip = lerp([117, 82.3], [103, 79], u), a = lerp(90, 6, u);
    const s = shoulderOf([...hip, 0], a), free = lerp(-90, -176, u);
    return {
      hip, a, leg: [feet(120, 5, [1, 0.2, 0]), fk(free, free)], foot: [0, lerp(0, -90, u)],
      arm: [to(...hanging(s, 0, 50.9), [-1, 0, 0.2], 9), to(146, 97, [0.2, 0.6, -1], 32)], hold: 'dbUpNear',
      back: wall(30, 210, 140), touch: true,
    };
  } },
  ausfallschritte: { bareF: true, down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const hip = lerp([132, 82.6], [97, 47], u);
    return {
      hip, a: 90, arm: to(hip[0], hip[1] + BACK1 + BACK2 - 50.8, [-1, 0, 0.2], 11), hold: 'db',
      leg: [feet(135, 5, [1, 0.4, 0]), feet(lerp(132, 58, u), lerp(5, 15, u) + 13 * Math.sin(Math.PI * u), [1, -0.3, 0])],
      foot: [0, lerp(0, -65, u)],
    };
  } },
  'bulgarische-split-squats': { down: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const hip = lerp([121, 80.5], [103, 45], u), a = lerp(89, 80, u);
    const s = shoulderOf([...hip, 0], a);
    return {
      hip, a, arm: to(...hanging(s, 0, 50.8), [-1, 0, 0.2], 11), hold: 'db',
      leg: [feet(138, 5, [1, 0.4, 0]), feet(65, 45, [0.3, -1, 0])], foot: [0, 196], back: chair(46, 80, 39),
    };
  } },
  'glute-bridge': { hot: 'glutes', tip: 'hip', pose: (u) => {
    const lift = lerp(-1, 28, u);
    return { rest: ON_MAT, hip: polar([89, 12, 0], lift, 46).slice(0, 2), a: 180 + lift, n: 180, leg: feet(178), arm: fk(-4, 0), back: [mat(52, 204)] };
  } },
  'einbeinige-glute-bridge': { hot: 'glutes', tip: 'hip', pose: (u) => {
    const lift = lerp(-1, 28, u), hip = polar([89, 12, 0], lift, 46);
    const [knee] = ik(hip, [178, 5, 0], THIGH, SHIN, UP);
    const up = (Math.atan2(knee[1] - hip[1], knee[0] - hip[0]) * 180) / Math.PI;
    return {
      rest: ON_MAT, hip: hip.slice(0, 2), a: 180 + lift, n: 180, leg: [fk(up, up), feet(178)], foot: [up + 60, 0], arm: fk(-4, 0), back: [mat(52, 204)],
    };
  } },
  hueftheben: { hot: 'glutes', tip: 'hip', pose: (u) => {
    const lift = lerp(-48, 0, u), hip = polar([86, 48, 0], lift, 46), a = 180 + lift;
    const load = add(hip, dir(a - 90), 14);
    return {
      rest: ON_BENCH, hip: hip.slice(0, 2), a, n: lerp(150, 176, u), leg: feet(171), arm: to(load[0] - 2, load[1], [-0.4, 1, 0.6], 9), load,
      back: bench(48, 92, 40),
    };
  } },
  'beinbeuger-handtuch': { down: true, hot: 'legs', tip: 'foot', pose: (u) => {
    const lift = lerp(22, 8, u), hip = polar([68, 12, 0], lift, 46), heel = lerp(157, 190.5, u);
    return {
      rest: ON_MAT, hip: hip.slice(0, 2), a: 180 + lift, n: 180, leg: feet(heel), foot: lerp(20, 45, u), arm: fk(-5, 0),
      back: [mat(36, 214), bar([heel - 9, 2.5], [heel + 10, 2.5], 4, CREAM)],
    };
  } },
  wadenheben: { bareF: true, hot: 'calves', tip: 'head', pose: (u) => {
    const ankle = polar([126, 3, 0], lerp(167, 110, u), 9.5);
    return {
      hip: [ankle[0], ankle[1] + 77.9], leg: to(ankle[0], ankle[1], [1, 0, 0]), foot: lerp(0, -46, u),
      arm: to(ankle[0] + 1, ankle[1] + 77.9 + 46 - 50.8, [-1, 0, 0.2], 11), hold: 'db',
    };
  } },
  'einbeiniges-wadenheben': { hot: 'calves', tip: 'head', pose: (u) => {
    const ankle = polar([122, 3, 0], lerp(167, 110, u), 9.5);
    return {
      hip: [ankle[0], ankle[1] + 77.9], leg: [to(ankle[0], ankle[1], [1, 0, 0]), fk(-84, -172)], foot: [lerp(0, -46, u), -100],
      arm: [to(ankle[0] - 2, ankle[1] + 73.5, [-1, 0, 0.2], 11), to(157, 122, [0, -1, 0])], back: wall(160, 182, 150),
    };
  } },
  wandsitz: { hold: true, hot: 'legs', tip: 'hip', pose: (u) => ({
    hip: lerp([91, 71.6], [91, 43], u), a: 90, leg: feet(131, 5, [1, 0.4, 0]), arm: fk(-93, -88), back: wall(56, 80, 142),
  }) },
  plank: { hold: true, hot: 'abs', tip: 'hip', pose: (u) => {
    const hip = lerp([126, 19], [126.5, 25], u), a = lerp(18, 10.7, u);
    return {
      hip, a, leg: fk(lerp(198, 190.7, u), lerp(183, 190.7, u)), foot: lerp(200, 270, u),
      arm: vec(UP.map((c) => -c), [1, 0, 0]), back: [mat()],
    };
  } },
  seitstuetz: { hold: true, hot: 'abs', tip: 'hip', pose: (u) => {
    // Körper als eine Gerade von Kopf bis Fuß über dem aufgestellten Unterarm.
    const s = lerp([71, 43], [64, 50], u), hipY = lerp(14, 34.6, u);
    const a = (Math.atan2(s[1] - hipY, -Math.sqrt(46 * 46 - (s[1] - hipY) ** 2)) * 180) / Math.PI;
    const hip = polar([...s, 0], a + 180, 46), line = lerp(-2, -17, u);
    const ankle = polar(hip, line, THIGH + SHIN - 0.2);
    return {
      view: 'front', slim: 0.72, tilt: 0.28, hip: hip.slice(0, 2), a, n: a + 4,
      leg: [{ to: [ankle[0] - 120, ankle[1] + 4, 2], pole: [0, 1, 0.1] }, { to: [120 - ankle[0], ankle[1] - 2, -2], pole: [0, 1, -0.1] }],
      foot: 0, arm: [{ to: [hip[0] - 118, hip[1] + 10, 4], pole: [0, 1, 0.2] }, vec([0, -1, 0], [-0.7, 0, 0.7])], back: [mat()],
    };
  } },
  'dead-bug': { alternate: true, down: true, hot: 'abs', tip: 'foot', pose: (u, side = 0) => {
    const arm = fk(lerp(90, 176, u), lerp(90, 178, u)), rest = fk(90, 90);
    const leg = fk(lerp(90, 4, u), lerp(0, 4, u)), bent = fk(90, 0);
    return {
      rest: ON_MAT, hip: [140, 12], a: 180, arm: side ? [rest, arm] : [arm, rest], leg: side ? [leg, bent] : [bent, leg],
      foot: side ? [lerp(70, 40, u), 70] : [70, lerp(70, 40, u)], tipFar: !side, back: [mat(32, 222)],
    };
  } },
  'bird-dog': { alternate: true, hot: 'abs back glutes', tip: 'hand', pose: (u, side = 0) => {
    const arm = fk(lerp(-90, 4, u), lerp(-90, 4, u)), rest = fk(-90, -90);
    const leg = fk(lerp(-90, -180, u), -180), bent = fk(-90, -180);
    return {
      hip: [96, 47], a: 9, n: 2, arm: side ? [rest, arm] : [arm, rest], leg: side ? [leg, bent] : [bent, leg],
      foot: 180, tipFar: !!side, back: [mat()],
    };
  } },
  crunches: { hot: 'abs', tip: 'head', pose: (u) => {
    const a = lerp(180, 178, u), b = lerp(180, 152, u), n = lerp(180, 146, u);
    const head = polar(shoulderOf([138, 12, 0], a, b), n, NECK);
    return {
      hip: [138, 12], a, b, n, leg: feet(188), arm: to(head[0] + 4, head[1] - 2, [0.7, -0.15, 1], 13), rest: ON_MAT, back: [mat(40, 208)],
    };
  } },
  'reverse-crunches': { hot: 'abs', tip: 'hip', pose: (u) => {
    const s = [82, 12, 0], a = lerp(180, 190, u);
    const t = lerp(90, 132, u);
    return { rest: ON_MAT, hip: polar(s, a - 180, 46).slice(0, 2), a, n: 180, arm: fk(-4, 0), leg: fk(t, t - 90), foot: lerp(70, 110, u), back: [mat(44, 210)] };
  } },
  'mountain-climbers': { climb: true, hot: 'abs legs', tip: 'foot', pose: (u) => {
    const leg = (k) => to(...add(lerp([112, 12], [46, 12], k), [0, 1, 0], 9 * Math.sin(Math.PI * k)).slice(0, 2), [1, -0.6, 0]);
    return {
      hip: [120.5, 45.4], a: 12, arm: to(166, 4, [-1, 0.2, 0.4], 11), leg: [leg(u), leg(1 - u)],
      foot: [lerp(-50, -80, u), lerp(-80, -50, u)], back: [mat()],
    };
  } },
};
