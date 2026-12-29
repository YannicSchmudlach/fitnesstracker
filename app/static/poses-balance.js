// Balance: Stand- und Gehübungen.
import {
  INK, SKIN, RIM, CREAM, n1, lerp, polar, path, stroke, lineD, inward, bar, METAL, chair, step, wall, plane, feet, fk, to, vec, tween,
} from './figure-kit.js';
import { zoom, topFoot } from './poses-fuesse.js';

/** Knöchel beim Abrollen: phi > 0 = Zehen hoch (auf der Ferse), phi < 0 = Ferse hoch (auf dem Ballen). */
const roll = (x, phi) => {
  const c = Math.cos((phi * Math.PI) / 180), s = Math.sin((phi * Math.PI) / 180), px = phi > 0 ? -5 : 11;
  return [x + px - (px * c + 5 * s), -(px * s - 5 * c)];
};
const half = (u) => u * 2 * Math.PI;

/** Lupe von oben: zwei Füße mit Zehen nach rechts auf einer Linie, die Ferse des vorderen berührt die Zehen des hinteren. */
const inLine = (c, target) => zoom(c, target, (t) => {
  const foot = (dx, side) => {
    // topFoot zeigt nach oben: um 90° gedreht und für den anderen Fuß gespiegelt.
    const map = (d) => d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${n1(y * 0.62 + dx)} ${n1(side * (3 - x) * 0.62)}`);
    return topFoot({ skin: (d, color) => t.skin(map(d), color), fill: (d, color) => t.fill(map(d), color) });
  };
  return [t.line('M-45 0L45 0', CREAM, 3), ...foot(-20, 1), ...foot(21, -1), t.line('M-45 0L45 0', CREAM, 1, 0.6)];
}, 42);

/** Frontansicht: Füße bei xL/xR (Bildkoordinaten), y = angehoben, z = nach vorn. leg[0] ist der rechte Fuß im Bild. */
const frontSteps = (R, L) => ({
  view: 'front', tilt: 0, hip: [(R[0] + L[0]) / 2, 79], a: 90,
  leg: [to(R[0] - 120, 5 + R[1], [0.25, 0, 1], R[2]), to(120 - L[0], 5 + L[1], [0.25, 0, 1], L[2])],
  arm: vec([0.3, -1, 0], [0.12, -1, 0.15]),
});

/** Zur Seite gedrehter Kopf von vorn: figures.js kennt nur Front und Profil, deshalb liegt ein eigenes Gesicht darüber. */
const turned = (t, s) => ({ head }) => [[0.4, [(pr) => {
  const [x, y] = pr(head);
  const p = (dx, dy) => `${n1(x + 1.22 * s * dx)} ${n1(y + 1.22 * dy)}`;
  const fill = (d, color) => path(d, color);
  const eye = (cx, w) => [
    fill(`M${p(cx - 3 * w, 0)}Q${p(cx, -3)} ${p(cx + 3 * w, 0)}Q${p(cx, 4)} ${p(cx - 3 * w, 0)}Z`, CREAM),
    fill(`M${p(cx - 1.4 * w, 0.4)}Q${p(cx, -2)} ${p(cx + 1.6 * w, 0.4)}Q${p(cx, 3)} ${p(cx - 1.4 * w, 0.4)}Z`, INK),
    stroke(`M${p(cx - 3.6 * w, -4)}L${p(cx + 3.6 * w, -4)}`, INK, 1.3),
  ];
  return [
    path(`M${p(-10 + 3 * t, -3)}Q${p(-10 + 3 * t, 5)} ${p(-5 + 5 * t, 9.5)}Q${p(6 * t, 14)} ${p(5 + 4 * t, 9.5)}Q${p(9 + t, 7)} ${p(10, 5)}L${p(10 + 6 * t, 3.5)} ${p(10, 0)}Q${p(11, -9)} ${p(0, -9)}Q${p(-9, -9)} ${p(-10 + 3 * t, -3)}Z`, SKIN, INK, 0.5),
    ...eye(-4.6 + 7.5 * t, 1), ...eye(4.6 + 3.2 * t, 1 - 0.55 * t),
    stroke(`M${p(0.5 + 8 * t, 3)}L${p(-0.3 + 8 * t, 6)} ${p(1 + 8 * t, 6.3)}`, INK, 0.9),
    stroke(`M${p(-2.5 + 7 * t, 8.6)}Q${p(7 * t, 9.6)} ${p(2.5 + 6 * t, 8.2)}`, INK, 1),
    fill(`M${p(-11, -8)}Q${p(-11 + 10 * t, -6)} ${p(-10 + 8 * t, 1)}Q${p(-11 + 7 * t, 5)} ${p(-11, 7)}Z`, INK),
    fill(`M${p(-11, -3)}L${p(-10, -11)} ${p(10, -11)} ${p(11, -4)} ${p(7, -7)} ${p(6, -4)} ${p(2, -8)} ${p(-1, -4)} ${p(-3, -8)} ${p(-8, -4)} ${p(-7, -7)}Z`, INK),
  ];
}]]];
/** Gebogener Pfeil am Kopf. */
const arc = (cx, cy, r, from, till) => (pr) => {
  const at = (k) => polar([cx, cy, 0], lerp(from, till, k), r);
  const end = at(1), side = till > from ? -90 : 90;
  return [stroke(`${lineD(...[0, 0.25, 0.5, 0.75, 1].map((k) => pr(at(k))))}${lineD(pr(polar(end, till + side + 35, 6)), pr(end), pr(polar(end, till + side - 35, 6)))}`, CREAM, 2.2)];
};

/** Geschlossene Augen: Haut nur in Augenform (Brauen und Stirnhaare bleiben), darauf ein Lidbogen (Kopfmaßstab k wie in figures.js). */
const shut = (k) => ({ head }) => [[0.4, [(pr) => {
  const [x, y] = pr(head);
  return [1, -1].flatMap((m) => {
    // m spiegelt wie beim Auge in figures.js.
    const p = (dx, dy) => `${n1(x + k * m * (dx - 4.6))} ${n1(y + k * (1.2 + dy))}`;
    return [
      path(`M${p(-5, 0.2)}Q${p(-0.5, -6.4)} ${p(4.6, -3)}Q${p(5, 3.4)} ${p(-0.4, 3.8)}Q${p(-4.6, 3.4)} ${p(-5, 0.2)}Z`, SKIN),
      stroke(`M${p(-3.6, 0)}Q${p(0, 3.2)} ${p(3.4, 0)}`, INK, n1(1.4 * k)),
    ];
  });
}]]];

/** Dickes Kissen mit Delle unter dem Standfuß; Oberkante dort bei y=14. */
const pillow = (pr) => {
  const p = (x, y) => pr([x, y]).map(n1).join(' ');
  return [
    path(`M${p(86, 1)}Q${p(120, 4)} ${p(154, 1)}Q${p(147, 8)} ${p(156, 18)}Q${p(138, 16)} ${p(128, 14)}L${p(110, 14)}Q${p(100, 16)} ${p(84, 18)}Q${p(93, 8)} ${p(86, 1)}Z`, '#8a5a70', RIM, 1.4),
    stroke(`M${p(92, 13)}Q${p(120, 7)} ${p(148, 13)}`, CREAM, 1.2, 0.6),
  ];
};

// Stufen: rechter Fuß, linker Fuß im Überkreuzen und zurück. Je Station [x, angehoben, nach vorn].
const cross = [
  [[136, 0, 0], [120, 0, 0]], [[118, 9, 14], [120, 0, 0]], [[104, 0, 12], [120, 0, 0]], [[104, 0, 0], [101, 8, -6]],
  [[104, 0, 0], [88, 0, 0]], [[104, 0, 0], [105, 9, 14]], [[104, 0, 0], [120, 0, 12]], [[121, 8, -6], [120, 0, 0]], [[136, 0, 0], [120, 0, 0]],
];

export default {
  'fersen-zehen-wippe': { slow: 1.4, hot: 'calves', pose: (u) => {
    const phi = lerp(-34, 26, u), [x, y] = roll(116, phi);
    return {
      hip: [x, y + 77.5], a: 88, leg: to(x, y, [1, 0.2, 0]), foot: phi,
      arm: to(146, 99, [-0.3, -1, 0.3], 9), back: chair(143, 170, 58, 145),
      // Ferse und Zehen heben sich im Wechsel; der Weg der Gelenke ist für einen Pfeil zu klein.
      front: [inward([102, 5], [102, 24]), inward([136, 5], [136, 24])],
    };
  } },

  tandemstand: { hold: true, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const lift = 7 * Math.sin(Math.PI * u);
    return {
      hip: [95, lerp(82.5, 81.5, u)], a: 90,
      leg: [feet(lerp(95, 105, u), 5 + lift, [1, 0.1, 0]), feet(lerp(95, 86, u), 5, [1, 0.1, 0])],
      arm: [fk(lerp(-88, -50, u), lerp(-80, -22, u)), fk(lerp(-92, -128, u), lerp(-88, -150, u))],
      back: chair(16, 44, 56, 18),
      gear: () => inLine([184, 86], [96, 3]),
    };
  } },

  seiltaenzergang: { loop: 2.8, main: 0, hot: 'legs abs', tip: 'foot', pose: (u) => {
    // Laufband-Prinzip: der Standfuß wandert nach hinten, der andere überholt ihn und setzt die Ferse vor die Zehen.
    const foot = (p) => {
      const q = (p * 2) % 1;
      return p % 1 < 0.5 ? [105 - 20 * q, 5] : [85 + 20 * (1 - Math.cos(Math.PI * q)) / 2, 5 + 10 * Math.sin(Math.PI * q)];
    };
    const sway = 7 * Math.sin(half(u));
    return {
      hip: [95, 81.5 + 0.8 * Math.abs(Math.sin(half(u)))], a: 89,
      leg: [foot(u), foot(u + 0.5)].map(([x, y]) => to(x, y, [1, 0.1, 0], 0)),
      arm: [fk(-50 + sway, -22 + sway), fk(-128 + sway, -150 + sway)],
      back: [plane(30, 190, -0.5, 9), (pr) => [stroke(lineD(pr([30, -0.5]), pr([190, -0.5])), CREAM, 2.4, 0.9)]],
      front: [inward([144, 14], [170, 14])],
      gear: () => inLine([184, 90], [95, 3]),
    };
  } },

  seitwaertsgehen: { loop: 5, main: 0.125, hot: 'glutes legs', tip: 'hip', pose: (u) => {
    const L = [106, 0, 0], R = [134, 0, 0];
    const p = tween(u, [R, L], [[148, 8, 0], L], [[162, 0, 0], L], [[162, 0, 0], [120, 8, 0]], [[162, 0, 0], [134, 0, 0]],
      [[162, 0, 0], [120, 8, 0]], [[162, 0, 0], L], [[148, 8, 0], L], [R, L]);
    const right = u < 0.5;
    return { ...frontSteps(...p), back: [inward(right ? [170, 16] : [96, 16], right ? [200, 16] : [66, 16])] };
  } },

  ueberkreuzschritte: { loop: 6, main: 0.25, hot: 'glutes legs', tip: 'hip', pose: (u) => {
    const left = u < 0.5;
    return { ...frontSteps(...tween(u, ...cross)), back: [inward(left ? [84, 22] : [146, 22], left ? [52, 22] : [178, 22])] };
  } },

  'einbeinstand-frei': { hold: true, hot: 'legs glutes', tip: 'hip', pose: (u) => ({
    hip: [lerp(116, 114, u), 82], a: 90,
    leg: [fk(lerp(-90, -8, u), lerp(-90, -94, u)), feet(115, 5, [1, 0.1, 0])], foot: [lerp(0, -12, u), 0],
    arm: [to(lerp(120, 86, u), lerp(78, 104, u), [-0.4, -1, 0.3], 10), fk(lerp(-90, -55, u), lerp(-86, -25, u))],
    back: chair(56, 84, 58, 82),
  }) },

  'gehen-kopfdrehen': { loop: 6, main: 0.28, hot: 'calves', tip: 'head', pose: (u) => {
    // Vier Schritte je Kopfdrehung, der Kopf ist bewusst langsamer.
    const s = Math.sin(half(u * 4)), turn = Math.sin(half(u));
    const lift = [Math.max(0, s), Math.max(0, -s)];
    return {
      view: 'front', tilt: 0.12, hip: [120 + 2 * s, 80 + Math.abs(s)], a: 90,
      leg: lift.map((k) => to(9, 5 + 13 * k, [0.15, 0, 1], 9 * k)),
      arm: [vec([0.24, -1, -0.3 * s], [0.1, -1, 0.3 - 0.4 * s]), vec([0.24, -1, 0.3 * s], [0.1, -1, 0.3 + 0.4 * s])],
      gear: turned(Math.min(1, Math.abs(turn) * 1.3), turn < 0 ? -1 : 1),
      front: [arc(120, 150, 34, 62, 14), arc(120, 150, 34, 118, 166)],
    };
  } },

  'einbeinstand-augen-zu': { hold: true, hot: 'calves glutes', tip: 'hip', pose: (u) => ({
    view: 'front', tilt: 0.12, hip: [120 + 2 * u, 81], a: 90,
    leg: [to(11, 5, [0.15, 0, 1], 0), to(lerp(11, 17, u), lerp(5, 36, u), [0.1, 0, 1], lerp(0, -4, u))],
    arm: [to(lerp(17, 34, u), lerp(80, 101, u), [0.3, -1, -0.3], 0), to(lerp(17, 40, u), lerp(78, 100, u), [0, -1, -0.3], 0)],
    back: chair(153, 182, 58, 155),
    // Erst sicher stehen, dann die Augen schließen. 1.23 = Mittel der Kopfmaßstäbe beider Figuren.
    gear: (G) => (u > 0.6 ? shut(1.23)(G) : [[0.4, []]]),
  }) },

  'einbeinstand-kissen': { loop: 3.2, main: 0.25, hot: 'calves glutes', tip: 'foot', pose: (u) => {
    const w = Math.sin(half(u));
    return {
      hip: [118 + 2.5 * w, 93.5], a: 90 - 2.5 * w, n: 90,
      leg: [fk(-78 + 3 * w, -158 + 5 * w), feet(119, 19, [1, 0.1, 0])], foot: [-40, 0],
      arm: [fk(-48 + 9 * w, -18 + 12 * w), fk(-132 + 9 * w, -162 + 12 * w)],
      back: [...wall(186, 206), pillow],
    };
  } },

  'stufe-aufsteigen': { slow: 1.6, hot: 'legs glutes', tip: 'hip', pose: (u) => {
    const P = tween(u,
      { x: 124, y: 76, a: 80, fx: 110, fy: 5, foot: 0, arm: -100 },
      { x: 139, y: 88, a: 80, fx: 122, fy: 30, foot: -30, arm: -92 },
      { x: 149, y: 100.6, a: 89, fx: 140, fy: 23, foot: 0, arm: -90 });
    return {
      hip: [P.x, P.y], a: P.a, leg: [feet(152, 23, [1, 0.5, 0]), feet(P.fx, P.fy, [1, 0.2, 0])], foot: [0, P.foot],
      // Die nahe Hand gleitet leicht am Geländer mit.
      arm: [to(P.x + 18, 104, [-0.3, -1, 0.4], 11), fk(P.arm + 14, P.arm + 34)],
      back: [...step(132, 186, 18), bar([180, 18], [180, 104], 4), bar([122, 104], [186, 104], 4, METAL)],
    };
  } },
};
