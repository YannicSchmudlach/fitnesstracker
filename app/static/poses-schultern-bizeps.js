// Schultern und Bizeps (samt Unterarme).
import {
  CREAM, METAL, PAD, SKIN, INK, lerp, add, unit, polar, stroke, bar, box, disc, mat, tower, dbEnd, dbBar,
  STAND, feet, fk, vec, to, tween, seatedFront, seatFront, chair, cable,
} from './figure-kit.js';

const angle = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
const both = (G, fn) => [G.near, G.far].map(fn);
// Überkopfdrücken von der Seite: der Weg wölbt sich nach vorn, sonst ginge die Stange durchs Gesicht.
const overhead = (u, from, end, bulge = 12, z = 14) => {
  const p = add(lerp(from, end, u), [bulge, 0, 0], Math.sin(Math.PI * u));
  return to(p[0], p[1], [0.6, -1, 0.5], z);
};
// Faust jenseits des Handgelenks: das Skelett hat keine Hand, das Gelenk "hand" ist hier das Handgelenk.
const wristGear = (deg, under) => ({ near, far }) => [far, near].flatMap((L) => {
  const tip = polar(L.hand, deg, 9), fist = bar(L.hand, tip, 6.5, SKIN), bell = dbEnd(add(tip, [0, under ? -3 : 3, 0]));
  const z = L.hand[2] + 1;
  return under ? [[z, bell], [z + 0.2, [fist]]] : [[z, [fist]], [z + 0.2, bell]];
}).concat([[40, [(pr) => {
  const [x, y] = pr(polar(near.hand, 0, 24)), d = `M${x - 4} ${y - 13}Q${x + 6} ${y} ${x - 4} ${y + 13}M${x - 4} ${y - 13}l7 1M${x - 4} ${y - 13}l1 7M${x - 4} ${y + 13}l7 -1M${x - 4} ${y + 13}l1 -7`;
  return [stroke(d, INK, 4), stroke(d, CREAM, 1.8)];
}]]]);
const curl = (upper, from, end, u) => fk(upper, lerp(from, end, u));
const benchPad = (a, b) => bar(a, b, 9, PAD, 0.9);

export default {
  'langhantel-schulterdruecken': { hot: 'shoulders arms', pose: (u) => ({
    hip: [118, 82], leg: STAND, arm: overhead(u, [131, 129], [119, 178]), hold: 'plate',
  }) },
  'push-press': { main: 1 / 3, hot: 'shoulders legs', pose: (u) => {
    const at = (hip, a, x, y) => ({ hip, a, leg: feet(119, 5, [1, 0.3, 0]), arm: to(x, y, [0.6, -1, 0.5], 14), hold: 'plate' });
    return tween(u, at([118, 82], 90, 131, 129), at([113, 68], 86, 129, 115), at([118, 82.5], 90, 135, 154), at([118, 82.5], 90, 119, 178));
  } },
  'arnold-press': { hot: 'shoulders', pose: (u) => {
    const arms = tween(u, vec([0.1, -0.85, 0.55], [-0.3, 1, 0.25]), vec([0.95, -0.4, 0.3], [0, 1, 0.05]), vec([0.14, 1, 0], [-0.08, 1, 0]));
    const len = 9 * Math.abs(Math.cos(Math.PI * Math.min(1, u * 1.25))); // Hantel dreht sich: quer, Stirnseite, quer
    return seatedFront({
      arm: arms, back: [box(103, 40, 137, 108), ...seatFront],
      gear: (G) => both(G, (L) => [L.hand[2] + 3, len < 4 ? dbEnd(L.hand) : dbBar(L.hand, 0, len)]),
    });
  } },
  schulterpresse: { hot: 'shoulders', pose: (u) => {
    const pivot = [72, 112, 0], hand = polar(pivot, lerp(-20, 32, u), 53);
    return {
      hip: [108, 45], a: 90, leg: feet(146), arm: to(hand[0], hand[1], [0.2, -1, 0.5], 14), hold: 'grip',
      back: [bar([92, 40], [90, 100], 11, PAD, 0.9), bar([94, 38], [124, 38], 8, PAD, 0.9), bar([104, 34], [104, 2], 7), bar([62, 2], [128, 2], 4),
        bar([62, 2], [62, 118], 8), box(46, 6, 58, 70, INK), bar([62, 112], pivot, 5)],
      gear: ({ near, far }) => [far, near].map((L) => [L.hand[2] - 1, [bar(pivot, L.hand, 4, METAL), disc(pivot, 5, METAL)]]),
    };
  } },
  'schulterdruecken-multipresse': { hot: 'shoulders arms', pose: (u) => ({
    hip: [108, 45], a: 97, leg: feet(146), arm: to(119, lerp(102, 137.5, u), [0.5, -1, 0.6], 14), hold: 'plate',
    back: [bar([98, 38], [87, 100], 11, PAD, 0.9), bar([94, 38], [122, 38], 8, PAD, 0.9), bar([104, 34], [104, 2], 7), bar([84, 2], [132, 2], 4),
      bar([119, 2], [119, 182], 3, METAL), bar([136, 2], [136, 184], 7), bar([62, 184], [136, 184], 5), bar([62, 2], [62, 184], 7), bar([54, 2], [146, 2], 4)],
  }) },
  'z-press': { hot: 'shoulders abs', pose: (u) => ({
    hip: [96, 10], a: 90, leg: fk(0, 0), foot: 25, arm: overhead(u, [109, 57], [97, 106]), hold: 'plate', back: [mat(70, 200)],
  }) },
  frontheben: { hot: 'shoulders', pose: (u) => ({
    hip: [110, 82], leg: feet(111, 5, [1, 0.2, 0]), arm: fk(lerp(-85, 2, u), lerp(-80, 7, u)), hold: 'db',
  }) },
  'frontheben-kabel': { hot: 'shoulders', pose: (u) => ({
    hip: [118, 82], leg: [feet(132, 5, [1, 0.2, 0]), feet(102, 5, [1, 0.2, 0])], arm: fk(lerp(-92, 3, u), lerp(-88, 8, u)), hold: 'grip', back: tower(46, 70),
    gear: ({ both: hands }) => [[0.5, cable([56, 12, 0], hands)]],
  }) },
  'seitheben-kabel': { hot: 'shoulders', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120, 82], leg: to(13, 5, [0.2, 0, 1], 0),
    arm: [vec(lerp([0.02, -1, 0.2], [1, 0, 0.1], u), lerp([-0.45, -1, 0.3], [0.97, 0.03, 0.2], u)), to(12, 85, [1, 0.2, 0])],
    back: tower(52, 60), cableTo: [62, 12],
    gear: ({ near }) => [[near.hand[2] + 2, [bar(add(near.hand, [0, -5, 0]), add(near.hand, [0, 5, 0]), 4, METAL)]]],
  }) },
  'seitheben-maschine': { hot: 'shoulders', pose: (u) => seatedFront({
    arm: vec(lerp([0.22, -1, 0], [1, 0.02, 0], u), [0, -0.55, 0.85]),
    back: [bar([78, 2], [78, 100], 6), bar([162, 2], [162, 100], 6), bar([78, 100], [162, 100], 6), box(105, 40, 135, 96), ...seatFront],
    // Hebelarm dreht am Schultergelenk, das Polster liegt außen am Oberarm.
    gear: (G) => both(G, (L) => {
      const d = unit([L.elbow[0] - L.sh[0], L.elbow[1] - L.sh[1], 0]), n = [-d[1] * L.s, d[0] * L.s, 0];
      const c = add(add(L.elbow, d, -3), n, 8);
      return [L.elbow[2] + 6, [bar(L.sh, c, 3.5, METAL), disc(L.sh, 4, METAL), bar(add(c, d, -7), add(c, d, 7), 9, PAD)]];
    }),
  }) },
  'cuban-press': { main: 0.75, slow: 2, hot: 'shoulders', pose: (u) => {
    const at = (upper, fore) => ({ view: 'front', tilt: 0.12, hip: [120, 82], leg: to(13, 5, [0.2, 0, 1], 0), arm: vec(upper, fore), hold: 'dbFront' });
    return tween(u, at([0.2, -1, 0], [0.05, -1, 0.1]), at([1, 0, 0.15], [0.05, -1, 0.15]), at([1, 0, 0.15], [0, -0.05, 1]),
      at([1, 0, 0.15], [0, 1, 0.05]), at([0.3, 1, 0], [-0.15, 1, 0]));
  } },
  'aufrechtes-rudern': { hot: 'shoulders back', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120, 82], leg: to(13, 5, [0.2, 0, 1], 0), arm: to(17, lerp(78, 114, u), [1, 0.5, 0.1], 11),
    gear: ({ near, far }) => {
      const y = near.hand[1], end = (x) => [x, y, 11];
      return [[14, [bar(end(62), end(178), 3.5, METAL), ...[68, 172].map((x) => bar([x, y - 13, 11], [x, y + 13, 11], 7))]],
        ...[near, far].map((L) => [15, [disc(L.hand, 3.8, SKIN)]])];
    },
  }) },
  langhantelcurls: { hot: 'arms', pose: (u) => ({ hip: [118, 82], leg: STAND, arm: curl(-87, -78, 55, u), hold: 'plate' }) },
  hammercurls: { hot: 'arms', pose: (u) => ({
    hip: [118, 82], leg: STAND, arm: curl(-87, -84, 48, u),
    // Neutraler Griff: die Hantel liegt quer zum Unterarm in der Bildebene.
    gear: (G) => both(G, (L) => [L.hand[2] + 2, [...dbBar(L.hand, angle(L.elbow, L.hand) + 90, 10), disc(L.hand, 3.4, SKIN)]]),
  }) },
  konzentrationscurls: { hot: 'arms', pose: (u) => ({
    hip: [100, 45], a: 55, n: 48, leg: [to(146, 5, [0, 1, 0.5], 34), feet(140)], skew: 0.5, tilt: 0.2,
    arm: [curl(-86, -74, 66, u), to(137, 50, [-0.4, 0.4, -1])], hold: 'dbNear', back: chair(78, 116, 37),
  }) },
  scottcurls: { down: false, hot: 'arms', pose: (u) => ({
    hip: [90, 45], a: 78, leg: feet(134), arm: curl(-40, -36, 82, u), hold: 'plate',
    back: [...chair(76, 106, 37), bar([95, 79], [125, 57], 12, PAD, 0.9), bar([114, 66], [124, 2], 6), bar([108, 2], [146, 2], 4)],
  }) },
  schraegbankcurls: { hot: 'arms', pose: (u) => ({
    hip: [128, 50], a: 125, leg: feet(170), arm: curl(-96, -94, 40, u), hold: 'db', rest: [[117.4, 42.6], [0.82, 0.57]],
    back: [bar([122, 36], [120, 2], 6), bar([88, 80], [82, 2], 5), bar([66, 2], [138, 2], 4), bar([121, 37], [146, 37], 8, PAD, 0.9), bar([119, 40], [77, 101], 11, PAD, 0.9)],
  }) },
  'spider-curls': { hot: 'arms', pose: (u) => ({
    hip: [82, 62], a: 40, n: 52, leg: feet(31, 8, [1, -0.3, 0]), foot: -45, arm: curl(-90, -86, 62, u), hold: 'plate',
    back: [bar([89, 50], [125, 80], 11, PAD, 0.9), bar([102, 66], [112, 2], 6), bar([92, 58], [78, 2], 5), bar([66, 2], [132, 2], 4)],
  }) },
  'reverse-curls': { hot: 'arms', pose: (u) => ({
    hip: [118, 82], leg: STAND, skew: 0.85, tilt: 0.22, arm: curl(-86, -76, 42, u),
    // Obergriff: Handrücken und Knöchel liegen sichtbar über der Stange.
    gear: ({ near, far }) => {
      const over = unit([0, 1, 2].map((i) => near.hand[i] - far.hand[i])), f = angle(near.elbow, near.hand);
      return [[24, [bar(add(far.hand, over, -15), add(near.hand, over, 15), 3.5, METAL),
        ...[add(far.hand, over, -12), add(near.hand, over, 12)].flatMap((p) => [disc(p, 10), disc(p, 2.5, METAL)])]],
        ...[far, near].map((L) => [25, [bar(add(L.hand, [0, 2.5, 0]), add(polar(L.hand, f - 25, 6), [0, 1, 0]), 7, SKIN)]])];
    },
  }) },
  kabelcurls: { hot: 'arms', pose: (u) => ({
    hip: [108, 82], leg: feet(110, 5, [1, 0.2, 0]), arm: curl(-87, -74, 52, u), hold: 'grip', back: tower(184, 70), cableTo: [173, 12],
  }) },
  bizepsmaschine: { hot: 'arms', pose: (u) => {
    const pivot = [120, 77, 0];
    return {
      hip: [86, 45], a: 76, leg: feet(130), arm: curl(-26, -20, 100, u), hold: 'grip',
      back: [...chair(72, 102, 37), benchPad([96, 80], [122, 68]), bar([120, 70], [128, 2], 8), bar([108, 2], [190, 2], 4),
        box(164, 4, 188, 92, INK), ...[18, 30, 42, 54].map((y) => bar([167, y], [185, y], 4)), bar([176, 92], [176, 104], 3, METAL), bar([176, 104], pivot, 2, METAL)],
      gear: ({ near, far }) => [far, near].map((L) => [L.hand[2] - 1, [bar(pivot, L.hand, 4.5, METAL), disc(pivot, 7, METAL), disc(pivot, 2.5, PAD)]]),
    };
  } },
  'zottman-curls': { loop: 5, main: 0.65, hot: 'arms', pose: (u) => {
    // Kreislauf: hoch im Untergriff, oben drehen, im Obergriff senken, unten zurückdrehen.
    const s = (a, b) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, (u - a) / (b - a))))) / 2;
    const lift = s(0, 0.3) - s(0.45, 0.88), turn = s(0.32, 0.43) - s(0.9, 1);
    return {
      hip: [118, 82], leg: STAND, skew: 0.45, arm: curl(-87, -84, 48, lift),
      gear: (G) => both(G, (L) => {
        const f = angle(L.elbow, L.hand), len = 9 * Math.sin(Math.PI * turn);
        const bell = len < 4 ? dbEnd(L.hand) : dbBar(L.hand, f + 90, len);
        const knuckles = turn > 0.5 ? [bar(L.hand, polar(L.hand, f - 20, 6), 7, SKIN)] : [];
        return [L.hand[2] + 2, [...bell, ...knuckles]];
      }),
    };
  } },
  handgelenkcurls: { hot: 'arms', pose: (u) => ({
    hip: [92, 45], a: 65, leg: feet(146), arm: fk(-80, -16), back: chair(74, 108, 37), gear: wristGear(lerp(-70, 50, u), false),
  }) },
  'reverse-handgelenkcurls': { hot: 'arms', pose: (u) => ({
    hip: [88, 46], a: 68, leg: fk(-88, 182), foot: 196, arm: fk(-62, -3), gear: wristGear(lerp(-62, 45, u), true),
    back: [mat(30, 120), bar([114, 54], [112, 2], 5), bar([164, 54], [168, 2], 5), bar([108, 57], [170, 57], 8, PAD, 0.9)],
  }) },
};
