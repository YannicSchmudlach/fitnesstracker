// Animierte Übungsbilder: ein Skelett, Posen als Daten, Körperformen darüber. Alles fest im Code, keine Nutzerdaten.
import {
  INK, MID, SKIN, RIM, CREAM, METAL, PAD, FLOOR, THIGH, SHIN, UPPER, FORE, BACK1, BACK2, NECK, rad, lerp, add, unit,
  dir, polar, n1, ik, path, stroke, circleD, lineD, bar, round, disc, box, cable, dbEnd, dbBar, plate, vec, to,
} from './figure-kit.js';
import basis from './poses-basis.js';
import brust from './poses-brust-trizeps.js';
import schultern from './poses-schultern-bizeps.js';
import ruecken from './poses-ruecken.js';
import beine from './poses-beine.js';
import po from './poses-po.js';
import rumpf from './poses-rumpf.js';
import ganz from './poses-ganzkoerper.js';
import stange from './poses-calisthenics-stange.js';
import boden from './poses-calisthenics-boden.js';
import mobOben from './poses-mobility-oben.js';
import mobUnten from './poses-mobility-unten.js';
import yogaStehend from './poses-yoga-stehend.js';
import yogaBoden from './poses-yoga-boden.js';
import yogaSitzen from './poses-yoga-sitzen.js';
import fuesse from './poses-fuesse.js';
import rolle from './poses-rolle.js';
import balance from './poses-balance.js';
import haltung from './poses-haltung.js';

const BODY = {
  m: { size: 1, wide: 1, head: 1.18, far: '#5b2f1c', top: '#4a2a1d', topFar: '#2c1a13', pants: '#2a211d', pantsFar: '#1b1513' },
  f: { size: 0.9, wide: 0.82, head: 1.28, far: '#5b2f1c', top: '#a63f16', topFar: '#6e2b11', pants: '#74495a', pantsFar: '#57374a' },
};

/** Ein Glied: {to, pole} = IK, {a} = Winkel in der Bildebene, {v} = Richtungen im Raum. s spiegelt für die zweite Seite. */
function solve(root, spec, l1, l2, s, front) {
  const flip = (v) => (front ? [v[0] * s, v[1], v[2] || 0] : [v[0], v[1], (v[2] || 0) * s]);
  if (spec.a) { const j = polar(root, spec.a[0], l1); return [j, polar(j, spec.a[1], l2)]; }
  if (spec.v) { const j = add(root, unit(flip(spec.v[0])), l1); return [j, add(j, unit(flip(spec.v[1])), l2)]; }
  const t = flip(spec.to);
  if (front) t[0] = 120 + spec.to[0] * s;
  if (spec.to[2] === undefined) t[2] = root[2];
  return ik(root, t, l1, l2, flip(spec.pole));
}

function skeleton(P) {
  const front = P.view === 'front';
  const hip = [...P.hip, 0];
  const a = P.a ?? 90, b = P.b ?? a;
  const waist = polar(hip, a, BACK1);
  const chest = polar(waist, b, BACK2);
  const head = polar(chest, P.n ?? b, NECK);
  head[1] = Math.max(head[1], 15); // der Kopf liegt auf dem Boden, nicht darin
  const perp = [Math.sin(rad(b)), -Math.cos(rad(b)), 0];
  const turn = rad(P.twist || 0), c = Math.cos(turn), t = Math.sin(turn); // Drehung des Schultergürtels um die Wirbelsäule
  const sides = [1, -1].map((s, i) => {
    const wide = (front ? 15 : P.top ? 14 : 9) * s;
    const sh = add(add(add(chest, perp, wide * (front ? c : t)), [0, 0, wide * (front ? t : c)]), dir(b), P.shrug || 0); // shrug: Schultern zum Ohr
    const hp = front ? add(hip, perp, 8 * s) : [hip[0], hip[1], (P.top ? 8 : 6) * s];
    const pick = (spec) => (Array.isArray(spec) ? spec[i] : spec);
    const [elbow, hand] = solve(sh, pick(P.arm), UPPER, FORE, s, front);
    const [knee, ankle] = solve(hp, pick(P.leg), THIGH, SHIN, s, front);
    return { s, sh, elbow, hand, hp, knee, ankle, foot: pick(P.foot ?? 0) };
  });
  return { hip, waist, chest, head, a, b, n: P.n ?? b, sides };
}

/** Gliedmaße mit Muskelkontur von A (Breite wa) über den Bauch (wm) nach B (wb). */
function limbD(A, B, wa, wm, wb) {
  const [ux, uy] = unit([B[0] - A[0] || 0.01, B[1] - A[1]]);
  const n = [-uy, ux];
  const at = (t, w) => `${n1(A[0] + (B[0] - A[0]) * t + n[0] * w)} ${n1(A[1] + (B[1] - A[1]) * t + n[1] * w)}`;
  const c = 2 * wm - (wa + wb) / 2;
  return `M${at(0, wa)}Q${at(0.38, c)} ${at(1, wb)}A${n1(wb)} ${n1(wb)} 0 0 0 ${at(1, -wb)}Q${at(0.38, -c)} ${at(0, -wa)}A${n1(wa)} ${n1(wa)} 0 0 0 ${at(0, wa)}z`;
}

/** Glatte geschlossene Form durch die Punkte. */
function blobD(pts) {
  const mid = (i) => { const p = pts[i % pts.length], q = pts[(i + 1) % pts.length]; return `${n1((p[0] + q[0]) / 2)} ${n1((p[1] + q[1]) / 2)}`; };
  return `M${mid(pts.length - 1)}${pts.map((p, i) => `Q${n1(p[0])} ${n1(p[1])} ${mid(i)}`).join('')}z`;
}

// Lichtkante: dieselbe Form versetzt in Orange dahinter, wie bei der Figur auf der Startseite.
const lit = (d, fill, o = 1, tr = '') => [path(d, RIM, 'none', 0, o, `translate(1.2 -1) ${tr}`), path(d, fill, INK, 0.5, 1, tr)];

// ---------- Kopf, lokal um (0,0), Blick nach +x. Nur absolute Befehle mit x/y-Paaren, damit place() sie umrechnen kann. ----------
const FACE_SIDE = 'M-9 -3C-10 -13 8 -15 10 -5L10.5 -1 13.5 3.5 10.5 4.5 10.8 6.5Q10.5 11.5 5 12.5Q-1 11 -3 7Q-9 4 -9 -3Z';
const SHADE_SIDE = 'M10.5 8Q9 12 5 12.5Q-1 11 -3 7Q-7 5 -8 1L-3 3Q0 9 10.5 8Z';
const HAIR_M = 'M12 -3Q9 -4 8 -7L6 -2 4 -8Q2 -4 -1 -2L-2 -7 -3 4 -6 0 -7 10 -9 4 -15 7 -11 0 -17 -1 -12 -5 -17 -11 -10 -10 -11 -17 -4 -13 -1 -20 3 -14 10 -19 9 -13 16 -12 11 -9Z';
const STRAND_M = 'M4 -8Q1 -13 -6 -12Q-1 -11 0 -5ZM-6 -6Q-11 -6 -14 -3Q-9 -4 -7 -2ZM8 -12Q9 -16 6 -16Q6 -13 2 -12Z';
const HAIR_F = 'M12 -2Q9 -3 8 -6Q7 -3 5 -2Q5 -5 4 -8Q2 -2 -1 0Q1 5 -1 10Q-3 4 -4 4Q-5 9 -8 9Q-14 0 -11 -8Q-7 -16 2 -15Q12 -14 12.5 -5Z';
const STRAND_F = 'M4 -9Q0 -13 -7 -10Q-1 -11 0 -4ZM-5 -6Q-10 -3 -9 4Q-8 -2 -4 -3Z';
const FACE_FRONT = 'M-10 -3Q-10 5 -5 9.5Q-2 12.5 0 12.5Q2 12.5 5 9.5Q10 5 10 -3Q10 -13 0 -13Q-10 -13 -10 -3Z';
const SHADE_FRONT = 'M10 -3Q10 5 5 9.5Q2 12.5 0 12.5Q6 8 7 2Q8 -3 7 -8Q10 -7 10 -3Z';
const HAIR_MF = 'M-11 4L-10 -2 -15 -5 -11 -7 -13 -14 -7 -12 -5 -19 0 -14 6 -20 7 -13 14 -14 11 -7 15 -3 10 -3 11 4 8 -1 7 -6 4 -1 3 -7 0 1 -2 -6 -6 0 -7 -5 -9 -1Z';
const STRAND_MF = 'M-7 -9Q-3 -15 4 -14Q-2 -12 -3 -6ZM6 -10Q10 -9 11 -5Q7 -8 4 -7Z';
const HAIR_FF = 'M-11 10Q-14 -4 -10 -10Q-6 -16 0 -16Q6 -16 10 -10Q14 -4 11 10Q9 3 9 -2Q5 -3 3 -7Q2 -3 0 -2Q0 -5 -1 -8Q-4 -2 -9 -1Q-9 4 -11 10Z';
const STRAND_FF = 'M-8 -8Q-3 -14 4 -13Q-2 -11 -4 -5ZM5 -11Q9 -9 10 -4Q7 -8 3 -8Z';
const HAIR_TOP = 'M12 0Q11 -10 1 -11L-1 -16 -5 -10 -13 -13 -10 -6 -17 -3 -11 0 -17 5 -10 6 -12 13 -5 10 -1 16 1 11Q11 10 12 0Z';

/** Rechnet Kopfkoordinaten in Bildkoordinaten um; Haare werden an der Auflage (Boden, Matte, Polster) abgeflacht. */
function placer(G, k, pr) {
  const [x, y] = pr(G.head);
  const c = Math.cos(rad(90 - G.n)), s = Math.sin(rad(90 - G.n));
  const at = (lx, ly) => [x + k * (lx * c - ly * s), y + k * (lx * s + ly * c)];
  return { at, path: (d, rest) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, a, b) => {
    let q = at(+a, +b);
    if (rest) {
      const depth = (q[0] - rest.o[0]) * rest.n[0] + (q[1] - rest.o[1]) * rest.n[1];
      if (depth < 0) q = [q[0] - rest.n[0] * depth, q[1] - rest.n[1] * depth];
    }
    return `${n1(q[0])} ${n1(q[1])}`;
  }) };
}

function headParts(G, K, person, P, sway, pr) {
  const front = P.view === 'front', k = K.head;
  pr(add(G.head, [-20, 23, 0]));
  pr(add(G.head, [20, 0, 0])); // Haare zählen zum Bildausschnitt
  const to = placer(G, k, pr);
  // Auflage als Gerade in Bildkoordinaten: Punkt o und Richtung n "weg von der Fläche".
  const surface = P.rest || [[0, 1], [0, 1]];
  const rest = { o: pr.free(surface[0]), n: unit([surface[1][0], -surface[1][1]]) };
  const fill = (d, color, o = 1) => path(to.path(d), color, 'none', 0, o);
  const line = (d, color, w, o = 1) => stroke(to.path(d), color, n1(w * k), o);
  const dot = ([lx, ly], r, color) => path(circleD(to.at(lx, ly).map(n1), n1(r * k)), color);
  const hairShape = (d) => { const q = to.path(d, rest); return [path(q, RIM, 'none', 0, 1, 'translate(1.2 -1)'), path(q, INK, INK, 0.5)]; };

  // Auge wie bei der Hero-Figur: Lederhaut, dunkle Iris mit orangem Rand unten, zwei Glanzpunkte, kräftiger Lidstrich und Braue.
  const eye = (x, y, m) => {
    const p = (dx, dy) => `${n1(x + dx * m)} ${n1(y + dy)}`;
    return [
      fill(`M${p(-3.2, -0.8)}Q${p(0, -3.2)} ${p(3, -1.6)}Q${p(2.4, 2.8)} ${p(-0.4, 2.8)}Q${p(-2.8, 2.4)} ${p(-3.2, -0.8)}Z`, CREAM),
      dot([x + 0.3 * m, y + 0.2], 1.9, INK), dot([x + 0.3 * m, y + 1.3], 0.8, RIM),
      dot([x - 0.5 * m, y - 0.7], 0.75, '#fff6e8'), dot([x + 1.1 * m, y + 0.9], 0.35, '#fff6e8'),
      line(`M${p(-4.2, -0.3)}Q${p(-0.5, -4)} ${p(3.6, -2)}`, INK, 1.5),
      line(`M${p(-4, -5)}Q${p(0, -5.6)} ${p(3.8, -3.8)}`, INK, 1.1),
    ];
  };
  if (P.top) return [...lit(circleD(pr(G.head).map(n1), n1(10 * k)), SKIN), ...hairShape(HAIR_TOP), fill(STRAND_M, MID)];

  const face = front
    ? [...lit(to.path(FACE_FRONT), SKIN), fill(SHADE_FRONT, MID, 0.75), ...eye(-4.6, 1.2, 1), ...eye(4.6, 1.2, -1),
      line('M0.8 2.5L-0.3 5.8 0.9 6.3', MID, 0.8), line('M-2.6 8.4Q0 9.4 2.8 8', INK, 0.9),
      line('M5.5 6L7 7.6M7 5.4L8.3 6.8', '#c4552a', 0.7)]
    : [...lit(to.path(FACE_SIDE), SKIN), fill(SHADE_SIDE, MID, 0.8), ...eye(6, 1, 1),
      line('M10.6 7.8Q9 8.6 7 8', INK, 0.9), line('M2.5 5.5L4 7M4.5 5L5.8 6.6', '#c4552a', 0.7),
      dot([-2.5, 2], 2.3, SKIN), line('M-2 0.5Q-4 2 -2.5 3.5', MID, 0.8)];
  const [hairD, strandD] = front ? (person === 'f' ? [HAIR_FF, STRAND_FF] : [HAIR_MF, STRAND_MF]) : (person === 'f' ? [HAIR_F, STRAND_F] : [HAIR_M, STRAND_M]);
  const hair = [...hairShape(hairD), fill(strandD, MID), line(front ? 'M-6 -10Q0 -14 7 -11' : 'M-7 -10Q-2 -14 6 -12', SKIN, 0.9, 0.9)];
  if (person !== 'f') return [...face, ...hair];
  // Pferdeschwanz: hängt mit der Schwerkraft und schwingt der Kopfbewegung nach.
  const tie = add(add(G.head, dir(G.n), 7 * k), front ? [1, 0, 0] : dir(G.n + 90), 8 * k);
  const root = pr(tie);
  const out = front ? [1, 0] : [-Math.sin(rad(G.n)), Math.cos(rad(G.n))];
  const floor = Math.min(FLOOR - 2, rest.n[1] < -0.9 ? rest.o[1] - 2 : FLOOR);
  const end = [root[0] + out[0] * (front ? 17 : 11) + sway[0], Math.min(floor, root[1] + out[1] * -8 + 26 + sway[1])];
  const bend = [root[0] + out[0] * 17 + sway[0] * 0.3, Math.min(floor, root[1] - out[1] * 9 + 2)];
  const tail = `M${n1(root[0])} ${n1(root[1] - 4)}Q${n1(bend[0] + 3)} ${n1(bend[1] - 5)} ${n1(end[0])} ${n1(end[1])}Q${n1(bend[0] - 6)} ${n1(Math.min(floor, bend[1] + 6))} ${n1(root[0])} ${n1(root[1] + 3)}Z`;
  const strand = `M${n1(root[0])} ${n1(root[1] - 1)}Q${n1(bend[0] - 1)} ${n1(bend[1])} ${n1(end[0])} ${n1(end[1] - 3)}`;
  return [...lit(tail, INK), stroke(strand, MID, 2), ...face, ...hair, path(circleD(root.map(n1), 2.4), RIM)];
}

// ---------- Körper ----------
function bodyParts(G, P, person, pr, sway, glow) {
  const K = BODY[person], w = K.wide, front = P.view === 'front';
  const parts = [];
  const push = (z, ...els) => parts.push({ z, els });
  const hot = (name) => (P.hot || '').split(' ').includes(name);
  const heat = (d) => path(d, RIM, 'none', 0, glow);
  const at = (A, B, t) => lerp(A, B, t);

  for (const L of G.sides) {
    const far = !front && L.s < 0;
    const skin = far ? K.far : SKIN, top = far ? K.topFar : K.top, pants = far ? K.pantsFar : K.pants;
    const rimO = far ? 0.75 : 1;
    const [sh, el, ha, hp, kn, an] = [L.sh, L.elbow, L.hand, L.hp, L.knee, L.ankle].map(pr);
    // Schuhe und Fäuste ragen über die Gelenke hinaus, auch sie zählen zum Ausschnitt.
    for (const [joint, r] of [[L.ankle, 14], [L.hand, 5]]) { pr(add(joint, [-r, 0, 0])); pr(add(joint, [r, 0, 0])); }

    // Bein
    const legZ = (L.hp[2] + L.knee[2] + L.ankle[2]) / 3 - (front ? 2 : 0);
    const thigh = lit(limbD(hp, kn, 9 * w, 9.4 * w, 5.4 * w), person === 'f' ? pants : skin, rimO);
    const shin = lit(limbD(kn, an, 5.4 * w, 6.4 * w, 3 * w), person === 'f' ? pants : skin, rimO);
    const shorts = person === 'm' ? lit(limbD(hp, at(hp, kn, 0.66), 9.6 * w, 10 * w, 7.6 * w), pants, rimO) : [];
    const sock = [path(limbD(at(kn, an, person === 'f' ? 0.86 : 0.82), an, 3.6 * w, 3.7 * w, 3.2 * w), person === 'f' ? skin : CREAM, 'none', 0, far ? 0.45 : 0.85)];
    const trim = person === 'f'
      ? [stroke(lineD(at(hp, kn, 0.15), at(hp, kn, 0.8)), RIM, 1.1, far ? 0.25 : 0.55)]
      : [stroke(lineD(at(hp, kn, 0.1), at(hp, kn, 0.55)), RIM, 1.6, far ? 0.25 : 0.75)];
    const shoeTr = front
      ? `translate(${n1(an[0])} ${n1(an[1])}) scale(${n1(L.s * w * 10) / 10} ${w})`
      : `translate(${n1(an[0])} ${n1(an[1])}) rotate(${n1(-L.foot)}) scale(${w})`;
    const shoeD = front ? 'M-4 -3L4 -3Q9 2 8 5.500L-4 5.500Q-6 2 -4 -3z' : 'M-4.500 -3.500Q-7 3 -4.500 5.500L11 5.500Q15 4 12 1.500L4 -2 3 -4z';
    const shoe = [...lit(shoeD, far ? '#2a211d' : INK, rimO, shoeTr), stroke(front ? 'M-4 3.800H7.500' : 'M-5 3.800H13', CREAM, 1.3, far ? 0.4 : 0.9, shoeTr)];
    const legHot = [];
    if (hot('legs')) legHot.push(heat(limbD(at(hp, kn, 0.2), at(hp, kn, 0.85), 4 * w, 6 * w, 2.5 * w)));
    if (hot('calves')) legHot.push(heat(limbD(at(kn, an, 0.08), at(kn, an, 0.62), 2.5 * w, 5 * w, 1.5 * w)));
    push(legZ, ...thigh, ...shin, ...sock, ...shorts, ...trim, ...legHot, ...shoe);

    // Arm: Ober- und Unterarm getrennt, damit sie einzeln vor oder hinter den Rumpf sortiert werden.
    const armHot = hot('arms') ? [heat(limbD(at(sh, el, 0.25), at(sh, el, 0.9), 2.5 * w, 4.4 * w, 2 * w))] : [];
    const delt = hot('shoulders') ? [heat(circleD(at(sh, el, 0.12).map(n1), n1(5.6 * w)))] : [];
    push((L.sh[2] + L.elbow[2]) / 2 + (front ? 1.5 : 0),
      ...lit(limbD(sh, el, 6 * w, 6.4 * w, 3.7 * w), skin, rimO), ...armHot,
      path(circleD(sh.map(n1), n1(5.4 * w)), skin), ...delt);
    push((L.elbow[2] + L.hand[2]) / 2 + (front ? 2 : 0.1),
      ...lit(limbD(el, ha, 3.9 * w, 4.8 * w, 2.5 * w), skin, rimO),
      stroke(lineD(at(el, ha, 0.78), at(el, ha, 0.9)), person === 'f' ? RIM : CREAM, n1(5.6 * w), far ? 0.4 : 0.85),
      ...lit(circleD(ha.map(n1), n1(3.6 * w)), skin, rimO));
  }

  // Rumpf
  const b = G.b, breathe = P.breathe || 0;
  const q = (base, ang, along, out) => pr(add(add(base, dir(ang), along), dir(ang - 90), out));
  const chestMid = lerp(G.waist, G.chest, 0.55);
  let torso, hips, trims;
  if (P.top) {
    // Draufsicht: die Breite liegt in der Tiefe.
    const t = (base, side) => pr([base[0], base[1], side * w]);
    torso = blobD([t(G.hip, -10), t(G.waist, -9), t(chestMid, -15), t(G.chest, -16), t(polar(G.chest, b, 7), 0), t(G.chest, 16), t(chestMid, 15), t(G.waist, 9), t(G.hip, 10)]);
    const low = polar(G.hip, G.a, -7), high = polar(G.hip, G.a, 9);
    hips = blobD([t(low, -11), t(high, -10), t(high, 10), t(low, 11)]);
    trims = [stroke(lineD(t(high, -9), t(high, 9)), RIM, 1.6, 0.8), stroke(lineD(t(G.chest, 0), t(G.waist, 0)), RIM, 1.1, 0.55)];
  } else if (front) {
    const half = (base, ang, v) => [q(base, ang, 0, v), q(base, ang, 0, -v)];
    const [hr, hl] = half(G.hip, G.a, 11 * (person === 'f' ? 0.95 : w));
    const [wr, wl] = half(G.waist, G.a, 10 * w * (person === 'f' ? 0.92 : 1));
    const [cr, cl] = half(chestMid, b, 15.5 * w * (P.slim || 1) + breathe);
    const [sr, sl] = half(G.chest, b, 16.5 * w * (P.slim || 1));
    const neck = q(G.chest, b, 7, 0);
    torso = blobD([hl, wl, cl, sl, q(G.chest, b, 4, -8 * w), neck, q(G.chest, b, 4, 8 * w), sr, cr, wr, hr, q(G.hip, G.a, -3, 0)]);
    hips = blobD([q(G.hip, G.a, 7, -11 * w), q(G.hip, G.a, 7, 11 * w), hr, q(G.hip, G.a, -7, 0), hl]);
    trims = [stroke(lineD(q(G.hip, G.a, 7, -10 * w), q(G.hip, G.a, 7, 10 * w)), RIM, 1.6, 0.8),
      stroke(lineD(q(G.chest, b, 1, -8 * w), q(chestMid, b, 5, 0), q(G.chest, b, 1, 8 * w)), RIM, 1.1, 0.6)];
  } else {
    torso = blobD([
      q(G.hip, G.a, 0, -10 * w), q(G.waist, G.a, -2, -7.5 * w), q(chestMid, b, 0, -11 * w), q(G.chest, b, -1, -11 * w),
      q(G.chest, b, 6, -5 * w), q(G.chest, b, 6, 3 * w), q(G.chest, b, -5, 9 * w),
      q(chestMid, b, -2, (person === 'f' ? 11 : 13) * w + breathe), q(G.waist, G.a, -2, 7.5 * w), q(G.hip, G.a, 0, 9 * w), q(G.hip, G.a, -6, 0),
    ]);
    hips = blobD([q(G.hip, G.a, 8, -8.5 * w), q(G.hip, G.a, 8, 8 * w), q(G.hip, G.a, 0, 10 * w), q(G.hip, G.a, -8, 1), q(G.hip, G.a, -2, -11.5 * w)]);
    trims = [stroke(lineD(q(G.hip, G.a, 8, -8 * w), q(G.hip, G.a, 8, 8 * w)), RIM, 1.6, 0.8),
      stroke(lineD(q(G.chest, b, 3, 0), q(chestMid, b, 2, 2 * w), q(G.waist, G.a, 0, 1 * w)), RIM, 1.1, 0.55)];
  }
  const torsoHot = [];
  const patch = (base, ang, along, out, len, width) =>
    heat(limbD(q(base, ang, along - len, out), q(base, ang, along + len, out), width * w * 0.5, width * w, width * w * 0.5));
  if (hot('chest')) torsoHot.push(...(front ? [patch(chestMid, b, 3, -7 * w, 4, 4.5), patch(chestMid, b, 3, 7 * w, 4, 4.5)] : [patch(chestMid, b, 2, 7 * w, 6, 4)]));
  if (hot('back')) torsoHot.push(...(front ? [patch(G.waist, b, 10, -9 * w, 7, 3), patch(G.waist, b, 10, 9 * w, 7, 3)] : [patch(chestMid, b, -2, -6 * w, 9, 4)]));
  if (hot('abs')) torsoHot.push(patch(G.waist, G.a, 0, front ? 0 : 3 * w, 8, 3.8));
  if (hot('glutes')) torsoHot.push(patch(G.hip, G.a, -1, front ? 0 : -5 * w, 4, 6));

  const neck = lit(limbD(pr(G.chest), pr(lerp(G.chest, G.head, 0.75)), 5 * w, 4.6 * w, 4 * w), SKIN);
  push(0, ...neck, ...lit(torso, K.top), ...lit(hips, K.pants), ...trims, ...torsoHot);
  push(0.3, ...headParts(G, K, person, P, sway, pr));
  return parts;
}

const EX = {
  ...basis, ...brust, ...schultern, ...ruecken, ...beine, ...po, ...rumpf, ...ganz, ...stange, ...boden, ...mobOben, ...mobUnten,
  ...yogaStehend, ...yogaBoden, ...yogaSitzen, ...fuesse, ...rolle, ...balance, ...haltung,
};

const NEUTRAL = { main: 0, pose: () => ({ view: 'front', hip: [120, 82], leg: to(14, 5, [0.2, 0, 1], 0),
  arm: [vec([0.3, -1, 0], [-0.1, 0.8, 0.6]), vec([0.28, -1, 0], [0.06, -1, 0.1])], hold: 'dbNear' }) };

// ---------- Zusammensetzen ----------
function scene(ex, person, u, side, sway, extra = {}) {
  const P = { hot: ex.hot, ...ex.pose(u, side), ...extra };
  if (ex.bareF && person === 'f') P.hold = null; // ihre Pläne sagen „ohne Hanteln“
  const front = P.view === 'front';
  const tilt = P.tilt || 0;
  const skew = P.skew ?? 0.25;
  const free = (p) => [front ? p[0] : p[0] - (p[2] || 0) * skew, FLOOR - ((p[1] || 0) - (p[2] || 0) * tilt)];
  // Alle gezeichneten Punkte merken: daraus ergibt sich der Bildausschnitt.
  const box = extra.box;
  const pr = (p) => {
    const q = free(p);
    if (box) { box[0] = Math.min(box[0], q[0]); box[1] = Math.max(box[1], q[0]); box[2] = Math.min(box[2], q[1]); }
    return q;
  };
  pr.free = free;
  const G = skeleton(P);
  const parts = bodyParts(G, P, person, pr, sway, n1((0.22 + 0.3 * u) * 100) / 100);
  const gear = (z, items) => parts.push({ z, els: items.flatMap((item) => item(pr)) });
  if (P.shadow) {
    const spots = [G.sides[0].hand, G.sides[1].hand, G.sides[0].elbow, G.sides[1].elbow];
    gear(-99, spots.map((p) => () => [path(circleD(pr.free([p[0], P.shadow, p[2]]).map(n1), 5), INK, 'none', 0, 0.55)]));
  }
  gear(-100, P.back || []);
  if (P.front) gear(60, P.front);

  const [near, far] = G.sides;
  const hz = (L) => [L.hand[0], L.hand[1], L.hand[2]];
  for (const L of G.sides) {
    const h = hz(L), z = h[2] + (front ? 2.5 : 0.2);
    if (P.hold === 'db') gear(z, front && L.hand[1] > 100 ? dbBar(h, 0, 6) : dbEnd(h));
    if (P.hold === 'dbFront') gear(z, dbBar(h, 0, 9));
    if (P.hold === 'grip') gear(z, [bar(add(h, [0, -6, 0]), add(h, [0, 6, 0]), 4, METAL)]);
    if (P.hold === 'rope') gear(z - 0.1, [bar(h, P.cableTo.concat(0), 2, METAL), disc(h, 3, PAD)]);
    if (P.hold === 'plate') gear(L.s * 40, plate(h));
  }
  if (P.touch) { const h = hz(far); gear(h[2] - 0.1, [disc(h, 7, '#8a5436')]); } // Auflage, damit die Hand an der Wand sichtbar ist
  const both = lerp(hz(near), hz(far), 0.5);
  if (P.hold === 'plate') gear(-39, [bar(hz(far), hz(near), 3, METAL)]);
  if (P.hold === 'dbNear') gear(hz(near)[2] + 3, dbEnd(hz(near)));
  if (P.hold === 'dbUpNear') gear(hz(near)[2] + 3, dbEnd(hz(near)));
  if (P.hold === 'dbOne') gear(20, dbEnd(both));
  if (P.hold === 'dbUp') gear(20, dbBar(both, 90, 8));
  if (P.hold === 'dbOver') gear(20, dbBar(both, lerp(0, 90, u), 7));
  if (P.load) gear(20, dbEnd([P.load[0], P.load[1], 0]));
  if (P.bb) { gear(-38, plate([P.bb[0], P.bb[1], -16])); gear(38, plate([P.bb[0], P.bb[1], 16])); }
  if (P.cableTo && P.hold !== 'rope') gear(hz(near)[2] - 0.3, cable(P.cableTo.concat(0), hz(near)));
  // Alles, wofür es kein hold gibt: gear(Skelettpunkte) => [[Tiefe, [Geräte]], …].
  if (P.gear) for (const [z, items] of P.gear({ ...G, near, far, both })) gear(z, items);
  if (P.barbell) {
    const l = hz(far), r = hz(near);
    const over = unit([0, 1, 2].map((i) => r[i] - l[i])), len = P.barbell === 'lat' ? 12 : 8;
    const mid = lerp(l, r, 0.5);
    gear(mid[2] + 2.6, [bar(add(l, over, -len), add(r, over, len), 4, METAL)]);
    if (P.barbell === 'lat') gear(-90, cable([120, 154, 0], mid));
    else gear(-0.5, cable([188, 50, 0], mid));
  }

  parts.forEach((p, i) => (p.id = i)); // Reihenfolge des Anlegens ist in jeder Stellung gleich
  parts.sort((x, y) => x.z - y.z);
  const tipSide = P.tipFar ? far : near;
  const tips = { hand: tipSide.hand, hip: G.hip, foot: tipSide.ankle, head: G.head, chest: G.chest };
  return {
    parts,
    els: parts.flatMap((p) => p.els),
    tip: pr(tips[ex.tip || 'hand']),
  };
}

const attrs = ['d', 'fill', 'stroke', 'stroke-width', 'opacity', 'transform'];
const tags = (els) => els.map((e) => `<path ${attrs.map((a, i) => `${a}="${e[i]}"`).join(' ')}/>`).join('');
// Ausschnitt je Übung einmal am Mann gemessen; die Frau nutzt denselben und bleibt dadurch sichtbar kleiner.
const fits = new Map();
function fit(ex) {
  if (!fits.has(ex)) {
    const box = [120, 120, FLOOR];
    for (const u of [0, 0.5, 1]) for (const side of ex.alternate ? [0, 1] : [0]) scene(ex, 'm', u, side, [0, 0], { box });
    const [left, right, top] = box;
    fits.set(ex, { x: (left + right) / 2, z: Math.min(1.7, 232 / (right - left + 16), 190 / (FLOOR - top + 4)) });
  }
  return fits.get(ex);
}
function view(ex, person) {
  const { x, z } = fit(ex), s = z * BODY[person].size;
  return {
    transform: `translate(120 ${FLOOR}) scale(${Math.round(s * 1000) / 1000}) translate(${n1(-x)} -${FLOOR})`,
    point: ([px, py]) => [120 + (px - x) * s, FLOOR + (py - FLOOR) * s],
  };
}

function backdrop() {
  return `<circle cx="132" cy="96" r="88" fill="#ff6a00" opacity=".13"/><circle cx="132" cy="96" r="56" fill="#ffc178" opacity=".09"/>
    <path d="M8 66l44 -13M186 40l46 -13M14 128l26 -7M196 134l38 -10" stroke="${CREAM}" stroke-width=".8" opacity=".16"/>
    <path d="M6 ${FLOOR + 1}H234" stroke="${RIM}" stroke-width="1.2" opacity=".5"/>
    ${[[22, 30], [40, 96], [212, 70], [224, 160], [186, 18], [60, 14], [18, 164]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1 + (i % 3) * 0.5}" fill="${RIM}" opacity="${0.4 + (i % 4) * 0.14}"/>`).join('')}`;
}

/** Weicher Verlauf von 0 nach 1. */
const ease = (t) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, t)))) / 2;

/** Zeit (s) -> Stellung: Pause, Start->Ende, Pause, zurück. Heben zügig, Absenken langsam. */
function phase(ex, t) {
  if (ex.hold) return { u: ease((t - 0.3) / 1.4), side: 0 };
  if (ex.loop) return { u: (t / ex.loop) % 1, side: 0 }; // Kreislauf in Sekunden, die Haltungen bei u=0 und u=1 sind gleich
  if (ex.climb) return { u: ease((t % 0.55) / 0.55) * (Math.floor(t / 0.55) % 2 ? -1 : 1) + (Math.floor(t / 0.55) % 2), side: 0 };
  const slow = ex.slow || 1, rest = 0.35, there = (ex.down ? 1.7 : 1) * slow, back = (ex.down ? 1 : 1.7) * slow;
  const total = 2 * rest + there + back;
  const x = t % total;
  const u = x < rest + there ? ease((x - rest) / there) : 1 - ease((x - 2 * rest - there) / back);
  return { u, side: ex.alternate ? Math.floor(t / total) % 2 : 0 };
}

function moving(ex, person, t) {
  const { u, side } = phase(ex, t);
  let sway = [0, 0];
  if (person === 'f') {
    const before = phase(ex, Math.max(0, t - 0.14));
    const P = (p) => skeleton(ex.pose(p.u, p.side)).head;
    const now = P({ u, side }), old = P(before);
    sway = [(old[0] - now[0]) * 0.9, (now[1] - old[1]) * 0.5].map((v) => Math.max(-8, Math.min(8, v)));
  }
  const extra = ex.hold && t > 1.7 ? { breathe: n1(1.3 * Math.sin((t - 1.7) * 2.2)) } : {};
  return scene(ex, person, u, side, sway, extra);
}

function arrow(points) {
  const [a, m, b] = points;
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 3) return '';
  // Seitlich versetzt, damit der Pfeil nicht auf den Gliedmaßen liegt.
  let n = [-(b[1] - a[1]) / len, (b[0] - a[0]) / len];
  if ((m[0] + n[0] - 120) ** 2 + (m[1] + n[1] - 100) ** 2 < (m[0] - n[0] - 120) ** 2 + (m[1] - n[1] - 100) ** 2) n = [-n[0], -n[1]];
  const shift = (p) => [n1(Math.max(5, Math.min(235, p[0] + n[0] * 15))), n1(Math.max(5, Math.min(196, p[1] + n[1] * 15)))];
  let [s, c, e] = points.map(shift);
  if (len < 16) { // sehr kleine Wege (Wadenheben) trotzdem lesbar machen
    const u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    s = [n1(c[0] - u[0] * 9), n1(c[1] - u[1] * 9)];
    e = [n1(c[0] + u[0] * 9), n1(c[1] + u[1] * 9)];
  }
  const q = [n1(2 * c[0] - (s[0] + e[0]) / 2), n1(2 * c[1] - (s[1] + e[1]) / 2)];
  const back = Math.atan2(e[1] - q[1], e[0] - q[0]);
  const wing = (turn) => `${n1(e[0] - 8 * Math.cos(back + turn))} ${n1(e[1] - 8 * Math.sin(back + turn))}`;
  const d = `M${s.join(' ')}Q${q.join(' ')} ${e.join(' ')}M${wing(0.55)}L${e.join(' ')} ${wing(-0.55)}`;
  return `<path class="exfig-arrow" d="${d}" fill="none" stroke="${INK}" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="exfig-arrow" d="${d}" fill="none" stroke="${CREAM}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
}

function still(ex, person) {
  const main = ex.main ?? 1;
  const shown = scene(ex, person, main, 0, [0, 0]);
  const { transform: tr, point } = view(ex, person);
  if (ex === NEUTRAL) return `<g transform="${tr}">${tags(shown.els)}</g>`;
  const other = scene(ex, person, 1 - main, 0, [0, 0]);
  const numbers = (part) => part.els.flatMap((e) => (e[0].match(/-?[\d.]+/g) || []).map(Number));
  const before = new Map(shown.parts.map((p) => [p.id, numbers(p)]));
  const moved = (p) => { const a = before.get(p.id), b = numbers(p); return a.length !== b.length || b.some((v, i) => Math.abs(v - a[i]) > 4); };
  // Eine ruhige Fläche ohne Innenlinien: alles in einer Farbe, die Deckkraft liegt auf der Gruppe.
  const ghost = other.parts.filter((p) => p.z > -99 && moved(p)).flatMap((p) => p.els)
    .map(([d, fill, line, w, , tr]) => [d, fill === 'none' ? 'none' : CREAM, line === 'none' ? 'none' : CREAM, w, 1, tr]);
  const behind = shown.parts.filter((p) => p.z <= -90).flatMap((p) => p.els);
  const figure = shown.parts.filter((p) => p.z > -90).flatMap((p) => p.els);
  const track = [0, 0.5, 1].map((u) => point(scene(ex, person, u, 0, [0, 0]).tip));
  return `<g transform="${tr}">${tags(behind)}<g class="exfig-ghost" opacity=".2">${tags(ghost)}</g>${tags(figure)}</g>${arrow(track)}`;
}

// ---------- Animation: eine gemeinsame Schleife nur für sichtbare Bilder ----------
const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
const running = new Set();
let frame = 0, last = 0, watcher;

function paint(svg, els) {
  const nodes = svg.lastElementChild.children;
  // Hantel von vorn/von der Seite hat verschieden viele Teile: dann neu zeichnen.
  if (nodes.length !== els.length) { svg.lastElementChild.innerHTML = tags(els); return; }
  els.forEach((e, i) => {
    const node = nodes[i];
    for (let k = 0; k < attrs.length; k++) if (node.fig?.[k] !== e[k]) node.setAttribute(attrs[k], e[k]);
    node.fig = e;
  });
}

function tick(now) {
  frame = 0;
  if (now - last >= 32) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    for (const svg of running) {
      if (!svg.isConnected) { running.delete(svg); watcher.unobserve(svg); continue; }
      const f = svg.figure;
      f.t = calm.matches ? 0 : f.t + dt;
      paint(svg, calm.matches ? scene(f.ex, f.person, f.ex.main ?? 1, 0, [0, 0]).els : moving(f.ex, f.person, f.t).els);
    }
  }
  if (running.size) frame = requestAnimationFrame(tick);
}

function watch(svg) {
  watcher ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) running[isIntersecting ? 'add' : 'delete'](target);
    if (running.size && !frame) frame = requestAnimationFrame(tick);
  });
  watcher.observe(svg);
}

export const hasFigure = (key) => Object.hasOwn(EX, key);

export function exerciseFigure(key, { person = 'm', animate = true, label = '' } = {}) {
  const who = person === 'f' ? 'f' : 'm';
  const ex = hasFigure(key) ? EX[key] : NEUTRAL;
  const live = animate && ex !== NEUTRAL && !calm.matches;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 240 200');
  svg.setAttribute('class', 'exfig');
  if (label) {
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
  } else svg.setAttribute('aria-hidden', 'true');
  if (live) {
    const first = moving(ex, who, 0);
    svg.innerHTML = `${backdrop()}<g transform="${view(ex, who).transform}">${tags(first.els)}</g>`;
    svg.figure = { ex, person: who, t: 0 };
    watch(svg);
  } else svg.innerHTML = backdrop() + still(ex, who);
  return svg;
}
