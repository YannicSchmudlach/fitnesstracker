// Mobility Oberkörper und Wirbelsäule: Katze-Kuh, BWS-Drehungen, Schultern, Nacken, Handgelenke.
import {
  INK, SKIN, CREAM, METAL, WOOD, PAD, THIGH, NECK, n1, rad, lerp, add, polar, bar, disc, mat, plane, wall, bench, inward,
  feet, fk, vec, to, stroke, lineD, tween, shoulderOf, ON_MAT, seatedFront, seatedSide, seatFront,
} from './figure-kit.js';

// Vierfüßler: Knie bei x=95 am Boden, Unterschenkel nach hinten.
const quad = (over) => ({ hip: [95, 46], a: 10, leg: fk(-90, -180), foot: 180, back: [mat()], ...over });
const hands = (x, z = 10) => to(x, 4, [-1, 0.1, 0.3], z);
const headOf = (hip, a, b, n) => polar(shoulderOf([...hip, 0], a, b), n, NECK);
// Von oben gesehen, Kopf rechts: der Boden liegt angehoben, damit die Tiefe Platz hat.
const FLOORTOP = 58;
const fromAbove = (over) => ({
  top: true, hip: [108, FLOORTOP + 9], a: 0, n: 0, tilt: 0.95, skew: 0.12, shadow: FLOORTOP, back: [plane(14, 214, FLOORTOP, 60)], ...over,
});
// Die Draufsicht zeigt am Kopf nur Haare; wer nach oben schaut, bekommt ein Gesicht.
const faceUp = (k) => ({ head }) => [[1, [(pr) => {
  const [x, y] = pr(head);
  const dot = (dx, dy, r, c) => [`M${x + dx - r} ${y + dy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`, c, 'none', 0, k, ''];
  return [dot(-1.5, 0, 8.5, '#8a4a2a'), dot(0, -3.5, 1.7, '#14100e'), dot(0, 3.5, 1.7, '#14100e'), stroke(`M${x - 5} ${y - 2}L${x - 5} ${y + 2}`, '#14100e', 1.2, k)];
}]]];
// Gebogener Pfeil für Bewegungen, die sonst zu klein zum Erkennen sind.
const arc = (cx, cy, r, from, till) => (pr) => {
  const at = (k) => polar([cx, cy, 0], lerp(from, till, k), r);
  const end = at(1), side = till > from ? -90 : 90;
  return [stroke(`${lineD(...[0, 0.25, 0.5, 0.75, 1].map((k) => pr(at(k))))}${lineD(pr(polar(end, till + side + 35, 6)), pr(end), pr(polar(end, till + side - 35, 6)))}`, CREAM, 2.2)];
};

// Gestreckte Finger ab der Faust; die Figur selbst hat nur Fäuste.
const fingers = (h, angle) => [bar(h, polar(h, angle, 12), 6.2, SKIN, 0.9)];
// Zur Seite gedrehter Kopf von vorn: figures.js kennt nur Front und Profil, deshalb liegt ein eigenes Gesicht darüber.
const turned = (t, s) => ({ head }) => [[0.4, [(pr) => {
  const [x, y] = pr(head);
  const p = (dx, dy) => `${n1(x + 1.22 * s * dx)} ${n1(y + 1.22 * dy)}`;
  const fill = (d, color) => [d, color, 'none', 0, 1, ''];
  const eye = (cx, w) => [
    fill(`M${p(cx - 3 * w, 0)}Q${p(cx, -3)} ${p(cx + 3 * w, 0)}Q${p(cx, 4)} ${p(cx - 3 * w, 0)}Z`, CREAM),
    fill(`M${p(cx - 1.4 * w, 0.4)}Q${p(cx, -2)} ${p(cx + 1.6 * w, 0.4)}Q${p(cx, 3)} ${p(cx - 1.4 * w, 0.4)}Z`, INK),
    stroke(`M${p(cx - 3.6 * w, -4)}L${p(cx + 3.6 * w, -4)}`, INK, 1.3),
  ];
  return [
    [`M${p(-10 + 3 * t, -3)}Q${p(-10 + 3 * t, 5)} ${p(-5 + 5 * t, 9.5)}Q${p(6 * t, 14)} ${p(5 + 4 * t, 9.5)}Q${p(9 + t, 7)} ${p(10, 5)}L${p(10 + 6 * t, 3.5)} ${p(10, 0)}Q${p(11, -9)} ${p(0, -9)}Q${p(-9, -9)} ${p(-10 + 3 * t, -3)}Z`, SKIN, INK, 0.5, 1, ''],
    ...eye(-4.6 + 7.5 * t, 1), ...eye(4.6 + 3.2 * t, 1 - 0.55 * t),
    stroke(`M${p(0.5 + 8 * t, 3)}L${p(-0.3 + 8 * t, 6)} ${p(1 + 8 * t, 6.3)}`, INK, 0.9),
    stroke(`M${p(-2.5 + 7 * t, 8.6)}Q${p(7 * t, 9.6)} ${p(2.5 + 6 * t, 8.2)}`, INK, 1),
    // Haare an der abgewandten Seite und Stirnfransen.
    fill(`M${p(-11, -8)}Q${p(-11 + 10 * t, -6)} ${p(-10 + 8 * t, 1)}Q${p(-11 + 7 * t, 5)} ${p(-11, 7)}Z`, INK),
    fill(`M${p(-11, -3)}L${p(-10, -11)} ${p(10, -11)} ${p(11, -4)} ${p(7, -7)} ${p(6, -4)} ${p(2, -8)} ${p(-1, -4)} ${p(-3, -8)} ${p(-8, -4)} ${p(-7, -7)}Z`, INK),
  ];
}]]];

export default {
  'katze-kuh': { slow: 2, hot: 'back abs', tip: 'head', pose: (u) => quad({ a: lerp(-18, 36, u), b: lerp(38, -18, u), n: lerp(64, -70, u), arm: hands(138) }) },
  kindhaltung: { hold: true, slow: 2, hot: 'back shoulders', tip: 'hip', pose: (u) => {
    const t = lerp(-90, -20, u), a = lerp(10, -1, u);
    return {
      hip: polar([95, 6, 0], t + 180, THIGH).slice(0, 2), a, b: lerp(10, -4, u), n: lerp(5, -14, u), leg: fk(t, -180), foot: 180,
      arm: to(lerp(140, 153, u), 4, [0, 1, 0.3], 10), back: [mat()],
    };
  } },
  'herabschauender-hund': { hold: true, slow: 2, hot: 'shoulders back legs calves', tip: 'hip', pose: (u) => ({
    hip: lerp([104, 43], [99, 73], u), a: lerp(8, -46, u), n: lerp(5, -68, u),
    leg: to(lerp(50, 58, u), lerp(11, 7, u), [0.5, -1, 0]), foot: lerp(-70, -12, u), arm: hands(166), back: [mat()],
  }) },
  kobra: { hold: true, slow: 2, hot: 'abs back', tip: 'head', pose: (u) => ({
    hip: [100, 10], a: lerp(1, 34, u), b: lerp(2, 72, u), n: lerp(8, 84, u), leg: fk(180, 180), foot: 182,
    arm: to(129, 4, [-1, 0.5, 0.5], 12), back: [mat()],
  }) },
  sphinx: { hold: true, slow: 2, hot: 'back', tip: 'head', pose: (u) => {
    const a = lerp(1, 18, u), b = lerp(3, 37, u), dy = shoulderOf([100, 10, 0], a, b)[1] - 4;
    // Die Ellbogen bleiben die ganze Zeit am Boden.
    return { hip: [100, 10], a, b, n: lerp(10, 82, u), leg: fk(180, 180), foot: 182, arm: vec([-Math.sqrt(Math.max(0, 729 - dy * dy)), -dy, 0], [1, 0, 0]), back: [mat()] };
  } },
  'hund-kobra-flow': { slow: 2.4, hot: 'shoulders back abs', tip: 'hip', pose: (u) => ({
    ...tween(u,
      { hip: [80, 72], a: -46, b: -46, n: -68, leg: { a: [238, 238] }, foot: -15 },
      { hip: [103, 37], a: 16, b: 16, n: 18, leg: { a: [202, 202] }, foot: -80 },
      { hip: [106, 16], a: 40, b: 72, n: 82, leg: { a: [186, 186] }, foot: 178 }),
    arm: hands(145), back: [mat()],
  }) },
  'thread-the-needle': { slow: 2, hot: 'back shoulders', tip: 'hand', pose: (u) => {
    const P = tween(u,
      { a: 12, b: 10, n: 14, twist: 40, h: [128, 101], z: 14, p: [-1, 0, 0.3], near: 134 },
      { a: 6, b: -8, n: 2, twist: -5, h: [150, 24], z: -30, p: [-0.3, 1, 0.3], near: 148 },
      { a: -8, b: -40, n: -20, twist: -55, h: [108, 8], z: -52, p: [0.3, 1, 0.3], near: 160 });
    return quad({ tipFar: true, skew: 0.7, tilt: 0.3, back: [plane(34, 192, 0, 26)], a: P.a, b: P.b, n: P.n, twist: P.twist, arm: [hands(P.near), to(P.h[0], P.h[1], P.p, P.z)] });
  } },
  'open-book': { slow: 2, hot: 'chest back shoulders', tip: 'hand', pose: (u) => {
    const t = rad(lerp(4, 176, u)), arm = [0.05, Math.max(0.02, Math.sin(t)), Math.cos(t)];
    return fromAbove({
      twist: lerp(-90, -172, u), tilt: 0.65, skew: 0.6, gear: faceUp(Math.min(1, u * 1.4)),
      leg: [vec([-0.3, 0, 1], [-1, 0, -0.1]), vec([-0.3, 0, -1], [-1, 0, 0.1])], foot: 180,
      arm: [vec(arm), vec([0.05, 0, -1])],
    });
  } },
  'bws-rotation-vierfuessler': { slow: 2, hot: 'back', tip: 'chest', pose: (u) => {
    const a = lerp(3, 9, u), head = headOf([95, 46], a, a, 6), elbow = tween(u, [-0.15, -1, 0.5], [0, 0, 1], [-0.35, 1, 0.3]);
    return quad({ a, n: 6, skew: 0.45, tilt: 0.2, back: [plane(30, 196, 0, 30)], front: [arc(136, 66, 40, -40, 70)], twist: lerp(40, -65, u), arm: [to(head[0] - 1, head[1] + 3, elbow, 6), hands(141)] });
  } },
  'bws-rotation-sitzend': { slow: 2, hot: 'back abs', tip: 'hand', pose: (u) => {
    const t = rad(lerp(-68, 68, u)), x = -48 * Math.sin(t), z = 48 * Math.cos(t);
    return seatedFront({ tilt: 0.35, twist: lerp(-68, 68, u), slim: 1 - 0.28 * Math.abs(Math.sin(t)), arm: [to(x, 92, [1, -0.6, -0.2], z), to(-x, 92, [1, -0.6, -0.2], z)], back: seatFront });
  } },
  'bws-streckung-rolle': { slow: 2, down: true, hot: 'back chest', tip: 'head', pose: (u) => {
    const hip = [134, 16], a = 155, b = lerp(156, 197, u), n = lerp(138, 205, u), head = headOf(hip, a, b, n); head[1] = Math.max(head[1], 15);
    return { rest: ON_MAT, hip, a, b, n, leg: feet(178), arm: to(head[0] - 2, head[1] + 2, [0.3, 0.8, 1], 9), back: [mat(36, 212), disc([99, 10], 9, WOOD), disc([99, 10], 3, METAL)] };
  } },
  'bws-streckung-bank': { slow: 2, hold: true, hot: 'back shoulders', tip: 'chest', pose: (u) => {
    const knee = [97, 6, 0], t = lerp(-90, -73, u), a = lerp(18, -9, u);
    const hip = polar(knee, t + 180, THIGH).slice(0, 2), s = shoulderOf([...hip, 0], a);
    return {
      hip, a, n: lerp(14, -22, u), leg: fk(t, -180), foot: 180,
      arm: vec([158 - s[0], 44 - s[1], 0], [-0.45, 1, -0.1]), back: [mat(36, 130), ...bench(146, 196, 40)],
    };
  } },
  'rumpfrotation-liegend': { slow: 2, hot: 'back abs', tip: 'foot', pose: (u) => {
    const thigh = lerp([-0.5, 0.87, 0.02], [-0.45, 0.1, 0.9], u), shin = lerp([-0.55, -0.83, 0], [-0.98, -0.03, 0.2], u);
    const mirror = ([x, y, z]) => [x, y, -z];
    return fromAbove({
      leg: [vec(thigh, shin), vec(mirror(thigh), mirror(shin))], foot: 180,
      arm: vec([0, -0.05, 1]), gear: faceUp(1),
    });
  } },
  skorpion: { alternate: true, slow: 2, hot: 'back glutes', tip: 'foot', pose: (u, side = 0) => {
    const kick = vec(lerp([-1, 0, 0.12], [-0.25, 0.55, -0.8], u), lerp([-1, 0, 0.05], [0.75, 0.3, -0.55], u));
    const still = vec([-1, 0, 0.12], [-1, 0, 0.05]);
    return fromAbove({ leg: side ? [still, kick] : [kick, still], foot: 180, tipFar: !!side, arm: vec([0.05, -0.05, 1]) });
  } },
  'knie-zur-brust': { alternate: true, slow: 2, hot: 'back glutes', tip: 'foot', pose: (u, side = 0) => {
    const hip = [118, 12, 0], t = lerp(55, 132, u), knee = polar(hip, t, THIGH);
    const pull = fk(t, lerp(-52, 4, u)), flat = feet(166);
    const arm = to(...lerp([122, 6], [knee[0] + 3, knee[1] + 3], u), [-0.2, -0.4, 1], 7);
    return {
      rest: ON_MAT, hip: [118, 12], a: 180, n: 180, leg: side ? [flat, pull] : [pull, flat], arm, tipFar: !!side, back: [mat(40, 208)],
    };
  } },
  beckenkippen: { slow: 2, hot: 'abs back', tip: 'hip', pose: (u) => ({
    rest: ON_MAT, hip: [122, 12], a: lerp(180, 155, u), b: lerp(180, 201, u), n: 180, leg: feet(166), arm: fk(174, 180),
    back: [mat(30, 208)], front: [arc(122, 14, 24, 125, 55)],
  }) },
  bruecke: { slow: 2, hot: 'back glutes shoulders', tip: 'hip', pose: (u) => ({
    hip: lerp([124, 12], [124, 54], u), a: lerp(180, 158, u), b: lerp(180, 201, u), n: lerp(180, 250, u),
    leg: feet(164, 5, [0.3, 1, 0]), arm: to(74, 4, [lerp(0, -1, u), lerp(1, 0.1, u), 0.3], 12), back: [mat(44, 196)],
  }) },
  'roll-downs': { slow: 2.4, down: true, hot: 'back legs', tip: 'head', pose: (u) => {
    const P = tween(u, { hip: [118, 82], a: 90, b: 90, n: 90 }, { hip: [114, 81], a: 72, b: 22, n: -30 }, { hip: [108, 79], a: 14, b: -68, n: -96 });
    const s = shoulderOf([...P.hip, 0], P.a, P.b);
    return { ...P, leg: feet(119, 5, [1, 0.2, 0]), arm: to(s[0] + 2, s[1] - 50.6, [-1, 0, 0.2], 10) };
  } },
  'seitbeuge-stehend': { alternate: true, slow: 2, hot: 'abs back', tip: 'hand', pose: (u, side = 0) => {
    const k = side ? -1 : 1, b = 90 + k * lerp(0, 36, u);
    // Der obere Arm liegt neben dem Kopf, der andere an der Hüfte.
    const up = vec([k * Math.cos(rad(b)) + 0.22, Math.sin(rad(b)), 0], [k * Math.cos(rad(b + k * 14)) - 0.12, Math.sin(rad(b + k * 14)), 0]);
    const low = vec([0.75, -0.66, 0], [-0.66, -0.75, 0]);
    return { view: 'front', hip: [120, lerp(82, 78, u)], a: 90 + k * lerp(0, 13, u), b, leg: to(13, 5, [0.2, 0, 1], 0), arm: side ? [low, up] : [up, low], tipFar: !!side };
  } },
  inchworm: { slow: 2.6, hot: 'abs shoulders legs', tip: 'head', pose: (u) => {
    const P = tween(u,
      { hip: [62, 82], a: 90, b: 90, n: 90, h: [66, 80], f: 0 },
      { hip: [60, 80], a: 34, b: 2, n: -30, h: [94, 56], f: 0 },
      { hip: [60, 76], a: -18, b: -58, n: -75, h: [100, 4], f: 0 },
      { hip: [98, 66], a: 0, b: -8, n: -5, h: [142, 4], f: -40 },
      { hip: [133.5, 34], a: 18, b: 18, n: 14, h: [176, 4], f: -90 });
    return { hip: P.hip, a: P.a, b: P.b, n: P.n, leg: to(60, 9, [1, -0.3, 0]), foot: P.f, arm: to(P.h[0], P.h[1], [-1, 0.2, 0.3], 11) };
  } },
  'wall-slides': { slow: 2, hot: 'shoulders back', tip: 'hand', pose: (u) => ({
    hip: lerp([120, 82], [128, 82], u), a: lerp(88, 83, u), leg: [feet(136, 5, [1, 0.2, 0]), feet(114, 5, [1, 0.2, 0])],
    arm: vec(lerp([0.92, -0.4, 0.15], [0.42, 0.9, 0.12], u), lerp([0.06, 1, -0.05], [0.24, 0.97, -0.05], u)),
    back: wall(154, 182, 188),
  }) },
  'wall-angels': { slow: 2, hot: 'shoulders back', tip: 'hand', pose: (u) => ({
    view: 'front', hip: [120, 82], leg: to(11, 5, [0.2, 0, 1], 0),
    arm: vec(lerp([0.85, -0.52, 0], [0.62, 0.78, 0], u), lerp([0.05, 1, 0], [0.28, 0.96, 0], u)),
    back: wall(40, 200, 186),
  }) },
  'schulterkreisen-stab': { slow: 2, hot: 'shoulders chest', tip: 'hand', main: 0.45, pose: (u) => {
    const t = rad(lerp(-68, 248, u)), v = [0.85 * Math.cos(t), 0.85 * Math.sin(t), 0.53];
    return {
      hip: [118, 82], leg: feet(120, 5, [1, 0.2, 0]), skew: 0.7, tilt: 0.22, arm: vec(v),
      gear: ({ near, far }) => {
        const over = add(near.hand, far.hand, -1), len = Math.hypot(...over), end = (p, k) => add(p, over, k / len);
        return [[near.hand[2] - 0.5, [bar(end(far.hand, -16), end(near.hand, 16), 3.4, WOOD), disc(end(near.hand, 16), 2.4, METAL)]]];
      },
    };
  } },
  'schulter-cars': { loop: 5, hot: 'shoulders', tip: 'hand', main: 0.35, pose: (u) => {
    // Voller Kreis: vorn hoch, hinten runter; hinten weicht der Arm zur Seite aus.
    const t = u * 2 * Math.PI - Math.PI / 2, v = [Math.cos(t), Math.sin(t), 0.12 + 0.6 * Math.max(0, -Math.cos(t))];
    return { hip: [118, 82], leg: feet(120, 5, [1, 0.2, 0]), skew: 0.3, shrug: 3 * Math.max(0, Math.sin(t)), arm: [vec(v), fk(-90, -88)] };
  } },
  'brustdehnung-tuerrahmen': { hold: true, hot: 'chest shoulders', tip: 'chest', pose: (u) => {
    const hx = lerp(104, 128, u), a = lerp(88, 84, u), s = shoulderOf([hx, 81, 0], a), ex = 110, dx = ex - s[0];
    const dz = Math.sqrt(Math.max(0, 729 - dx * dx - 1));
    return { hip: [hx, 81], a, skew: 0.3, leg: [to(lerp(108, 146, u), 5, [1, 0.3, 0]), to(98, 5, [1, 0.2, 0])], arm: vec([dx, 1, dz], [0, 1, 0]), back: [bar([110, 0], [110, 188], 9, WOOD), bar([96, 190], [150, 190], 9, WOOD)] };
  } },
  schulterdehnung: { hold: true, hot: 'shoulders', tip: 'hand', pose: (u) => ({
    view: 'front', hip: [120, 82], leg: to(11, 5, [0.2, 0, 1], 0),
    arm: [
      to(...lerp([20, 80], [-30, 123], u), [0.1, -1, 0], lerp(2, 14, u)),
      to(...lerp([20, 80], [8, 116], u), [0.5, -1, 0.2], lerp(2, 22, u)),
    ],
  }) },
  trizepsdehnung: { hold: true, hot: 'arms', tip: 'hand', pose: (u) => ({
    view: 'front', hip: [120, 82], leg: to(11, 5, [0.2, 0, 1], 0), n: 90,
    arm: [vec(lerp([0.35, -1, 0], [0.12, 1, -0.05], u), lerp([0.1, -1, 0.2], [-0.45, -0.85, -0.5], u)), to(...lerp([22, 80], [-17, 157], u), [1, lerp(-1, 0.7, u), -0.1], lerp(2, -9, u))],
  }) },
  nackendehnung: { hold: true, hot: 'shoulders', tip: 'head', pose: (u) => {
    const n = lerp(90, 58, u), head = headOf([120, 45], 90, 90, n);
    return seatedFront({ n, back: [bar([96, 2], [144, 2], 4), bar([120, 34], [120, 2], 7), bar([92, 39], [148, 39], 8, PAD, 0.9)],
      arm: [to(...lerp([22, 46], [head[0] - 122, head[1] + 17], u), [1, lerp(0, 0.6, u), 0], lerp(4, -8, u)), to(24, 45, [1, 0, -0.2], 4)] });
  } },
  'kinn-rueckzug': { slow: 2, hot: 'back', tip: 'head', pose: (u) => {
    const b = lerp(68, 92, u), n = lerp(80, 92, u), head = headOf([108, 45], 90, b, n);
    return seatedSide({ b, n, arm: fk(-80, -12), front: [inward([head[0] + 40, head[1] - 6], [head[0] + 19, head[1] - 6])] });
  } },
  'handgelenk-mobilisation': { slow: 2, hot: 'arms', tip: 'chest', pose: (u) => {
    const t = lerp(101, 68, u), a = 13;
    return quad({
      hip: polar([95, 6, 0], t, THIGH).slice(0, 2), a, n: 8, leg: fk(t - 180, -180), arm: hands(147),
      // Die flache Hand liegt mit den Fingern nach vorn auf.
      front: [bar([146, 3, 10], [157, 3, 10], 4.5, '#8a4a2a'), arc(147, 8, 19, 60, 5)],
    });
  } },
  nackendrehung: { slow: 2, hot: 'shoulders', tip: 'head', alternate: true, pose: (u, side) => seatedFront({
    back: seatFront, arm: to(17, 48, [1, 0, -0.2], 6), gear: turned(u, side ? -1 : 1),
    front: [arc(120, 110, 26, side ? 128 : 52, side ? 182 : -2)],
  }) },
  unterarmdehnung: { hold: true, hot: 'arms', tip: 'hand', pose: (u) => ({
    hip: [105, 82], leg: feet(107, 5, [1, 0.2, 0]), skew: 0.3,
    arm: [vec([1, -0.08, -0.16]), to(lerp(146, 149, u), lerp(112, 135, u), [-0.2, -1, -0.3], 4)],
    gear: ({ near, far }) => [[30, [...fingers(near.hand, lerp(20, 118, u))]], [31, [disc(far.hand, 3.8, SKIN)]]],
  }) },
  gebetsdehnung: { hold: true, hot: 'arms', tip: 'hand', pose: (u) => ({
    view: 'front', hip: [120, 82], leg: to(11, 5, [0.2, 0, 1], 0),
    arm: to(2.6, lerp(122, 104, u), [1, -0.25, 0.2], 14),
    gear: ({ near, far }) => [[30, [...fingers(near.hand, 93), ...fingers(far.hand, 87)]]],
  }) },
  'sleeper-stretch': { hold: true, hot: 'shoulders', tip: 'hand', tipFar: true, pose: (u) => {
    // Seitlage, Blick zum Betrachter: der untere Oberarm zeigt nach vorn, der Unterarm dreht Richtung Boden.
    const t = rad(lerp(0, 74, u)), x = Math.sin(t), y = Math.cos(t);
    return {
      view: 'front', tilt: 0.35, rest: [[0, 8], [0, 1]], hip: [146, 26], a: 180, n: 180, back: [plane(30, 222, 8, 40)],
      leg: [vec([0.75, 0, 0.65], [0.9, -0.05, -0.45]), vec([-0.75, -0.05, 0.65], [-0.9, -0.05, -0.45])],
      arm: [to(-20 + 22 * x, 13 + 22 * y, [0, 1, 0.3], 30), vec([0, 0, 1], [-x, y, 0])],
    };
  } },
};
