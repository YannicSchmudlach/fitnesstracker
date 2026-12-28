// Yoga im Stehen: Haltungen (u=0 Einnehmen, u=1 Endhaltung) und die beiden Sonnengrüße als Kreislauf.
import {
  UPPER, FORE, BACK1, BACK2, INK, RIM, CREAM, path, lerp, polar, ik, mat, step, feet, fk, vec, to, tween,
} from './figure-kit.js';

// ---------- Sonnengruß ----------
const shoulder = (k) => polar(polar([k.h[0], k.h[1], 0], k.a, BACK1), k.b, BACK2);
const HANDS = [145, 4];
/** Freier Arm: Winkel von Ober- und Unterarm. Aufgestützter Arm: Ziel der Hand. */
const air = (a1, a2 = a1) => ({ f: [a1, a2] });
const planted = { t: HANDS };
const deg = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
/** Winkel, mit denen die Hand aus der Luft an einem Punkt liegt (Ellbogen nach hinten). */
const reach = (k, x, y) => {
  const s = shoulder(k), [e, h] = ik(s, [x, y, 0], UPPER, FORE, [-1, 0.3, 0]);
  return air(deg(s, e), deg(e, h));
};
const withArm = (k, x, y) => ({ ...k, arm: reach(k, x, y) });
const pair = (v) => (Array.isArray(v) ? v : [v, v]);
const pose = (h, a, b, n, near, far, arm, foot = 0, knee = [1, 0.1]) => ({
  h, a, b, n, ankle: [near, far], arm, foot: pair(foot), knee: Array.isArray(knee[0]) ? knee : [knee, knee],
});

const BERG = pose([128, 83], 90, 90, 90, [128, 5], [128, 5], air(-90, -86));
const HOCH = pose([127, 83], 92, 98, 100, [128, 5], [128, 5], air(94));
const STUHL = pose([106, 58], 62, 68, 70, [128, 5], [128, 5], air(62, 64));
const BEUGE = withArm(pose([117, 78], -58, -82, -90, [128, 5], [128, 5]), ...HANDS);
const HALB = withArm(pose([113, 79], 4, 8, 14, [128, 5], [128, 5]), 140, 40);
const BRETT = pose([102, 37.7], 21, 21, 18, [29, 10], [29, 10], planted, -90, [0, -1]);
const TIEF = pose([106, 21], 8, 8, 12, [29, 10], [29, 10], planted, -90, [0, -1]);
const AUF = pose([115, 30], 5, 58, 80, [40, 8], [40, 8], planted, -175, [0, -1]);
const AB = pose([83, 77], -48, -50, -70, [51, 5], [51, 5], planted, 0);
// Hände bleiben liegen, ein Fuß nach dem anderen wandert.
const HOCKE = pose([105, 48], -8, -20, -20, [128, 5], [128, 5], planted);
const SCHRITT_R = pose([90, 42], 8, 10, 14, [128, 5], [29, 10], planted, [0, -90], [[1, 0.6], [0, -1]]);
const SCHRITT_L = pose([90, 42], 8, 10, 14, [29, 10], [128, 5], planted, [-90, 0], [[0, -1], [1, 0.6]]);
const KRIEGER_R = pose([90, 45], 92, 96, 92, [128, 5], [26, 5], air(94));
const KRIEGER_L = { ...KRIEGER_R, ankle: [KRIEGER_R.ankle[1], KRIEGER_R.ankle[0]] };

const hand = (k) => (k.arm.t ? k.arm.t : polar(polar(shoulder(k), k.arm.f[0], UPPER), k.arm.f[1], FORE).slice(0, 2));
const ease = (t) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2;
/** Kreislauf: jede Haltung kurz ruhig, dann weich in die nächste. Ein Fuß, der weit wandert, hebt ab. */
const flow = (stops) => (u) => {
  const x = u * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x));
  const A = stops[i], B = stops[i + 1], k = ease((x - i - 0.25) / 0.75);
  const free = !A.arm.t && !B.arm.t;
  // Weiter Schritt: Hüfte hoch, sonst streift das Knie den Boden.
  const rise = [0, 1].some((s) => Math.abs(A.ankle[s][0] - B.ankle[s][0]) > 60) ? 14 : 0;
  // Der Rumpf neigt sich dabei, damit die Hände am Boden bleiben.
  const dip = A.arm.t && B.arm.t ? 1.2 * rise * Math.sin(Math.PI * k) : 0;
  return {
    hip: [lerp(A.h[0], B.h[0], k), lerp(A.h[1], B.h[1], k) + rise * Math.sin(Math.PI * k)], a: lerp(A.a, B.a, k) - dip, b: lerp(A.b, B.b, k) - dip, n: lerp(A.n, B.n, k),
    leg: [0, 1].map((s) => {
      const lift = Math.abs(A.ankle[s][0] - B.ankle[s][0]) > 30 ? 16 * Math.sin(Math.PI * k) : 0;
      const [px, py] = lerp(A.knee[s], B.knee[s], k);
      return to(lerp(A.ankle[s][0], B.ankle[s][0], k), lerp(A.ankle[s][1], B.ankle[s][1], k) + lift, [px, py, 0]);
    }),
    foot: lerp(A.foot, B.foot, k),
    arm: free ? fk(...lerp(A.arm.f, B.arm.f, k)) : to(...lerp(hand(A), hand(B), k), [-1, 0.25, 0.6]),
    // Der Ausschnitt wird nur bei u = 0, 0,5 und 1 gemessen: Platz für die Arme oben vormerken.
    back: [mat(16, 196), (pr) => { pr([128, 188]); return []; }],
  };
};

const VINYASA = [BRETT, TIEF, AUF, AB];
const HIN = [BERG, HOCH, BEUGE, HALB, HOCKE, SCHRITT_R];
const HER = [SCHRITT_R, HOCKE, HALB, BEUGE];
const GRUSS_A = [...HIN, ...VINYASA, ...HER, HOCH, BERG];
const GRUSS_B = [BERG, STUHL, ...HIN.slice(2), ...VINYASA,
  SCHRITT_R, KRIEGER_R, SCHRITT_R, ...VINYASA, SCHRITT_L, KRIEGER_L, SCHRITT_L, ...VINYASA, ...HER, STUHL, BERG];
/** Stelle einer Haltung im Kreislauf, für das Standbild. */
const at = (stops, k) => stops.indexOf(k) / (stops.length - 1);

// ---------- Haltungen ----------
const swing = (u, from, mid, upTo) => fk(...tween(u, from, mid, upTo));
/** Hält im Bildausschnitt oben Platz frei (gemessen wird nur bei u = 0, 0,5 und 1). */
const room = (y) => (pr) => { pr([120, y]); return []; };
// Die Figur dreht von vorn beide Schuhe nach außen. Der hintere Fuß steht quer: ein Schuh zum Betrachter deckt ihn ab.
const crosswise = ({ far }) => [[45, [(pr) => {
  const [x, y] = pr(far.ankle), tr = `translate(${x - 2} ${y})`;
  return [path('M-7.5 0Q-7 -4 0 -4Q7 -4 7.500 0V5.800H-7.500Z', INK, RIM, 0.6, 1, tr), path('M-6 3.800H6', 'none', CREAM, 1.3, 0.9, tr)];
}]]];
/** Weiter Stand von vorn mit gebeugtem vorderem (rechtem) Bein. */
const lunge = (u) => ({
  view: 'front', hip: [lerp(120, 129, u), lerp(60, 46, u)], back: [mat(40, 202)], gear: crosswise,
  leg: [to(56, 5, [1, 0.6, 0.3]), to(61, 5, [0.1, 1, 0])],
});
/** Ausfallschritt von der Seite: vorderes Knie über dem Fuß. */
const split = (u, hipY, backX, backY) => ({
  hip: [lerp(106, 113, u), lerp(70, hipY, u)],
  leg: [to(152, 5, [1, 0.5, 0]), to(backX, backY, [0.6, -1, 0])], back: [mat(36, 196)],
});

export default {
  berg: { hold: true, hot: 'legs abs', tip: 'head', pose: (u) => ({
    view: 'front', hip: [120, lerp(81, 83, u)], shrug: lerp(3, -2, u), leg: to(8, 5, [0.2, 0, 1]),
    arm: vec([lerp(0.12, 0.32, u), -1, 0], [lerp(0.02, 0.3, u), -1, lerp(0.1, 0.4, u)]), back: [mat(70, 170)],
  }) },
  baum: { hold: true, hot: 'legs glutes', tip: 'foot', pose: (u) => ({
    view: 'front', hip: [lerp(120, 117, u), 83],
    leg: [to(lerp(9, -1, u), lerp(5, 26, u), [1, 0.05, lerp(0.8, 0.15, u)]), to(5, 5, [0.1, 0, 1])],
    arm: to(2, lerp(108, 178, u), [1, lerp(-0.6, 0, u), 0.2], lerp(12, 0, u)), back: [mat(70, 170)],
  }) },
  stuhl: { hold: true, hot: 'legs glutes', tip: 'hip', pose: (u) => ({
    hip: [lerp(120, 96, u), lerp(83, 56, u)], a: lerp(90, 58, u), b: lerp(90, 66, u), leg: feet(122, 5, [1, 0.3, 0]),
    arm: swing(u, [-90, -86], [-10, -5], [66, 68]), back: [mat(60, 180)],
  }) },
  'stuhl-drehung': { hold: true, hot: 'back abs legs', tip: 'chest', pose: (u) => {
    const x = lerp(127, 125, u), y = lerp(105, 104, u);
    return {
      hip: [lerp(116, 98, u), lerp(82, 56, u)], a: lerp(80, 52, u), b: lerp(80, 46, u), n: lerp(85, 62, u), twist: -75 * u,
      leg: feet(122, 5, [1, 0.3, 0]),
      arm: [tween(u, vec([0.2, -1, 0.3], [0.7, 0.7, -0.4]), vec([1, 0.2, 0.3], [-0.4, 0.6, -0.4]), vec([-0.2, 1, 0.3], [0.4, -0.9, -0.3])),
        to(x, y, [0.3, -1, -0.3], 0)], back: [mat(60, 180)],
    };
  } },
  'krieger-1': { hold: true, hot: 'legs glutes shoulders', tip: 'hand', pose: (u) => ({
    ...split(u, 45, lerp(62, 46, u), 5), a: 90, b: lerp(90, 102, u), n: lerp(90, 106, u), foot: [0, 0],
    arm: swing(u, [-90, -86], [0, 4], [98, 100]),
  }) },
  'krieger-2': { hold: true, hot: 'legs shoulders', tip: 'hip', pose: (u) => ({
    ...lunge(u), arm: vec([1, lerp(-1.6, 0, u), 0]),
  }) },
  'krieger-3': { hold: true, hot: 'glutes legs back', tip: 'foot', pose: (u) => {
    const leg = lerp(-100, -180, u), k = polar([0, 0], leg, 1);
    return {
      hip: [112, lerp(81, 83, u)], a: lerp(80, 0, u), b: lerp(80, 3, u), n: lerp(85, 14, u),
      leg: [to(112, 5, [1, 0.1, 0]), vec([k[0], k[1], 0])], foot: [0, lerp(0, -90, u)],
      arm: fk(lerp(-80, 4, u), lerp(-70, 4, u)), back: [mat(60, 180)],
    };
  } },
  'umgekehrter-krieger': { hold: true, hot: 'legs abs', tip: 'hand', pose: (u) => ({
    ...lunge(1), a: lerp(90, 106, u), b: lerp(90, 122, u), n: lerp(90, 112, u),
    back: [mat(40, 202), room(168)],
    arm: [tween(u, vec([1, 0, 0]), vec([0.3, 1, 0]), vec([-0.05, 1, 0], [-0.55, 0.8, 0])),
      tween(u, vec([1, 0, 0]), vec([1, -0.6, 0]), vec([0.55, -1, 0], [0.45, -1, 0]))],
  }) },
  dreieck: { hold: true, hot: 'legs abs', tip: 'hand', pose: (u) => ({
    view: 'front', hip: [lerp(120, 108, u), lerp(72, 69, u)], a: lerp(90, 30, u), b: lerp(90, 14, u), n: lerp(90, 22, u),
    leg: to(45, 5, [0.1, 0, 1]), arm: [vec([lerp(1, 0.04, u), -u, 0]), vec([lerp(1, -0.04, u), u, 0])], back: [mat(44, 196), room(176)],
    gear: crosswise,
  }) },
  'gedrehtes-dreieck': { hold: true, hot: 'back legs abs', tip: 'hand', pose: (u) => ({
    hip: [lerp(112, 107, u), lerp(71, 75, u)], a: lerp(90, -4, u), b: lerp(90, -10, u), n: lerp(90, 12, u), twist: -80 * u, skew: 0.5, tilt: 0.2,
    leg: [to(140, 5, [1, 0.1, 0]), to(74, 5, [1, 0.1, 0])],
    arm: [vec([lerp(0.1, -0.1, u), lerp(-1, 1, u), lerp(1, 0.1, u)]), to(lerp(122, 150, u), lerp(78, 24, u), [-1, 0, -0.4])],
    back: [mat(50, 180)],
    // Block unter der unteren Hand, in derselben Tiefe wie die Hand.
    gear: ({ far }) => [[far.hand[2] - 0.5, step(141, 159, 21).map((item) => (pr) => item((p) => pr([p[0], p[1], far.hand[2]])))]],
  }) },
  'seitlicher-winkel': { hold: true, hot: 'legs abs', tip: 'hand', pose: (u) => ({
    ...lunge(1), a: lerp(90, 40, u), b: lerp(90, 30, u), n: lerp(90, 40, u),
    arm: [to(lerp(64, 68, u), lerp(97, 10, u), [1, 0.3, 0.3], 8),
      tween(u, vec([1, 0, 0]), vec([0.1, 1, 0]), vec([-0.8, 0.62, 0]))],
  }) },
  halbmond: { hold: true, hot: 'glutes legs abs', tip: 'foot', pose: (u) => {
    // Der Standfuß bleibt stehen, Hand und Block wandern unter die Schulter nach vorn.
    const b = lerp(25, 0, u), hip = [lerp(108, 124, u), lerp(68, 89, u)], a = lerp(35, 0, u);
    const x = shoulder({ h: hip, a, b })[0] + 15 * Math.sin((b * Math.PI) / 180) + 1;
    return {
      view: 'front', hip, a, b, n: lerp(30, 12, u), tipFar: true,
      leg: [to(8, 5, [0.2, 0, 1]), vec([1, lerp(-1.3, 0.07, u), 0])],
      arm: [to(x - 120, lerp(25, 24, u), [1, 0, 0.3]), vec([lerp(1, -0.02, u), lerp(-0.4, 1, u), 0])],
      back: [mat(46, 196), ...step(x - 10, x + 10, 21)],
    };
  } },
  pyramide: { hold: true, hot: 'legs back', tip: 'head', pose: (u) => ({
    hip: [108, lerp(72, 73.9, u)], a: lerp(90, -22, u), b: lerp(90, -48, u), n: lerp(90, -62, u),
    leg: [to(144, 5, [1, 0.1, 0]), to(72, 5, [1, 0.1, 0])],
    arm: to(lerp(114, 146, u), lerp(70, 6, u), [-1, 0.2, 0.3]), back: [mat(50, 180)],
  }) },
  'hoher-ausfallschritt': { hold: true, hot: 'legs glutes', tip: 'hand', pose: (u) => ({
    ...split(u, 52, lerp(58, 47, u), 13), a: 90, b: 90, foot: [0, -68],
    arm: swing(u, [-90, -86], [0, 4], [86, 88]),
  }) },
  'stehende-vorbeuge': { hold: true, hot: 'legs back', tip: 'head', pose: (u) => ({
    hip: [lerp(120, 96, u), lerp(83, 75, u)], a: lerp(90, -34, u), b: lerp(90, -68, u), n: lerp(90, -80, u),
    leg: feet(120, 5, [1, 0.1, 0]), arm: to(lerp(122, 138, u), lerp(80, 7, u), [-1, 0.3, 0.6]), back: [mat(60, 180)],
  }) },
  // Schräg von der Seite: die Beine grätschen in die Tiefe, der Oberkörper klappt nach vorn.
  'graetsche-stehend': { hold: true, hot: 'legs back', tip: 'head', pose: (u) => ({
    skew: 1.35, tilt: 0.06, hip: [lerp(120, 100, u), 67],
    a: lerp(90, -18, u), b: lerp(90, -26, u), n: lerp(90, -20, u),
    leg: to(120, 5, [1, 0, 0], 48),
    arm: to(lerp(122, 142, u), tween(u, 72, 68, 4), [-1, 0.3, 0.6], lerp(13, 12, u)), back: [mat(60, 180)],
  }) },
  goettin: { hold: true, hot: 'legs glutes shoulders', tip: 'hip', pose: (u) => ({
    view: 'front', hip: [120, lerp(72, 45, u)], leg: to(48, 5, [1, 0.5, 0.3]),
    arm: tween(u, vec([0.3, -1, 0], [0.2, -1, 0]), vec([1, -0.2, 0], [0.6, 0.6, 0]), vec([1, -0.02, 0], [0, 1, 0])), back: [mat(52, 188)],
  }) },
  adler: { hold: true, hot: 'legs shoulders', tip: 'chest', pose: (u) => ({
    view: 'front', hip: [118, lerp(82, 68, u)],
    leg: [to(lerp(9, -15, u), lerp(5, 23, u), [lerp(0.2, -0.3, u), 0.2, 1], lerp(8, 2, u)), to(lerp(9, 0, u), 5, [0.2, 0, 1])],
    arm: [tween(u, vec([1, 0, 0]), vec([0, -0.2, 1], [0, 0.3, 1]), vec([-0.68, -0.42, 0.6], [0.3, 1, 0])),
      tween(u, vec([1, 0, 0]), vec([0, -0.2, 1], [0, 0.3, 1]), vec([-0.72, -0.12, 0.68], [0.3, 1, 0.1]))],
    back: [mat(70, 170)],
  }) },
  taenzer: { hold: true, hot: 'legs glutes back', tip: 'foot', pose: (u) => {
    // Die hintere Hand hält den Fuß, deshalb ergibt sich ihr Ziel aus den Beinwinkeln.
    const thigh = lerp(-100, -192, u), shin = lerp(-260, -280, u), foot = polar(polar([112, 82], thigh, 40), shin, 38);
    return {
      hip: [112, 82], a: lerp(88, 70, u), b: lerp(90, 66, u), n: lerp(90, 78, u), skew: 0.4,
      leg: [to(112, 5, [1, 0.1, 0]), fk(thigh, shin)], foot: [0, lerp(60, 100, u)],
      arm: [fk(lerp(-80, 34, u), lerp(-60, 40, u)), to(foot[0], foot[1], [0.2, -1, 0])], back: [mat(60, 180)],
    };
  } },
  'sonnengruss-a': { hot: 'back shoulders abs legs', loop: 34, main: at(GRUSS_A, AUF), pose: flow(GRUSS_A) },
  'sonnengruss-b': { hot: 'legs shoulders back abs', loop: 45, main: at(GRUSS_B, KRIEGER_R), pose: flow(GRUSS_B) },
};
