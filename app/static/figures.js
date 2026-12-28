// Animierte Übungsbilder: ein Skelett, Posen als Daten, Körperformen darüber. Alles fest im Code, keine Nutzerdaten.
// Koordinaten: x nach rechts, y = Höhe über dem Boden, z zum Betrachter; Winkel in Grad, 0 = rechts, 90 = oben.
const INK = '#14100e', MID = '#3a2119', SKIN = '#8a4a2a', RIM = '#ff8a2a', CREAM = '#f3ead9';
const METAL = '#8d8078', STEEL = '#4a423d', PAD = '#2c2420', WOOD = '#5a3420';
const FLOOR = 194, THIGH = 40, SHIN = 38, UPPER = 27, FORE = 24, BACK1 = 22, BACK2 = 24, NECK = 17;

const BODY = {
  m: { size: 1, wide: 1, head: 1.18, far: '#5b2f1c', top: '#4a2a1d', topFar: '#2c1a13', pants: '#2a211d', pantsFar: '#1b1513' },
  f: { size: 0.9, wide: 0.82, head: 1.28, far: '#5b2f1c', top: '#a63f16', topFar: '#6e2b11', pants: '#74495a', pantsFar: '#57374a' },
};

const rad = (d) => (d * Math.PI) / 180;
const lerp = (a, b, u) => (Array.isArray(a) ? a.map((v, i) => lerp(v, b[i], u)) : a + (b - a) * u);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, (a[2] || 0) + (b[2] || 0) * k];
const unit = (v) => { const n = Math.hypot(...v) || 1; return v.map((c) => c / n); };
const dir = (a) => [Math.cos(rad(a)), Math.sin(rad(a)), 0];
const polar = (from, a, len) => add(from, dir(a), len);
const n1 = (v) => Math.round(v * 10) / 10;

/** Zwei-Gelenk-IK: liefert [Gelenk, Ende]; pole zeigt, wohin Ellbogen bzw. Knie knicken. */
function ik(root, target, l1, l2, pole) {
  const to = [0, 1, 2].map((i) => (target[i] || 0) - (root[i] || 0));
  const d = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, Math.hypot(...to)));
  const u = unit(to);
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const dot = pole[0] * u[0] + pole[1] * u[1] + pole[2] * u[2];
  const side = unit(pole.map((c, i) => c - u[i] * dot));
  const h = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  return [[0, 1, 2].map((i) => (root[i] || 0) + u[i] * along + side[i] * h), add(root, u, d)];
}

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
  const sides = [1, -1].map((s, i) => {
    const sh = front ? add(chest, perp, 15 * s) : [chest[0], chest[1], (P.top ? 14 : 9) * s];
    const hp = front ? add(hip, perp, 8 * s) : [hip[0], hip[1], (P.top ? 8 : 6) * s];
    const pick = (spec) => (Array.isArray(spec) ? spec[i] : spec);
    const [elbow, hand] = solve(sh, pick(P.arm), UPPER, FORE, s, front);
    const [knee, ankle] = solve(hp, pick(P.leg), THIGH, SHIN, s, front);
    return { s, sh, elbow, hand, hp, knee, ankle, foot: pick(P.foot ?? 0) };
  });
  return { hip, waist, chest, head, a, b, n: P.n ?? b, sides };
}

// ---------- Formen: jedes Element ist ein Pfad [d, fill, stroke, breite, deckkraft, transform] ----------
const path = (d, fill, stroke = 'none', w = 0, o = 1, tr = '') => [d, fill, stroke, w, o, tr];
const stroke = (d, color, w, o = 1, tr = '') => path(d, 'none', color, w, o, tr);
const circleD = ([x, y], r) => `M${n1(x - r)} ${n1(y)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const lineD = (...pts) => `M${pts.map((p) => `${n1(p[0])} ${n1(p[1])}`).join('L')}`;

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

// ---------- Geräte ----------
const bar = (a, b, w, color = STEEL, rim = 0.55) => (pr) => {
  const d = lineD(pr(a), pr(b));
  return [stroke(d, RIM, w + 1.6, rim), stroke(d, color, w)];
};
const round = (pr, p, r) => { pr(add(p, [-r, r, 0])); pr(add(p, [r, -r, 0])); return pr(p).map(n1); };
const disc = (p, r, fill = STEEL) => (pr) => [path(circleD(round(pr, p, r), r), fill, RIM, 1.1)];
const box = (x1, y1, x2, y2, fill = PAD, o = 1) => (pr) => [path(`${lineD(pr([x1, y1]), pr([x2, y1]), pr([x2, y2]), pr([x1, y2]))}z`, fill, RIM, 0.8, o)];
// Die Matte zählt nicht zum Bildausschnitt, sie darf über den Rand laufen.
const mat = (x1 = 24, x2 = 216) => (pr) => bar([x1, 1], [x2, 1], 4, '#6b2a12', 0.4)(pr.free);
// Matte in schräger Ansicht, von oben sichtbar.
const plane = (x1, x2, y, z) => (pr) => [path(`${lineD(pr([x1, y, -z]), pr([x2, y, -z]), pr([x2, y, z]), pr([x1, y, z]))}z`, '#46200f', RIM, 0.8)];
const bench = (x1, x2, top = 40) => [
  bar([x1 + 10, top - 8], [x1 + 6, 2], 5), bar([x2 - 10, top - 8], [x2 - 6, 2], 5), bar([x1 + 4, 2], [x1 + 18, 2], 3),
  bar([x2 - 18, 2], [x2 - 4, 2], 3), bar([x1, top - 4], [x2, top - 4], 8, PAD, 0.9),
];
// Kleiner Pfeil am Boden, zeigt auf b.
const inward = (a, b) => (pr) => {
  const [p, q] = [pr(a), pr(b)], back = (Math.atan2(p[1] - q[1], p[0] - q[0]) * 180) / Math.PI;
  return [stroke(`${lineD(p, q)}${lineD(polar(q, back + 40, 6), q, polar(q, back - 40, 6))}`, CREAM, 2.2)];
};
const chair = (x1, x2, top, backX) => [
  bar([x1 + 3, top - 4], [x1, 1], 3.5), bar([x2 - 3, top - 4], [x2, 1], 3.5), bar([x1, top - 3], [x2, top - 3], 6, PAD, 0.9),
  ...(backX ? [bar([backX, top - 3], [backX - 2, top + 38], 4), bar([backX - 2, top + 22], [backX - 2, top + 40], 7, PAD, 0.9)] : []),
];
// Gemauert, damit es als Wand erkennbar ist.
const wall = (x1, x2, top = 168) => [box(x1, 0, x2, top, '#3a2319'), (pr) => {
  let d = '';
  for (let y = 0, row = 0; y < top; y += 14, row++) {
    d += lineD(pr([x1, y]), pr([x2, y]));
    for (let x = x1 + (row % 2 ? 9 : 18); x < x2; x += 18) d += lineD(pr([x, y]), pr([x, Math.min(top, y + 14)]));
  }
  return [stroke(d, '#7a4a30', 1, 0.8)];
}];
const tower = (x, top) => [bar([x, 0], [x, top], 7), bar([x - 10, 2], [x + 12, 2], 4), box(x - 6, 14, x + 6, 44, INK)];
const cable = (from, to) => [(pr) => [stroke(lineD(pr(from), pr(to)), METAL, 1.4)], disc(from, 4.5)];

// In der Hand: (Punkt) => Gerät.
const dbEnd = (h) => [disc(h, 7.5), disc(h, 2.6, METAL)];
const dbBar = (h, angle = 0, len = 9) => {
  const a = polar(h, angle, -len), b = polar(h, angle, len);
  return [bar(a, b, 3, METAL), bar(polar(a, angle + 90, -5.5), polar(a, angle + 90, 5.5), 5), bar(polar(b, angle + 90, -5.5), polar(b, angle + 90, 5.5), 5)];
};
const plate = (h) => [(pr) => {
  const c = round(pr, h, 15);
  return [path(circleD(c, 15), INK, 'none', 0, 0.28), stroke(circleD(c, 15), RIM, 1.4, 0.85), stroke(circleD(c, 10.5), STEEL, 3, 0.8),
    path(circleD(c, 3.2), METAL, INK, 1)];
}];

// ---------- Posen ----------
const STAND = { to: [119, 5], pole: [1, 0.2, 0] };
const feet = (x, y = 5, pole = [0, 1, 0]) => ({ to: [x, y], pole });
const fk = (a1, a2) => ({ a: [a1, a2] });
const vec = (v1, v2 = v1) => ({ v: [v1, v2] });
const to = (x, y, pole, z) => ({ to: z === undefined ? [x, y] : [x, y, z], pole });
const UP = [0, 1, 0];

/** Hocke: Füße bleiben, Hüfte wandert. */
const stance = (u, hipFrom, hipTo, aFrom, aTo, x = 119) => ({ hip: lerp(hipFrom, hipTo, u), a: lerp(aFrom, aTo, u), leg: feet(x, 5, [1, 0.3, 0]) });
const hanging = (G, dx = 0, len = 50.6) => [G[0] + dx, G[1] - len];
const shoulderOf = (hip, a, b = a) => polar(polar(hip, a, BACK1), b, BACK2);

/** Gerader Körper um die Zehen (Liegestütz, Plank). */
function prone(theta, toeX) {
  const ankle = [toeX + 2, 10, 0];
  return { hip: polar(ankle, theta, THIGH + SHIN).slice(0, 2), a: theta, leg: fk(theta + 180, theta + 180), foot: -90 };
}
const pushup = (theta, toeX, hand, extra) => ({ ...prone(theta, toeX), arm: to(hand[0], hand[1], [-1, 0.25, 0.7], 13), ...extra });

const ON_BENCH = [[0, 40], [0, 1]], ON_MAT = [[0, 3], [0, 1]];
const lying = (u, over) => ({ hip: [135, 50], a: 180, n: 180, leg: feet(172), back: bench(52, 152), rest: ON_BENCH, ...over });
const press = (end) => (u) => vec(lerp([0, 1, 0], end, u), UP);
const seatedFront = (over) => ({
  view: 'front', tilt: 0.18, hip: [120, 45], a: 90, leg: to(15, 12, [0.15, 0.5, 1], 38), ...over,
});
const seatFront = [bar([120, 34], [120, 2], 7), bar([96, 2], [144, 2], 4), bar([104, 37], [136, 37], 8, PAD, 0.9)];
const seatedSide = (over) => ({ hip: [108, 45], a: 90, leg: feet(146), back: chair(92, 126, 37, 94), ...over });

const legSeat = (u, shin, padSide) => {
  const knee = polar([92, 50], 0, THIGH), ankle = polar(knee, shin, SHIN - 4);
  const pad = polar(ankle, shin + 90 * padSide, 7.5);
  return {
    hip: [92, 50], a: 95, leg: fk(0, shin), foot: shin + 90, arm: to(99, 46, [-1, 0, 0.5], 13),
    back: [bar([86, 44], [116, 44], 8, PAD, 0.9), bar([82, 52], [77, 104], 9, PAD, 0.9), bar([98, 40], [98, 2], 7), bar([74, 2], [130, 2], 4), bar(knee, pad, 4)],
    front: [disc([...pad.slice(0, 2), 12], 6, METAL), ...(padSide < 0 ? [disc([118, 62, 12], 6, METAL)] : [])],
  };
};

// Jede Übung: pose(u, seite) von Start (u=0) bis Ende (u=1).
// down: Start->Ende ist das Absenken. tip: was der Bewegungspfeil verfolgt. hot: beanspruchte Partien.
const EX = {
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
  if (ex.climb) return { u: ease((t % 0.55) / 0.55) * (Math.floor(t / 0.55) % 2 ? -1 : 1) + (Math.floor(t / 0.55) % 2), side: 0 };
  const rest = 0.35, there = ex.down ? 1.7 : 1, back = ex.down ? 1 : 1.7;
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
  els.forEach((e, i) => {
    const node = nodes[i];
    if (!node) return;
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
