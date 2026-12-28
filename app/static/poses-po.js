// Po, Abduktoren und Adduktoren.
import {
  METAL, STEEL, PAD, THIGH, SHIN, lerp, add, polar, ik, bar, disc, box, mat, plane, bench, tower, cable, ball,
  feet, fk, to, vec, UP, stance, tween, ON_BENCH, ON_MAT, seatedFront, seatFront,
} from './figure-kit.js';

// Frontansicht mit festem Bildpunkt: n = 0 nahe Seite, 1 ferne (dort sind x und Pol gespiegelt).
const at = (n, x, y, z, [px, py, pz]) => ({ to: [n ? 120 - x : x - 120, y, z], pole: [n ? -px : px, py, pz] });
// Vierfüßlerstand; das nahe Bein arbeitet.
const quad = (leg, extra) => ({ hip: [110, 47], a: 9, n: 2, arm: fk(-90, -90), leg: [leg, fk(-90, -180)], foot: 180, back: [mat()], ...extra });
// Rücken auf der Bank, Hüfte von unten bis zur Geraden mit Knie und Schultern.
const thrustHip = (u) => polar([86, 48, 0], lerp(-48, 0, u), 46).slice(0, 2);
const thrust = (u, over) => ({ rest: ON_BENCH, hip: thrustHip(u), a: 180 + lerp(-48, 0, u), n: lerp(150, 176, u), back: bench(48, 92, 40), ...over });
// Sitzmaschine von vorn: Polster außen (1) oder innen (-1) an den Knien, foot = Abstand der Hebel unten.
const kneePads = (padSide, foot) => ({ near, far }) => [near, far].map((L) => {
  const pad = add(L.knee, [L.s * padSide * 9, 0, 0]);
  return [L.knee[2] + 4, [bar([120 + L.s * foot, 20, 0], add(pad, [0, -8, 0]), 3.5), bar(add(pad, [0, -9, 0]), add(pad, [0, 9, 0]), 8, PAD, 0.9)]];
});
// Kabel zur Fußschlaufe.
const cuff = (pulley) => ({ near }) => [[near.ankle[2] - 0.3, cable(pulley, near.ankle)], [near.ankle[2] + 3, [bar(add(near.ankle, [-4, 4, 0]), add(near.ankle, [4, 4, 0]), 4, METAL)]]];
const band = (a, b) => [bar(a, b, 4.5, '#ff6a00', 0.8)];

export default {
  'hip-thrusts': { hot: 'glutes', tip: 'hip', pose: (u) => {
    const load = add(thrustHip(u), [1, 12]);
    return thrust(u, { leg: feet(171), arm: to(load[0] - 3, load[1], [-0.4, 1, 0.6], 11), bb: load });
  } },
  'hip-thrust-maschine': { hot: 'glutes', tip: 'hip', pose: (u) => {
    const hip = thrustHip(u), pad = add(hip, [0, 12]), pivot = [58, 14, 0];
    const disk = add(pivot, [(pad[0] - pivot[0]) * 0.55, (pad[1] - pivot[1]) * 0.55]);
    return thrust(u, {
      leg: feet(171, 12), arm: to(pad[0] - 6, pad[1] + 1, [-0.4, 1, 0.6], 14),
      back: [box(52, 30, 90, 40), bar([60, 30], [56, 2], 7), bar([40, 2], [204, 2], 4), bar([162, 4], [190, 4], 7, METAL), bar([54, 2], pivot, 5)],
      gear: () => [[16, [bar(pivot, pad, 5, METAL), disc(disk, 11), disc(disk, 3, METAL)]], [17, [bar(add(pad, [-8, 0]), add(pad, [8, 0]), 9, PAD, 0.9)]]],
    });
  } },
  'hip-thrusts-einbeinig': { hot: 'glutes', tip: 'hip', pose: (u) => {
    const hip = thrustHip(u);
    const [knee] = ik([...hip, 0], [171, 5, 0], THIGH, SHIN, UP);
    const up = (Math.atan2(knee[1] - hip[1], knee[0] - hip[0]) * 180) / Math.PI + 14;
    return thrust(u, { leg: [fk(up, up), feet(171)], foot: [up + 70, 0], arm: to(56, 43, [0, -0.2, 1], 22) });
  } },
  'pull-through': { down: false, hot: 'glutes legs', tip: 'hip', pose: (u) => {
    const P = stance(u, [99, 74], [119, 82], 22, 93, 122);
    return {
      ...P, arm: to(...lerp([108, 56], [124, 80], u), [-1, 0.3, 0.2], 2), hold: 'rope',
      back: tower(30, 120), cableTo: [36, 14], skew: 0.7,
    };
  } },
  'kickbacks-kabel': { hot: 'glutes', tip: 'foot', pose: (u) => ({
    hip: [116, 80], a: lerp(66, 58, u), leg: [fk(lerp(-68, -138, u), lerp(-96, -142, u)), feet(116, 5, [1, 0.3, 0])], foot: [lerp(0, -45, u), 0],
    arm: to(174, 108, [0, -1, 0.3], 9), back: tower(180, 130), gear: cuff([172, 12, 0]),
  }) },
  'kickback-maschine': { hot: 'glutes', tip: 'foot', pose: (u) => {
    const ankle = lerp([110, 30], [46, 56], u), foot = lerp(-40, -75, u);
    const sole = add(ankle, lerp([-3, -8], [-9, -3], u));
    return {
      hip: [112, 80], a: 34, leg: [to(...ankle, [1, -0.1, 0]), feet(122, 14, [1, 0.3, 0])], foot: [foot, 0],
      arm: to(172, 92, [0, -1, 0.4], 11), hold: 'grip',
      back: [bar([152, 92], [152, 2], 7), bar([172, 92], [152, 60], 4), bar([96, 2], [190, 2], 4), box(112, 2, 140, 9),
        bar([139, 90], [163, 108], 9, PAD, 0.9)],
      gear: () => [[8, [bar([152, 36], sole, 4, METAL), disc([152, 36], 4), bar(polar(sole, foot + 180, 9), polar(sole, foot, 9), 5, STEEL)]]],
    };
  } },
  abduktorenmaschine: { hot: 'glutes', tip: 'foot', pose: (u) => seatedFront({
    tilt: 0.3, leg: to(lerp(5, 31, u), 12, [lerp(-0.25, 1.3, u), 0.6, 1], 38), arm: to(25, 44, [1, 0.2, -0.3], 4), hold: 'grip',
    back: [box(100, 40, 140, 112), ...seatFront], gear: kneePads(1, 8),
  }) },
  adduktorenmaschine: { hot: 'legs', tip: 'foot', pose: (u) => seatedFront({
    tilt: 0.3, leg: to(lerp(31, 16, u), 12, [lerp(1.3, 0, u), 0.6, 1], 38), arm: to(25, 44, [1, 0.2, -0.3], 4), hold: 'grip',
    back: [box(100, 40, 140, 112), ...seatFront], gear: kneePads(-1, 5),
  }) },
  'abduktion-kabel': { hot: 'glutes', tip: 'foot', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120, 81], a: lerp(90, 92, u),
    leg: [to(...lerp([0, 7], [50, 19], u), [0.1, 0, 1], 8), to(9, 5, [0.2, 0, 1], 0)],
    arm: [to(20, 84, [1, 0, 0.2], 6), to(55, 112, [0.2, -1, 0.3], 0)],
    back: tower(62, 140), gear: cuff([68, 10, 0]),
  }) },
  'adduktion-kabel': { hot: 'legs', tip: 'foot', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120, 81], a: 90,
    leg: [to(...lerp([44, 17], [-22, 14], u), [0.1, 0, 1], 14), to(9, 5, [0.2, 0, 1], 0)],
    arm: [to(55, 112, [0.2, -1, 0.3], 0), to(20, 84, [1, 0, 0.2], 6)],
    back: tower(180, 140), gear: cuff([174, 10, 0]),
  }) },
  'seitgang-miniband': { hot: 'glutes legs', tip: 'foot', slow: 1.6, pose: (u) => {
    const step = (hx, hy, near, ny, farX, fy) => ({ hip: [hx, hy], near: [near, ny], far: [farX, fy] });
    const P = tween(u, step(108, 70, 120, 5, 96, 5), step(114, 71, 134, 14, 96, 5), step(121, 68, 146, 5, 96, 5),
      step(128, 71, 146, 5, 110, 14), step(134, 70, 146, 5, 122, 5));
    return {
      view: 'front', tilt: 0.3, hip: P.hip, a: 90,
      leg: [to(P.near[0] - 120, P.near[1], [0.35, 0, 1], 4), to(120 - P.far[0], P.far[1], [0.35, 0, 1], 4)],
      arm: vec([0.25, -1, 0.3], [-0.6, 0.45, 0.6]),
      gear: ({ near, far }) => [[30, band(add(far.ankle, [0, 7, 0]), add(near.ankle, [0, 7, 0]))]],
    };
  } },
  clamshells: { hot: 'glutes', tip: 'foot', pose: (u) => ({
    view: 'front', tilt: 0.2, hip: [116, 20], a: 180, rest: ON_MAT,
    leg: [at(0, 171, 15, 2, lerp([0, -0.2, 1], [0.1, 1, 0.5], u)), at(1, 171, 8, 0, [0, 0, 1])],
    arm: [at(0, 92, 4, 20, [0.6, 1, 0]), fk(182, 180)], back: [mat(16, 196)],
  }) },
  'fire-hydrants': { hot: 'glutes', tip: 'foot', pose: (u) => quad(fk(-90, -180), {
    leg: [fk(-90, -180), vec(lerp([0, -1, 0], [0.1, 0, 1], u), lerp([-1, 0, 0], [-1, 0, 0.1], u))], skew: 0.45, tilt: 0.55, tipFar: true, back: [plane(46, 196, 2, 20)],
  }) },
  'donkey-kicks': { hot: 'glutes', tip: 'foot', pose: (u) => quad(fk(lerp(-90, -186, u), lerp(-180, -272, u)), { foot: [lerp(180, 265, u), 180] }) },
  'seitliches-beinheben': { hot: 'glutes', tip: 'foot', pose: (u) => ({
    view: 'front', tilt: 0.2, hip: [116, 20], a: 180, rest: ON_MAT,
    leg: [fk(lerp(-8, 34, u), lerp(-8, 34, u)), fk(-3, -3)],
    arm: [at(0, 90, 4, 20, [0.6, 1, 0]), fk(182, 180)], back: [mat(16, 204)],
  }) },
  'frog-pumps': { hot: 'glutes', tip: 'hip', pose: (u) => {
    const top = 30, lift = lerp(-1, 27, u);
    return {
      rest: [[0, top + 3], [0, 1]], skew: 0.1, tilt: 0.8, hip: polar([84, top + 13, 0], lift, 46).slice(0, 2), a: 180 + lift, n: 180,
      leg: to(174, top + 5, [0, 0.12, 1], 3), foot: 0, arm: to(120, top + 3, [-0.3, 1, 0.7], 26), back: [plane(24, 200, top, 38)],
    };
  } },
  'adduktoren-ball': { hot: 'legs', tip: 'foot', pose: (u) => seatedFront({
    tilt: 0.3, leg: to(14, 12, [lerp(0.35, -0.1, u), 0.6, 1], 38), arm: to(25, 40, [1, 0.2, -0.3], 0),
    back: [box(102, 40, 138, 104), bar([104, 37], [104, 1], 4), bar([136, 37], [136, 1], 4), bar([102, 37], [138, 37], 7, PAD, 0.9)],
    gear: ({ near, far }) => [[near.knee[2] + 4, ball([120, (near.knee[1] + far.knee[1]) / 2, near.knee[2]], Math.max(9, (near.knee[0] - far.knee[0]) / 2 - 7))]],
  }) },
  'curtsy-lunges': { down: true, hot: 'glutes legs', tip: 'hip', pose: (u) => ({
    view: 'front', tilt: 0.3, hip: [lerp(120, 110, u), lerp(81.5, 52, u)], a: 90,
    leg: [
      to(lerp(10, -48, u), lerp(5, 10, u) + 12 * Math.sin(Math.PI * u), [lerp(0.2, -0.2, u), -0.3 * u, 1], lerp(0, -34, u)),
      to(lerp(10, 8, u), 5, [0.35, 0, 1], lerp(0, 8, u)),
    ],
    arm: vec([0.35, -1, 0.2], [-0.75, 0.35, 0.6]),
  }) },
  'glute-bridge-miniband': { hot: 'glutes', tip: 'hip', slow: 1.6, pose: (u) => {
    const P = tween(u, { lift: -1, open: 0 }, { lift: 27, open: 0 }, { lift: 27, open: 1 });
    return {
      rest: ON_MAT, skew: 0.5, tilt: 0.42, hip: polar([89, 16, 0], P.lift, 46).slice(0, 2), a: 180 + P.lift, n: 180,
      leg: to(176, 5, [0, 1 - 0.3 * P.open, lerp(0.02, 0.85, P.open)], 8), arm: to(128, 4, [-0.3, 1, 0.7], 26),
      back: [plane(30, 200, 3, 34)],
      gear: ({ near, far }) => [[40, band(lerp(far.knee, far.hp, 0.14), lerp(near.knee, near.hp, 0.14))]],
    };
  } },
  'copenhagen-plank': { hold: true, hot: 'legs abs', tip: 'hip', pose: (u) => {
    const y = lerp(22, 46, u), c = [74, 45], dx = Math.sqrt(46 * 46 - (c[1] - y) ** 2);
    const a = (Math.atan2(c[1] - y, -dx) * 180) / Math.PI;
    return {
      view: 'front', tilt: 0.22, hip: [c[0] + dx, y], a,
      leg: [at(0, 195, 47, 0, [0, 1, 0.2]), at(1, lerp(186, 184, u), lerp(7, 20, u), 4, [0, -0.3, 1])],
      arm: [fk(lerp(-24, -4, u), lerp(-26, -6, u)), vec([0, -1, 0], [0, 0, 1])],
      back: [mat(30, 150), ...bench(170, 214, 40)],
    };
  } },
};
