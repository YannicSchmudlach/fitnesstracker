// Eigene Zeichnungen. Alles fest im Code, keine Nutzerdaten.
// Jede Szene hat zwei Ebenen: Hintergrund (füllt, darf beschnitten werden) und Motiv (immer ganz sichtbar).
const svg = (box, body, fit, layer) =>
  `<svg class="${layer}" viewBox="0 0 ${box}" preserveAspectRatio="${fit}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const bg = (w, h, body) => svg(`${w} ${h}`, body, 'xMidYMid slice', 'bg');
const INK = '#14100e';
const MID = '#3a2119';
const SKIN = '#8a4a2a';
const RIM = '#ff8a2a';

// Deterministischer Zufall, damit die Stadt bei jedem Rendern gleich aussieht.
function random(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function city(w, h, base, seed) {
  const r = random(seed);
  let out = '';
  for (let x = -10; x < w; ) {
    const bw = 18 + r() * 34, bh = 20 + r() * base;
    out += `<rect x="${x}" y="${h - bh}" width="${bw}" height="${bh}" fill="#15100d"/>`;
    for (let i = x + 4; i < x + bw - 5; i += 7)
      for (let j = h - bh + 5; j < h - 4; j += 9)
        if (r() > 0.72) out += `<rect x="${i}" y="${j}" width="2.5" height="3.5" fill="${r() > 0.3 ? '#ffb35c' : '#ff6a00'}" opacity="${0.35 + r() * 0.6}"/>`;
    x += bw + 2;
  }
  return out;
}

function sparks(w, h, n, seed) {
  const r = random(seed);
  return Array.from({ length: n }, () =>
    `<circle cx="${r() * w}" cy="${r() * h}" r="${0.6 + r() * 1.8}" fill="${RIM}" opacity="${0.3 + r() * 0.7}"/>`).join('');
}

function speedlines(w, h, n, seed) {
  const r = random(seed);
  return Array.from({ length: n }, () => {
    const y = r() * h, len = 30 + r() * 120, x = r() * w;
    return `<path d="M${x} ${y}l${len} ${-len * 0.28}" stroke="#f3ead9" stroke-width="${0.4 + r()}" opacity="${0.05 + r() * 0.16}"/>`;
  }).join('');
}

let skies = 0;
/** Eigene ID je Zeichnung: ein Verlauf aus einem ausgeblendeten Bild gleicher ID bliebe unsichtbar. */
const sky = (name, w, h, cx, cy, hot = '#ff6a00') => {
  const id = `${name}${++skies}`;
  return `<defs><radialGradient id="${id}" cx="${cx}" cy="${cy}" r=".75"><stop offset="0" stop-color="${hot}" stop-opacity=".85"/>
  <stop offset=".45" stop-color="#6b2407" stop-opacity=".6"/><stop offset="1" stop-color="#120d0a"/></radialGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#${id})"/>`;
};

const shape = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, color, width) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Halbfigur: Sportler mit Trainingsjacke, gezeichnet in 300 x 300, der Oberkörper läuft darunter weiter.
const HAIR_BACK = 'M100 172Q86 170 70 178Q84 162 84 146Q76 140 60 140Q80 126 82 112Q74 96 62 90Q84 88 94 78Q90 58 80 46Q104 52 118 46Q120 30 134 18Q140 36 154 40Q168 24 194 20Q188 36 194 48Q212 40 234 42Q216 56 218 74Q232 86 248 94Q224 98 220 112Q224 130 240 144Q224 142 216 146Q220 162 214 178Q204 164 196 160L192 112 112 112Z';
const FACE = 'M104 108C102 140 106 160 116 178L139 201Q147 210 155 210Q162 209 170 201L190 178C200 160 204 140 202 108C200 70 182 54 153 54C124 54 106 70 104 108z';
const NECK = 'M130 180L128 236Q152 262 180 236L176 178z';
const TORSO = 'M24 520C28 420 30 350 38 310Q48 266 92 250L128 232 152 270 178 232 214 248Q260 262 270 312C278 350 282 420 286 520z';
const COLLAR = 'M129 212Q112 220 98 234Q104 258 114 280L152 290Q136 252 129 212zM177 212Q196 218 212 232Q206 258 196 280L152 290Q170 252 177 212z';
// Acht Strähnen von links nach rechts.
const BANGS = 'M102 132C90 70 118 42 156 42C198 44 220 74 204 136Q200 112 190 96Q194 122 188 142Q182 108 166 88Q172 112 170 128Q160 100 146 86Q150 120 138 152Q136 116 130 96Q126 122 110 138Q116 114 114 100Q106 112 102 132z';

const EYE = `${shape('M120 144Q130 138 141 146Q139 156 130 156Q122 155 120 144z', '#f3ead9')}
  <ellipse cx="131.5" cy="148.5" rx="5.6" ry="6.6" fill="${INK}"/><path d="M127 151Q131.500 156 136 151Q135 155 131.500 155.500Q128 155 127 151z" fill="${RIM}"/>
  <circle cx="129" cy="146" r="2.1" fill="#fff6e8"/><circle cx="134" cy="152" r="1" fill="#fff6e8"/>
  ${shape('M108 137L117 138Q130 134 145 146L144 149Q130 141 119 145L113 147 114 142z', INK)}
  ${line('M124 158Q131 159 138 156', MID, 1.5)}
  ${shape('M108 127Q124 128 145 137L143 141Q126 135 110 133z', INK)}`;

const FIGURE = `
  <g transform="translate(3.5 -2.5)" fill="${RIM}">${[HAIR_BACK, TORSO, COLLAR].map((d) => `<path d="${d}"/>`).join('')}</g>
  ${shape(HAIR_BACK, INK)}
  ${shape('M98 80Q110 70 120 66L100 100zM206 70Q220 84 226 96L208 100z', MID)}
  ${shape(NECK, SKIN)}${shape('M130 184L129 214Q154 240 177 208L176 182z', MID)}
  ${shape(TORSO, INK)}
  ${shape('M94 252Q62 264 54 300Q46 340 44 420Q58 340 74 310Q84 280 114 266zM214 250Q244 264 254 300Q266 350 268 440Q250 350 232 312Q220 280 192 266z', MID)}
  ${shape('M214 248Q260 262 270 312Q276 340 278 376Q262 300 236 278Q226 262 214 256z', SKIN)}
  ${line('M80 330Q76 390 84 470M228 326Q232 392 222 470', MID, 5)}${line('M84 318L122 336M220 318L184 336', MID, 4)}
  ${shape('M128 232L152 272 178 232Q154 252 128 232z', SKIN)}
  ${shape('M135 243Q154 258 171 243L152 275z', INK)}${line('M135 243Q154 258 171 243', MID, 3)}
  ${line('M152 292V520', SKIN, 3)}${shape('M148.500 296h7l1 18h-9z', RIM)}
  ${shape(COLLAR, MID)}${line('M129 212Q112 220 98 234Q104 258 114 280L152 290M177 212Q196 218 212 232Q206 258 196 280L152 290', INK, 3)}
  ${line('M179 214Q196 220 209 233Q204 255 196 274', RIM, 1.8)}
  <g transform="rotate(-4 153 190)">
  <ellipse cx="104" cy="147" rx="6.500" ry="11" fill="${SKIN}"/><ellipse cx="202" cy="147" rx="6.500" ry="11" fill="${SKIN}"/>
  ${line('M205 142Q209 147 204 153', MID, 2)}
  ${line('M106 108C104 140 108 160 118 178L140 201M170 201L190 178C200 160 203 140 201 108', INK, 2)}
  ${shape(FACE, SKIN)}
  ${shape('M202 108C204 140 200 160 190 178L170 201Q162 209 155 210L148 207C170 196 184 178 188 154C190 136 190 118 196 100z', MID)}
  ${shape('M104 108C106 70 124 54 153 54C182 54 200 70 202 108L202 138Q192 126 188 148Q180 128 168 134Q158 118 148 128Q142 140 137 158Q130 128 122 134L104 144z', MID)}
  ${EYE}<g transform="matrix(-1 0 0 1 308 0)">${EYE}</g>
  ${line('M157 157L152 173 157 175', MID, 2.2)}${line('M160 150L162 164', '#a75f38', 2)}
  ${line('M142 188Q154 190 167 183', INK, 2.6)}${line('M148 196Q154 198 160 195', MID, 1.8)}
  ${line('M180 164L187 171M176 169L182 175', '#c4552a', 1.6)}
  ${shape(BANGS, INK)}
  ${shape('M112 84Q128 54 164 50Q138 62 130 92zM170 54Q196 64 202 96Q188 72 164 66zM158 78Q170 90 171 108Q162 90 150 82z', MID)}
  ${line('M120 74Q134 56 158 51M178 60Q196 72 201 92', SKIN, 2.4)}
  </g>
  ${line('M194 22Q190 36 196 48M230 43Q216 56 219 73M222 100Q224 124 236 141', RIM, 1.4)}`;

// Halbfigur der Heldin: Pferdeschwanz mit orangem Band und Top wie in den Übungsbildern.
const TAIL_F = 'M176 50Q196 10 236 22Q274 38 276 92Q278 132 262 166Q268 192 254 220Q252 200 242 190Q244 210 230 226Q234 186 236 154Q242 108 222 84Q206 68 182 68z';
const HAIR_BACK_F = 'M98 176Q86 130 94 92Q106 42 154 38Q204 42 214 92Q222 130 210 176L190 160H116z';
const FACE_F = 'M108 108C106 138 110 157 120 173L143 199Q149 205 154 205Q159 205 165 199L188 173C198 157 202 138 200 108C198 70 180 54 154 54C128 54 110 70 108 108z';
const TORSO_F = 'M44 520C50 420 48 362 56 324Q66 284 102 264L132 238 153 270 174 238 206 264Q242 282 252 324C260 362 260 420 266 520z';
const COLLAR_F = 'M133 222Q116 230 104 244Q106 268 118 296L142 330Q136 270 133 222zM173 222Q190 230 202 244Q200 268 188 296L164 330Q170 270 173 222z';
const BANGS_F = 'M100 128C92 72 118 40 156 40C196 42 218 74 208 128Q202 110 193 98Q192 118 185 131Q181 108 170 92Q169 118 158 135Q155 112 146 94Q143 118 130 133Q130 114 126 100Q118 114 100 128z';
const LOCKS_F = 'M104 104Q92 142 101 180Q104 196 112 208Q111 186 114 164Q117 134 120 110zM204 104Q216 142 207 180Q204 196 196 208Q197 186 194 164Q191 134 188 110z';

const EYE_F = `${shape('M117 147Q127 134 143 145Q143 159 131 160Q120 159 117 147z', '#f3ead9')}
  <ellipse cx="131.5" cy="149.500" rx="6.8" ry="8.4" fill="${INK}"/><path d="M125.500 152Q131.500 159 137.500 152Q136.500 157.500 131.500 158Q126.500 157.500 125.500 152z" fill="${RIM}"/>
  <circle cx="128.5" cy="146" r="2.7" fill="#fff6e8"/><circle cx="134.5" cy="153.500" r="1.300" fill="#fff6e8"/>
  ${shape('M102 143L113 143Q128 128 147 145L146 149Q130 137 118 146L110 152 112 147z', INK)}
  ${line('M124 163Q131 164 138 161', MID, 1.3)}
  ${shape('M111 130Q126 124 144 133L143 136Q126 129 112 133z', INK)}`;

const FIGURE_F = `
  <g transform="translate(3.5 -2.5)" fill="${RIM}">${[TAIL_F, HAIR_BACK_F, TORSO_F, COLLAR_F].map((d) => `<path d="${d}"/>`).join('')}</g>
  ${shape(TAIL_F, INK)}${shape('M206 40Q246 44 256 94Q260 130 250 160Q250 110 236 80Q224 58 200 54z', MID)}${line('M214 34Q258 46 266 98', SKIN, 2)}
  ${shape(HAIR_BACK_F, INK)}
  ${shape('M137 178L135 238Q153 262 171 238L169 178z', SKIN)}${shape('M137 184L136 214Q156 234 170 206L169 180z', MID)}
  ${shape(TORSO_F, INK)}
  ${shape('M104 266Q74 280 66 322Q58 362 56 430Q68 356 82 324Q92 294 120 278zM204 266Q232 282 242 322Q252 362 252 440Q238 356 226 324Q216 294 188 278z', MID)}
  ${shape('M206 264Q242 282 252 324Q258 352 260 388Q246 314 224 290Q216 274 204 270z', SKIN)}
  ${line('M88 340Q84 400 92 480M220 340Q224 400 214 480', MID, 5)}
  ${shape('M132 238Q153 264 174 238L190 300Q182 400 186 520H120Q124 400 116 300z', '#b0401a')}
  ${shape('M134 236Q153 268 172 236L170 246Q153 278 136 246z', SKIN)}${line('M135 245Q153 279 171 245', RIM, 2.4)}
  ${shape('M116 300Q124 400 120 520H134Q136 400 130 316zM190 300Q184 400 186 520H176Q172 400 178 316z', '#7a2a10')}
  ${shape(COLLAR_F, MID)}${line('M133 222Q116 230 104 244Q106 268 118 296L142 330M173 222Q190 230 202 244Q200 268 188 296L164 330', INK, 3)}
  ${line('M175 224Q190 231 199 245Q197 268 186 294', RIM, 1.8)}
  <g transform="rotate(4 153 190)">
  ${shape(FACE_F, SKIN)}
  ${shape('M200 108C202 138 198 157 188 173L165 199Q159 205 154 205L148 203C168 192 182 174 186 152C188 134 188 118 194 100z', MID)}
  ${shape('M108 108C110 70 128 54 154 54C180 54 198 70 200 108L200 140Q193 128 188 140Q180 122 170 104Q169 128 158 145Q155 122 146 104Q143 128 130 143Q129 124 126 110Q118 126 108 136z', MID)}
  ${EYE_F}<g transform="matrix(-1 0 0 1 308 0)">${EYE_F}</g>
  ${line('M156 162L153 173 157 175', MID, 1.9)}
  ${line('M144 186Q154 192 165 184', INK, 2.4)}${line('M149 194Q154 196 159 193', '#c4552a', 2)}
  ${line('M116 170L122 168M118 174L124 172', '#c4552a', 1.5)}
  ${shape(LOCKS_F, INK)}${shape(BANGS_F, INK)}
  ${shape('M112 84Q126 52 160 48Q136 62 129 90zM170 50Q196 62 203 98Q188 72 164 62z', MID)}
  ${line('M118 76Q132 54 158 48M180 56Q198 70 204 94', SKIN, 2.4)}
  ${line('M207 112Q215 144 206 178', RIM, 1.6)}
  </g>
  ${shape('M178 40L196 46 200 66 184 70 172 56z', RIM)}${line('M182 46L192 64', '#ffc178', 2)}`;

const FIGURES = { m: FIGURE, f: FIGURE_F };
export const figure = (who) => svg('300 300', FIGURES[who], 'xMaxYMin meet', 'fg');

export function heroArt(who) {
  return bg(400, 520, `${sky('hero', 400, 520, '.62', '.4')}
    <circle cx="250" cy="200" r="112" fill="${RIM}" opacity=".5"/><circle cx="250" cy="200" r="78" fill="#ffc178" opacity=".45"/>
    ${city(400, 520, 170, 7)}${speedlines(400, 420, 34, 11)}${sparks(400, 520, 60, 3)}`)
    + svg('300 300', `${FIGURES[who]}${sparks(70, 300, 3, 9)}`, 'xMaxYMin meet', 'fg');
}

export function bannerArt(who) {
  return bg(360, 210, `${sky('banner', 360, 210, '.7', '.4')}<circle cx="262" cy="90" r="74" fill="#ffc178" opacity=".3"/>
    ${city(360, 210, 70, 52)}${speedlines(360, 210, 16, 54)}${sparks(360, 210, 26, 57)}`) + figure(who);
}


// Nahaufnahmen, gezeichnet in 200 x 150.
const rounded = (x, y, w, h, r, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
const rim = `stroke="${RIM}" stroke-width="1.6"`;

// Gliedmaßen: erst breit in Randfarbe, dann schmaler darüber, das gibt die Lichtkante.
const limb = (d, width) => line(d, RIM, width + 3) + line(d, MID, width);

// Dose mit Kapseln, die Farbe unterscheidet Omega 3, D3, B12 und Eisen.
const capsule = (x, y, turn, color) => `<g transform="translate(${x} ${y}) rotate(${turn})">
  ${rounded(-25, -10, 50, 20, 10, color, rim)}${shape('M0 -10H15a10 10 0 010 20H0z', '#f3ead9')}${line('M-15 -4H-5', '#fff6e8', 2.5)}</g>`;
const capsules = (color) => `${rounded(58, 34, 74, 108, 12, INK, rim)}${rounded(54, 14, 82, 24, 5, MID, rim)}${line('M66 20V32M78 20V32M90 20V32M102 20V32M114 20V32M125 20V32', RIM, 1.6)}
  ${rounded(58, 62, 74, 52, 0, color)}${capsule(95, 88, -28, MID)}${line('M67 44V56M67 121V132', RIM, 3)}
  ${capsule(158, 130, 0, color)}${capsule(164, 105, 32, color)}`;

const DETAILS = {
  omega: () => capsules('#e09a1f'),
  d3: () => capsules('#e8c23a'),
  b12: () => capsules('#c93a52'),
  iron: () => capsules('#6d8ba6'),
  // Läufer im Profil mit Fahrtlinien.
  endurance: () => `${shape('M16 134H188L196 146H8z', MID, rim)}
    ${limb('M92 88L64 108 32 98', 13)}${limb('M104 56L78 56 66 80', 8)}
    ${limb('M93 86L108 52', 23)}
    ${limb('M94 90L130 96 122 130', 15)}${limb('M108 60L130 78 150 62', 8)}
    ${shape('M32 90L22 104 30 108 40 100z', '#f3ead9', rim)}${shape('M116 126H132L142 134H116z', '#f3ead9', rim)}
    <circle cx="119" cy="33" r="12" fill="${SKIN}" ${rim}/>${shape('M108 38Q100 30 88 32Q98 24 106 25Q112 16 124 20Q134 24 131 34Q122 27 116 31z', INK, rim)}
    ${line('M14 50h38M6 68h34M20 86h24M42 122h28', RIM, 2.5)}${shape('M148 20q7 10 7 14a7 7 0 01-14 0q0-4 7-14z', '#8ee8f0')}`,
  mobility: () => `${shape('M20 128H182L194 143H8z', MID, rim)}<circle cx="182" cy="135.500" r="8" fill="${SKIN}" ${rim}/><circle cx="182" cy="135.500" r="3" fill="${INK}"/>
    ${limb('M92 90L60 122 24 127', 14)}${limb('M92 90L136 92 142 126', 16)}
    ${limb('M92 92Q90 72 101 54', 24)}${limb('M100 56Q90 36 92 12', 8)}${limb('M106 58Q126 40 122 12', 8)}
    <circle cx="111" cy="38" r="12" fill="${SKIN}" ${rim}/>${shape('M98 38Q98 22 114 24Q124 26 124 34Q112 30 108 36L100 46z', INK, rim)}
    ${line('M142 46q22 14 22 40M157 80l7 8 6-9M56 44Q38 58 36 82M45 74l-9 9-7-10', RIM, 2.5)}`,
  // Baum: auf einem Bein, Hände über dem Kopf zusammen.
  yoga: () => `<circle cx="100" cy="74" r="62" fill="none" stroke="#f3ead9" stroke-width="1.6" opacity=".4" stroke-dasharray="4 7"/>
    ${shape('M36 138Q100 130 164 138L172 148H28z', MID, rim)}
    ${limb('M100 88L101 114 101 136', 13)}${limb('M96 88L66 104 97 116', 12)}
    ${limb('M100 88L100 58', 22)}
    ${limb('M92 56L74 34 98 8', 8)}${limb('M108 56L126 34 102 8', 8)}
    <circle cx="100" cy="37" r="12" fill="${SKIN}" ${rim}/>${shape('M87 40Q85 22 100 23Q115 22 113 40Q108 29 99 29Q90 31 87 40z', INK, rim)}
    ${line('M94 39q3 3 5 0M102 39q3 3 5 0', INK, 1.6)}
    ${line('M36 62q12-10 0-22M164 62q-12-10 0-22M40 108l-14 6M160 108l14 6', RIM, 2.5)}`,
  // Zwei Schuhsohlen-Spuren, die nach oben weglaufen.
  steps: () => `${[[46, 118, -10, 1], [92, 98, 12, 0.92], [106, 58, -8, 0.8], [146, 40, 14, 0.7]].map(([x, y, turn, size]) =>
      `<g transform="translate(${x} ${y}) rotate(${turn + 35}) scale(${size})">${shape('M0 -30C12 -30 17 -18 15 -6S8 8 9 12H-9C-8 6 -15 0 -15 -10S-12 -30 0 -30z', INK, rim)}${rounded(-9, 17, 18, 13, 6, INK, rim)}${line('M-8 -12H8M-6 -3H6', '#f3ead9', 2.5)}</g>`).join('')}
    ${line('M14 92l24-16M22 140l20-12M150 110l30-20M162 134l22-14', RIM, 2.5)}`,
  // Schneidersitz von vorn, Hände auf den Knien.
  // Aufgeschlagenes Buch, aus dem Funken steigen.
  read: () => `${shape('M12 58L100 74 188 58V130L100 146 12 130z', INK, rim)}
    ${shape('M100 70Q74 44 22 48V120Q74 116 100 138z', '#f3ead9', rim)}${shape('M100 70Q126 44 178 48V120Q126 116 100 138z', '#d9c8ab', rim)}
    ${line('M36 62Q66 60 88 74M36 76Q66 74 88 88M36 90Q66 88 88 102M36 104Q58 102 76 110', MID, 2.5)}
    ${line('M164 62Q134 60 112 74M164 76Q134 74 112 88M164 90Q134 88 112 102', MID, 2.5)}
    ${shape('M146 47L160 47V92L153 84 146 92z', RIM)}${line('M100 70V138', INK, 2)}
    ${shape('M100 8L104 22 118 26 104 30 100 44 96 30 82 26 96 22z', '#ffd9a0')}
    <g fill="${RIM}"><circle cx="70" cy="30" r="3"/><circle cx="134" cy="22" r="3.5"/><circle cx="124" cy="42" r="2"/><circle cx="78" cy="12" r="2"/></g>`,
  meditate: () => `<circle cx="100" cy="62" r="52" fill="none" stroke="#f3ead9" stroke-width="1.6" opacity=".45" stroke-dasharray="4 7"/>
    ${shape('M24 132Q100 116 176 132Q184 146 160 146H40Q16 146 24 132z', INK, rim)}
    ${limb('M88 106L46 122 104 130', 17)}${limb('M112 106L154 122 96 130', 17)}
    ${limb('M82 66L62 92 52 113', 9)}${limb('M118 66L138 92 148 113', 9)}
    ${shape('M80 58Q100 50 120 58L115 86 118 112H82L85 86z', MID, rim)}${line('M92 57Q100 66 108 57', SKIN, 3)}
    <circle cx="52" cy="114" r="5" fill="${SKIN}" ${rim}/><circle cx="148" cy="114" r="5" fill="${SKIN}" ${rim}/>
    ${rounded(95, 44, 10, 13, 3, SKIN)}<circle cx="100" cy="8" r="8" fill="${INK}" ${rim}/>
    <ellipse cx="100" cy="33" rx="14" ry="16" fill="${SKIN}" ${rim}/>${shape('M84 38Q80 14 100 13Q120 14 116 38Q112 26 101 23Q90 26 84 38z', INK, rim)}
    ${line('M91 35q3 3 6 0M103 35q3 3 6 0M97 43q3 2 6 0', INK, 1.8)}
    ${line('M22 70q8-7 0-14t0-14M178 70q-8-7 0-14t0-14', RIM, 2.5)}`,
  water: () => `${shape('M62 18H142L132 136Q130 144 120 144H84Q74 144 72 136z', '#0e3f55', 'stroke="#9fe0f7" stroke-width="2.5"')}
    ${shape('M67 56Q84 46 102 56T137 54L131 135Q129 140 120 140H84Q75 140 73 135z', '#2b9cc7')}
    ${shape('M67 56Q84 46 102 56T137 54Q120 66 102 60T67 56z', '#9fe0f7')}
    ${shape('M76 30L84 130 92 130 86 30z', '#dff6ff', 'opacity=".55"')}
    ${rounded(98, 72, 17, 17, 3, '#dff6ff', 'opacity=".45" transform="rotate(14 106 80)"')}${rounded(106, 100, 14, 14, 3, '#dff6ff', 'opacity=".35" transform="rotate(-18 113 107)"')}
    ${shape('M164 34q11 16 11 23a11 11 0 01-22 0q0-7 11-23zM168 96q5 8 5 11a5 5 0 01-10 0q0-3 5-11z', '#7fd4f2')}`,
  creatine: () => `${rounded(64, 40, 66, 104, 10, INK, rim)}${rounded(60, 24, 74, 20, 4, MID, rim)}${rounded(96, 8, 28, 18, 5, INK, rim)}
    ${rounded(64, 74, 66, 40, 0, SKIN)}${shape('M102 78L86 97H97L92 112 110 91H99z', '#ffd9a0')}
    ${line('M72 50V68M72 120V134', RIM, 3)}
    ${shape('M140 112a23 19 0 0046 0z', MID, rim)}${line('M182 112L196 96', RIM, 6)}${shape('M142 112Q150 94 164 100Q178 94 184 112z', '#f3ead9')}
    <g fill="#f3ead9"><circle cx="154" cy="84" r="2.5"/><circle cx="170" cy="78" r="1.8"/><circle cx="178" cy="90" r="2"/></g>`,
  legs: () => `${shape('M62 14H106L112 72Q130 92 168 100Q188 106 188 122V128H46V104Q56 92 58 70z', INK, rim)}
    ${shape('M46 128H188V136Q186 143 174 143H58Q46 143 46 134z', '#f3ead9')}${shape('M58 70Q80 90 76 128H46V104Q56 92 58 70z', MID)}
    ${shape('M60 14H108L109 34H61z', SKIN, rim)}${line('M96 66L118 60M101 78L125 72M110 88L134 84', '#f3ead9', 4)}
    ${shape('M112 100L104 124M130 102L122 125', 'none', `stroke="${RIM}" stroke-width="6" stroke-linecap="butt"`)}${line('M8 96h28M14 114h22M6 132h30', RIM, 2.5)}`,
  // Nackter Fuß von innen, das Gewölbe deutlich vom Boden gehoben.
  feet: () => `${shape('M20 137H192L202 150H10z', MID, rim)}
    ${shape('M64 8H102C102 40 100 60 110 74C126 92 150 100 172 108C192 114 196 134 180 136H146C132 134 130 104 110 104C92 104 92 134 76 136H62C44 136 40 116 54 98C68 80 68 46 64 8z', SKIN, rim)}
    ${shape('M64 8H78C82 50 82 84 66 104C58 114 56 126 62 136C44 136 40 116 54 98C68 80 68 46 64 8z', MID)}
    ${line('M80 132C92 130 94 108 110 108C128 108 130 130 144 132', RIM, 5)}${line('M166 118q14 2 18 10M150 136v-8', MID, 3)}
    <circle cx="82" cy="84" r="6" fill="none" stroke="${MID}" stroke-width="3"/>
    ${line('M111 134V118M103 125l8-9 8 9M8 96h28M14 114h22M6 72h30', RIM, 3.5)}`,
  // Einbeinstand mit ausgebreiteten Armen auf einem durchhängenden Seil.
  balance: () => `${rounded(6, 112, 12, 36, 3, INK, rim)}${rounded(182, 112, 12, 36, 3, INK, rim)}
    ${line('M14 118Q100 146 186 118', '#f3ead9', 4)}
    ${limb('M100 86L98 110 100 129', 13)}${limb('M100 86L132 94 122 118', 12)}
    ${limb('M100 86L100 56', 22)}
    ${limb('M93 56L66 56 40 42', 8)}${limb('M107 56L134 56 160 42', 8)}
    ${shape('M90 128H108L112 135H90z', '#f3ead9', rim)}
    <circle cx="100" cy="35" r="12" fill="${SKIN}" ${rim}/>${shape('M87 38Q85 20 100 21Q115 20 113 38Q108 27 99 27Q90 29 87 38z', INK, rim)}
    ${line('M30 66q-9 12 0 24M170 66q9 12 0 24M58 18l8 10M142 18l-8 10', RIM, 2.5)}`,
  // Profil: blass der vorgeschobene Kopf, davor der aufgerichtete mit Lot über der Schulter.
  posture: () => `<g fill="none" stroke="#f3ead9" stroke-width="2" stroke-dasharray="4 5" opacity=".6"><circle cx="148" cy="66" r="23"/><path d="M110 98L136 84"/></g>
    ${shape('M58 150C58 118 70 98 90 92H112C130 100 136 124 134 150z', INK, rim)}
    ${limb('M100 94L100 62', 17)}
    <circle cx="102" cy="44" r="24" fill="${SKIN}" ${rim}/>${shape('M124 40L134 52 123 54z', SKIN)}
    ${shape('M78 52Q70 18 102 17Q128 17 127 38Q114 30 104 33Q102 48 90 50L86 66z', INK, rim)}
    ${line('M112 44h7', INK, 2.5)}${line('M100 6V142', RIM, 2)}<ellipse cx="100" cy="46" rx="4.5" ry="7" fill="${SKIN}" ${rim}/>
    <circle cx="100" cy="112" r="5" fill="${RIM}"/>
    ${line('M184 32H146M156 22l-10 10 10 10M24 118V84M14 94l10-10 10 10', RIM, 4)}`,
  // Rücken im Profil: blass das Hohlkreuz mit gekipptem Becken, davor die aufgerichtete Wirbelsäule.
  lordosis: () => `<path d="M92 14C70 34 74 52 92 68C112 84 108 98 92 110" fill="none" stroke="#f3ead9" stroke-width="3" stroke-dasharray="4 6" opacity=".55"/>
    ${shape('M76 8C62 28 62 52 70 72C76 90 62 104 62 122C62 138 72 146 78 150H136C140 132 138 116 134 100C130 82 140 62 138 44C136 28 128 14 116 8z', INK, rim)}
    ${[18, 33, 48, 63, 78, 93].map((y, i) => `<rect x="${[86, 82, 81, 84, 89, 90][i]}" y="${y}" width="20" height="11" rx="4" fill="#f3ead9" ${rim}/>`).join('')}
    ${shape('M80 110Q100 102 122 110Q128 126 112 134Q104 142 96 134Q78 130 80 110z', '#f3ead9', rim)}
    ${line('M160 128V88M150 98l10-10 10 10M36 88v40M26 118l10 10 10-10', RIM, 4)}`,
  star: () => `<circle cx="100" cy="75" r="62" fill="none" stroke="#f3ead9" stroke-width="1.6" opacity=".4" stroke-dasharray="4 7"/>
    ${shape('M100 22L115 58 154 61 124 86 134 124 100 103 66 124 76 86 46 61 85 58z', INK, rim)}
    ${shape('M100 46L108 66 130 68 113 82 118 104 100 92 82 104 87 82 70 68 92 66z', RIM)}`,
};

const EXTRA = { star: '#a8520f', omega: '#c47a10', d3: '#b89a1c', b12: '#b02a44', iron: '#43627d', endurance: '#07909c', mobility: '#c2417a', meditate: '#6a4fc4', read: '#3f8f4f', yoga: '#8a3fb0', steps: '#2f9e6a', feet: '#2b6fc4', water: '#1f8fb8', balance: '#4553c4', posture: '#8c8a1e', lordosis: '#b5473a', creatine: '#c8641a', legs: '#12a594' };
const YOGA = /yoga/i;
const TRACTUS = /tractus|läuferknie/i;
const FEET = /plattfu(ß|ss)|fu(ß|ss)gewölbe|fu(ß|ss)training/i;
const STRETCH = /mobil|dehn|stretch/i;
const BALANCE = /balance|gleichgewicht/i;
const POSTURE = /(?<!\p{L})(kopf|körper|sitz)?haltung|nackentraining/iu; // nicht "Buchhaltung"
const LORDOSIS = /hohlkreuz|beckenkipp/i;
/** Für welche Quests gibt es eine Trainingsauswahl? */
export const trainingOf = (q) => (YOGA.test(q.name) ? 'yoga' : TRACTUS.test(q.name) ? 'tractus' : FEET.test(q.name) ? 'feet'
  : BALANCE.test(q.name) ? 'balance' : POSTURE.test(q.name) ? 'posture' : LORDOSIS.test(q.name) ? 'lordosis' : STRETCH.test(q.name) ? 'mobility' : null);
const kindOf = (q) => (q.art ? q.art : YOGA.test(q.name) ? 'yoga'
  : TRACTUS.test(q.name) ? 'legs' // Laufschuh, sonst hinge das Bild an der ID
  : FEET.test(q.name) ? 'feet'
  : BALANCE.test(q.name) ? 'balance'
  : POSTURE.test(q.name) ? 'posture'
  : LORDOSIS.test(q.name) ? 'lordosis'
  : /schritt/i.test(q.name) || q.unit?.trim().toLowerCase() === 'schritte' ? 'steps'
  : STRETCH.test(q.name) ? 'mobility'
  : /medit|achtsam/i.test(q.name) ? 'meditate'
  : /(?<!\p{L})(lesen|buch|bücher)(?!\p{L})/iu.test(q.name) ? 'read'
  : /kreatin|creatin|protein|supplement/i.test(q.name) ? 'creatine'
  : q.supplement && /(?<!\p{L})eisen/iu.test(q.name) ? 'iron' // nicht "reisen" oder "Eisen stemmen"
  : /ausdauer|cardio|kardio|(?<!\p{L})(jogg|radfahr)|(?<!\p{L})(lauf|laufen|lauftraining|dauerlauf)(?!\p{L})/iu.test(q.name) ? 'endurance'
  : /omega/i.test(q.name) ? 'omega'
  : /b12/i.test(q.name) ? 'b12'
  : /d3|vitamin/i.test(q.name) ? 'd3'
  : /wasser|trink/i.test(q.name) || q.unit === 'l' ? 'water'
  : 'star');

let drawn = 0;
export function questArt(quest) {
  const kind = kindOf(quest);
  const id = `q-${++drawn}`;
  return bg(360, 190, `${sky(id, 360, 190, '.66', '.36', EXTRA[kind])}<circle cx="238" cy="66" r="62" fill="#ffc178" opacity=".2"/>
    ${city(360, 190, 70, 40 + kind.length)}${speedlines(360, 190, 14, 23)}${sparks(360, 190, 20, 45)}`)
    + svg('200 150', DETAILS[kind](), 'xMaxYMid meet', 'fg');
}

// Liniensymbole in einheitlichem Stil, die Farbe kommt aus der Klasse.
const ICONS = {
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 01-12 0c0-2 1-4 2-5 0 2 1 3 2 3-1-4 0-7 2-9z',
  dumbbell: 'M7 6v12M4 9v6M17 6v12M20 9v6M7 12h10',
  user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-5 4-7 8-7s8 2 8 7',
  plus: 'M12 5v14M5 12h14',
  users: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21v-1a6 6 0 0112 0v1M16 3.5a4 4 0 010 7.5M18 14a6 6 0 014 6v1',
};

export const icon = (name) =>
  `<svg class="i-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name]}"/></svg>`;
