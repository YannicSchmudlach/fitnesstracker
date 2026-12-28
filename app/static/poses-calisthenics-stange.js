// Calisthenics an Stange, Ringen, Barren und Mast.
import { METAL, WOOD, BACK1, BACK2, lerp, polar, bar, disc, step, fk, to, vec, tween, ring, mat } from './figure-kit.js';

// Stange von der Seite: Pfosten abseits, damit er nicht durch den Körper läuft.
const rail = ([x, y], post = 36) => [bar([post, 0], [post, y], 5), bar([post - 14, 2], [post + 14, 2], 4), bar([post, y], [x, y], 3), disc([x, y], 4, METAL)];
const frontBar = (y, half = 62) => [bar([120 - half, 0], [120 - half, y + 4], 6), bar([120 + half, 0], [120 + half, y + 4], 6), bar([120 - half, y], [120 + half, y], 5, METAL)];
const beam = (y, x1, x2) => bar([x1, y], [x2, y], 5, WOOD);
const strap = (h, anchor) => [bar(anchor, [h[0], h[1] + 9, h[2]], 1.6, METAL, 0.2), ...ring(h, h[1] + 11)];
const dipBars = (y) => [bar([92, 0], [92, y - 3], 5), bar([160, 0], [160, y - 3], 5), bar([82, 2], [170, 2], 4), bar([86, y - 3], [166, y - 3], 5, METAL)];

/** Körper an festen Händen: Schulter, Rumpfwinkel a, Hüftbeugung flex, Kniebeugung knee. */
const body = (sh, a, flex, knee, hand, pole = [1, -0.4, 0.3]) => {
  const thigh = a + 180 + flex;
  return { hip: polar(sh, a + 180, BACK1 + BACK2).slice(0, 2), a, arm: to(hand[0], hand[1], pole), leg: fk(thigh, thigh - knee), foot: thigh - knee + 90 };
};
/** Gestreckte Arme: die Schulter hängt im Winkel arm unter der Stange. */
const hang = (at, arm, a, flex, knee, pole) => body(polar(at, arm + 180, 50.8), a, flex, knee, at, pole);

// Ringe von vorn: Hände fest bei ±x, die Hüfte hebt und senkt den Körper.
const ringPose = (x, handY, hipY, ankleUp, back, pole = [1, 0.2, -0.8]) => ({
  view: 'front', tilt: 0.12, hip: [120, hipY], arm: to(x, handY, pole, 0), leg: to(6, hipY - ankleUp, [0.1, 0, 1], -4 - (78 - ankleUp) * 0.7),
  back: [beam(208, 70, 170)], gear: ({ near, far }) => [[near.hand[2] - 1, strap(near.hand, [near.hand[0], 208, 0])], [far.hand[2] - 1, strap(far.hand, [far.hand[0], 208, 0])]],
});

const ringRow = (u) => {
  const line = lerp(29, 47, u), ankle = [180, 8], sh = polar(ankle, 180 - line, 124), hand = lerp([82, 119.5], [110, 104], u);
  return {
    hip: polar(ankle, 180 - line, 78).slice(0, 2), a: 180 - line, arm: to(hand[0], hand[1], [0.5, -0.8, 0.6]), leg: fk(-line, -line), foot: 62,
    back: [beam(204, 56, 140), bar([56, 0], [56, 204], 6)], gear: ({ near, far }) => [[near.hand[2] + 2, strap(near.hand, [97, 204, near.hand[2]])], [far.hand[2] - 1, strap(far.hand, [97, 204, far.hand[2]])]],
    shoulder: sh,
  };
};

const BAR = [120, 180];
const LEVER = [104, 172];

export default {
  dips: { down: true, hot: 'arms chest', tip: 'chest', pose: (u) => ({
    ...body(lerp([119, 138.6], [133, 112], u), lerp(84, 62, u), lerp(12, 34, u), 80, [120, 88], [-1, 0.2, 0.4]), back: dipBars(88),
  }) },
  'ring-dips': { down: true, hot: 'chest arms', tip: 'chest', pose: (u) => ringPose(lerp(21, 23, u), 92, lerp(96, 70, u), lerp(72, 46, u)) },
  ringstuetz: { hold: true, hot: 'arms shoulders', tip: 'hip', pose: (u) => ringPose(lerp(27, 20, u), 92, lerp(83, 96, u), 77.5, [], [1, 0, -0.6]) },
  'chin-ups': { hot: 'arms back', tip: 'chest', pose: (u) => ({
    ...body(lerp([120, 129.2], [107, 173], u), lerp(90, 96, u), lerp(4, 16, u), lerp(30, 60, u), BAR, [1, -0.6, 0.1]), back: rail(BAR),
  }) },
  'scapula-klimmzuege': { hot: 'back', tip: 'chest', pose: (u) => {
    // Schulter bleibt im Armkreis um die Stange; shrug schiebt den Rumpf darunter von tief nach hoch.
    const shrug = lerp(7, -5, u), arm = lerp(90, 86, u), a = lerp(90, 93, u), b = lerp(90, 98, u);
    const chest = polar(polar(BAR, arm + 180, 50.8), b + 180, shrug);
    return { ...hang(BAR, arm, a, lerp(2, -4, u), 55), hip: polar(polar(chest, b + 180, BACK2), a + 180, BACK1).slice(0, 2), b, shrug, back: rail(BAR) };
  } },
  'dead-hang': { hold: true, hot: 'arms back', tip: 'hip', pose: (u) => {
    const shrug = lerp(0, 5, u);
    return {
      ...body(lerp([120, 143], [120, 124.2], u), 90, lerp(46, 3, u), lerp(42, 40, u), BAR, [1, -0.2, 0.3]),
      shrug, back: [...rail(BAR), ...step(132, 172, 22)],
    };
  } },
  'australian-pull-ups': { hot: 'back arms', tip: 'chest', pose: (u) => {
    const line = lerp(10, 25, u), hip = polar([196, 8], 180 - line, 78);
    return { hip: hip.slice(0, 2), a: 180 - line, leg: fk(-line, -line), foot: 78, arm: to(98, 74, [0.4, -0.7, 0.7]), back: rail([98, 74], 58) };
  } },
  ringrudern: { hot: 'back arms', tip: 'chest', pose: ringRow },
  'brust-zur-stange': { hot: 'back arms', tip: 'chest', pose: (u) => ({
    ...body(lerp([120, 129.2], [104, 176], u), lerp(90, 122, u), lerp(8, 30, u), lerp(70, 90, u), BAR, [-0.6, -1, 0.5]),
    n: lerp(90, 100, u), back: rail(BAR),
  }) },
  'l-sit-klimmzuege': { hot: 'back abs arms', tip: 'chest', pose: (u) => ({
    ...body(lerp([120, 129.2], [108, 170], u), lerp(90, 97, u), lerp(90, 83, u), 0, BAR, [0.7, -0.8, 0.5]), back: rail(BAR),
  }) },
  'archer-klimmzuege': { alternate: true, hot: 'back arms', tip: 'chest', pose: (u, side = 0) => {
    const k = side ? -1 : 1, x = 120 + k * 17 * u, y = lerp(90, 112, u);
    return { view: 'front', hip: [x, y], leg: to(7, y - 77.5, [0, 0, 1], 0), arm: to(40, 180, [1, -0.6, 0.1], 0), back: frontBar(180) };
  } },
  'negative-klimmzuege': { down: true, slow: 2, hot: 'back arms', tip: 'chest', pose: (u) => ({
    ...body(lerp([107, 173], [120, 129.2], u), lerp(95, 90, u), lerp(30, 8, u), lerp(100, 40, u), BAR, [0.6, -1, 0.4]),
    back: [...rail(BAR), ...step(142, 192, 58)],
  }) },
  'muscle-ups': { slow: 1.4, hot: 'back arms chest', tip: 'chest', pose: (u) => {
    const at = [120, 165];
    const poses = [
      [[120, 114.2], 90, 14, 68], [[100, 158], 112, 30, 60], [[124, 182], 62, 50, 70], [[119, 215.6], 87, 8, 30],
    ].map(([sh, a, flex, knee]) => ({ sh, a, flex, knee }));
    const p = tween(u, ...poses);
    // Ellbogen: erst vorn-unten, nach dem Umgreifen hinten-oben.
    return { ...body(p.sh, p.a, p.flex, p.knee, at, tween(u, [0.6, -1, 0.3], [-0.2, -1, 0.5], [-1, 0.3, 0.5], [-1, 0, 0.3])), back: rail(at) };
  } },
  'front-lever-tuck': { hold: true, hot: 'back abs', tip: 'hip', pose: (u) => ({
    ...hang(LEVER, lerp(90, 68, u), lerp(100, 180, u), lerp(70, 112, u), lerp(90, 125, u), [0, -1, 0.6]), back: rail(LEVER, 34),
  }) },
  'front-lever': { hold: true, hot: 'back abs', tip: 'hip', pose: (u) => ({
    ...hang(LEVER, lerp(90, 68, u), lerp(100, 180, u), lerp(70, 0, u), lerp(90, 0, u), [0, -1, 0.6]), back: rail(LEVER, 34),
  }) },
  'back-lever-tuck': { hold: true, hot: 'back shoulders abs', tip: 'hip', pose: (u) => ({
    ...hang(LEVER, lerp(90, 112, u), lerp(-80, 0, u), 118, 130, [0, -1, 0.6]), back: rail(LEVER, 34),
  }) },
  'back-lever': { hold: true, hot: 'back shoulders abs', tip: 'foot', pose: (u) => ({
    ...hang(LEVER, lerp(90, 112, u), lerp(-80, 0, u), lerp(100, 0, u), lerp(120, 0, u), [0, -1, 0.6]), back: rail(LEVER, 34),
  }) },
  'skin-the-cat': { slow: 2, main: 0.5, hot: 'shoulders back abs', tip: 'hand', pose: (u) => {
    const p = tween(u, [90, 90, 5, 50], [78, 175, 120, 125], [92, 270, 140, 140], [108, 360, 110, 110], [125, 418, 15, 30]);
    return { ...hang(LEVER, p[0], p[1], p[2], p[3], [0, -1, 0.6]), back: [beam(196, 40, 150), bar([40, 0], [40, 196], 6)],
      gear: ({ near, far }) => [[near.hand[2] + 2, strap(near.hand, [104, 196, near.hand[2]])], [far.hand[2] - 1, strap(far.hand, [104, 196, far.hand[2]])]] };
  } },
  'knieheben-haengend': { hot: 'abs', tip: 'foot', pose: (u) => ({
    ...hang(BAR, 90, lerp(90, 98, u), lerp(2, 108, u), lerp(10, 115, u)), back: rail(BAR),
  }) },
  'beinheben-haengend': { hot: 'abs', tip: 'foot', pose: (u) => ({
    ...hang(BAR, lerp(90, 76, u), lerp(90, 102, u), lerp(2, 82, u), 4), back: rail(BAR),
  }) },
  'toes-to-bar': { hot: 'abs back', tip: 'foot', pose: (u) => ({
    ...hang(BAR, lerp(90, 62, u), lerp(90, 128, u), lerp(2, 142, u), 4, [1, 0, 0.6]), back: rail(BAR),
  }) },
  'scheibenwischer-haengend': { slow: 1.4, main: 1, hot: 'abs', tip: 'foot', pose: (u) => {
    // Das Becken dreht mit: Hüfte weicht aus, Rumpf neigt sich, die Schultern drehen gegen.
    const s = lerp(-1, 1, u), t = (66 * s * Math.PI) / 180, x = Math.sin(t), y = Math.cos(t);
    return {
      view: 'front', hip: [120 - 9 * s, 86], a: 90 - 11 * s, b: 90 - 4 * s, n: 90, twist: -20 * s, arm: to(24, 180, [1, -0.2, 0.1], 0),
      leg: [vec([x, y, 0.3]), vec([-x, y, 0.3])], foot: 0, back: frontBar(180),
    };
  } },
  'l-sit-barren': { hold: true, hot: 'abs arms', tip: 'foot', pose: (u) => ({
    ...body([120, 138.6], 90, lerp(10, 90, u), lerp(20, 0, u), [120, 88], [-1, 0, 0.3]), back: dipBars(88),
  }) },
  'human-flag': { hold: true, hot: 'abs shoulders back', tip: 'hip', pose: (u) => {
    const a = lerp(128, 180, u), hip = polar([80, 104], a + 180, BACK1 + BACK2);
    return {
      view: 'front', hip: hip.slice(0, 2), a, leg: fk(a - 180 - lerp(50, 0, u), a - 180 + lerp(40, 0, u)), foot: lerp(0, 90, u), n: lerp(78, 180, u),
      arm: [{ to: [-58, lerp(152, 164, u)], pole: [0, 0, -1] }, { to: [58, 44], pole: [0, 0, -1] }],
      back: [bar([60, 0], [60, 200], 7, METAL), bar([44, 2], [78, 2], 4), mat(90, 210)],
    };
  } },
};
