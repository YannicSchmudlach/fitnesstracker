// Yoga im Sitzen und Liegen: ruhige Halteübungen. u=0 Einnehmen, u=1 Endhaltung.
import { INK, CREAM, PAD, lerp, polar, stroke, bar, plane, mat, wall, vec, fk, to, tween } from './figure-kit.js';

// Schneidersitz von vorn: Füße liegen unter dem jeweils anderen Knie.
const F = 26;
const cross = [vec([0.75, -0.12, 0.65], [-0.93, -0.02, 0.4]), vec([0.85, -0.14, 0.5], [-0.97, 0, 0.12])];
const sitting = (over) => ({ view: 'front', tilt: 0.45, hip: [120, F + 10], leg: cross, foot: [10, 10], back: [plane(56, 184, F, 46)], ...over });
// Rückenlage, schräg von oben.
const G = 50;
const supine = (over) => ({ skew: 0.3, tilt: 0.8, hip: [126, G + 10], a: 180, n: 180, rest: [[0, G], [0, 1]], back: [plane(36, 214, G, 66)], ...over });
const long = vec([1, -0.04, 0.08]);
const tArm = vec([0, -0.1, 1]);
// Der Ausschnitt wird nur bei u = 0, 0,5 und 1 gemessen: Platz für die Hand oben vormerken.
const headroom = (y) => (pr) => { pr([120, y]); return []; };

export default {
  // Ein Atemzug je Durchlauf: Schultern und Brustkorb heben sich, die Hände bleiben auf den Knien.
  'schneidersitz-atmung': { loop: 6, main: 0, hot: 'chest', tip: 'chest', pose: (u) => {
    const air = (1 - Math.cos(u * 2 * Math.PI)) / 2;
    return sitting({
      leg: [vec([0.78, 0.14, 0.6], [-0.9, -0.3, 0.3]), vec([0.8, 0.12, 0.55], [-0.95, -0.26, 0.05])],
      shrug: 4 * air, slim: 1 + 0.14 * air, b: 90, n: 90,
      arm: [to(36, F + 22, [1, -0.1, 0], 22), to(38, F + 21, [1, -0.1, 0], 18)],
    });
  } },
  'seitdehnung-sitzend': { hold: true, hot: 'back abs', tip: 'hand', pose: (u) => sitting({
    a: lerp(90, 70, u), b: lerp(90, 58, u), n: lerp(90, 56, u),
    arm: [to(lerp(30, 48, u), lerp(F + 18, F + 4, u), [1, 0, 0], 10),
      tween(u, vec([0.7, -0.7, 0], [0.3, -1, 0]), vec([1, 0.3, 0], [0.7, 0.8, 0]), vec([-0.05, 1, 0], [-0.85, 0.5, 0]))],
    tipFar: true, back: [plane(56, 184, F, 46), headroom(140)],
  }) },
  drehsitz: { hold: true, hot: 'back abs', tip: 'hand', pose: (u) => sitting({
    // Ein Bein liegt angewinkelt am Boden, der andere Fuß ist darüber gekreuzt und das Knie zeigt nach oben.
    leg: [to(-10, F + 5, [0.2, 1, 0], 20), vec([0.85, -0.14, 0.5], [-0.97, 0, 0.12])],
    twist: -68 * u, slim: 1 - 0.26 * u, tipFar: true,
    // Die hintere Hand stützt, der Gegenarm drückt außen gegen das aufgestellte Knie.
    arm: [to(lerp(30, 29, u), lerp(F + 18, F + 11, u), [1, 0.2, -0.5], lerp(8, -17, u)),
      tween(u, vec([0.6, -0.8, 0], [0.25, -1, 0]), vec([0, -0.8, 0.8], [-0.6, 0.2, 0.6]), vec([-0.7, -0.7, 0.25], [-0.15, 1, 0.1]))],
  }) },
  'kopf-knie': { hold: true, hot: 'legs back', tip: 'head', pose: (u) => ({
    skew: 0.4, tilt: 0.6, hip: [84, 52], a: lerp(94, 42, u), b: lerp(92, 16, u), n: lerp(90, 6, u),
    leg: [vec([0.7, -0.06, 0.72], [-0.6, 0, -0.8]), fk(0, 0)], foot: [0, 80],
    arm: to(lerp(108, 156, u), lerp(54, 56, u), [-0.5, 1, 0.5], lerp(12, 0, u)), back: [plane(52, 180, 42, 56)],
  }) },
  kuhgesicht: { hold: true, hot: 'shoulders arms glutes', tip: 'hand', pose: (u) => sitting({
    hip: [120, F + 12], tilt: 0.4, back: [plane(56, 184, F, 46), headroom(134)],
    leg: [vec([-0.25, 0.05, 1], [1 * -0.9, -0.08, -0.45]), vec([-0.25, -0.15, 1], [-0.9, 0, -0.45])], foot: [0, 0],
    arm: [tween(u, vec([0.6, -0.8, 0], [0.2, -1, 0]), vec([1, 0, 0], [0.8, 0.6, 0]), vec([0.8, 0.8, 0], [0, 1, -0.2]), vec([0.35, 1, 0], [-0.75, -0.65, -0.5])),
      tween(u, vec([0.6, -0.8, 0], [0.2, -1, 0]), vec([0.7, -0.75, -0.1], [0.2, -0.7, -0.6]), vec([0.7, -0.75, -0.1], [-0.4, 0, -0.9]), vec([0.7, -0.7, -0.1], [-0.8, 0.55, -0.55]))],
  }) },
  boot: { hold: true, hot: 'abs legs', tip: 'foot', pose: (u) => {
    const leg = [lerp(52, 44, u), lerp(-55, 44, u)];
    return {
      hip: [116, 11], a: lerp(100, 125, u), leg: fk(...leg), foot: lerp(0, 120, u),
      arm: fk(lerp(-30, -2, u), lerp(-10, 4, u)), back: [mat(56, 186)],
    };
  } },
  fisch: { hold: true, hot: 'chest', tip: 'chest', pose: (u) => {
    const back = lerp(180, 138, u), up = lerp(180, 171, u);
    // Ellbogen bleiben am Boden: Oberarmwinkel folgt der Schulterhöhe, die Unterarme liegen flach.
    const shoulder = polar(polar([126, 11], back, 22), up, 24)[1];
    const elbow = (-Math.asin(Math.min(1, (shoulder - 4) / 27)) * 180) / Math.PI;
    return { hip: [126, 11], a: back, b: up, n: lerp(180, 228, u), rest: [[0, 0], [0, 1]], leg: fk(0, 0), foot: lerp(75, 30, u), arm: fk(elbow, 0), back: [mat(46, 214)] };
  } },
  'glueckliches-baby': { hold: true, hot: 'legs glutes', tip: 'foot', pose: (u) => supine({
    skew: 0.45, tilt: 0.55,
    leg: vec(lerp([0, 1, 0.1], [-0.82, 0.38, 0.45], u), lerp([1, -0.3, 0], [-0.05, 1, 0.05], u)), foot: lerp(20, 175, u),
    // Hände greifen von außen an die Fußkanten.
    arm: to(lerp(100, 86, u), lerp(G + 6, G + 45, u), [0, -0.3, 1], lerp(18, 25, u)),
  }) },
  'liegende-drehung': { hold: true, hot: 'back glutes', tip: 'foot', pose: (u) => supine({
    tipFar: true,
    leg: [long, vec(lerp([0.35, 0.94, 0], [0.3, 0.1, -0.95], u), lerp([0.6, -0.8, 0], [0.9, -0.15, -0.35], u))], foot: 75,
    arm: tArm,
  }) },
  'liegender-schmetterling': { hold: true, hot: 'legs', tip: 'head', pose: (u) => supine({
    tilt: 0.95,
    leg: vec(lerp([0.6, 0.8, 0.05], [0.62, -0.04, 0.78], u), lerp([0.6, -0.8, -0.05], [0.35, -0.02, -0.94], u)), foot: lerp(30, 70, u),
    arm: vec([0.55, -0.08, 0.83]),
    // Schmalere Matte, damit die Vorderkante im Bild bleibt.
    back: [plane(36, 214, G, 52)],
    // Eigener Pfeil am sinkenden Knie (der Kachelpfeil kennt kein Knie).
    gear: ({ near }) => [[70, [(pr) => {
      const [x, y] = pr(near.knee), l = 20 * u;
      if (l < 4) return [];
      const d = `M${x + 13} ${y - l}L${x + 13} ${y}M${x + 9} ${y - 6}L${x + 13} ${y}L${x + 17} ${y - 6}`;
      return [stroke(d, INK, 5.5), stroke(d, CREAM, 2.6)];
    }]]],
  }) },
  'beine-an-der-wand': { hold: true, hot: 'legs', tip: 'foot', pose: (u) => ({
    skew: 0.25, tilt: 0.3, hip: [146, 30], a: 180, n: 180, rest: [[0, 20], [0, 1]],
    leg: fk(lerp(150, 90, u), lerp(25, 90, u)), foot: lerp(90, 175, u),
    arm: vec([lerp(1, 0.25, u), -0.1, lerp(0.15, 1, u)]),
    back: [...wall(153, 170, 124), plane(56, 153, 20, 40), bar([150, 21, -20], [150, 21, 20], 3, PAD)],
  }) },
  shavasana: { hold: true, hot: '', tip: 'chest', pose: (u) => supine({
    skew: 0.15, tilt: 0.95,
    leg: vec(lerp([0.6, 0.8, 0], [1, -0.04, 0.17], u), lerp([0.6, -0.8, 0], [1, -0.04, 0.12], u)), foot: lerp(20, 55, u),
    arm: vec(lerp([1, -0.1, 0.15], [0.82, -0.08, 0.56], u)),
    // Decke unter dem Kopf.
    back: [plane(36, 214, G, 56), plane(48, 84, G + 1, 20)],
  }) },
};
