import { render, setChips, toNumber, xpBar } from './app.js';
import { bannerArt } from './art.js';
import { fig, keyByName, loadPlans, person, setText } from './catalog.js';
import { fitnessSection } from './fitness.js';
import { $, api, art, ask, attempt, h, niceDay, num, once, SHORT_DATE, shiftDay, toDate, today, toast } from './ui.js';

const RANGES = [[30, '1 Mon.'], [91, '3 Mon.'], [365, '1 Jahr'], [0, 'Alles']]; // Tage, 0 = alles
const range = { weight: null, lift: null }; // null: 3 Monate, oder alles, wenn dort nichts liegt
let tab = 'over';
let selected = null;
let mode = null; // 'weight' | 'reps'; null: je nach Übung
let typed = { kg: '', date: null }; // übersteht ein Neuzeichnen; date null = heute
let weightsShown = 5;
let recordsShown = 5;

const kgText = (kg) => kg.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const since = (all, days) => (days ? all.filter((w) => w.date > shiftDay(today(), -days)) : all);
const daysOf = (key, all) => range[key] ?? (since(all, 91).length ? 91 : 0);
const gapDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);

const rangePills = (key, days) => h('div', { class: 'row filters', role: 'group', 'aria-label': 'Zeitraum' }, RANGES.map(([value, label]) =>
  h('button', { class: 'pill', 'data-key': `range-${key}${value}`, 'aria-pressed': String(days === value), onclick: () => { range[key] = value; render(); } }, label)));

/** Linie über die Zeit. Antippen oder Pfeiltasten wählen einen Wert; gaps: ab 28 Tagen Pause reißt die Linie. */
function chart(points, { label, text = (p) => num(p.value), least = 0, gaps = false }) {
  const [W, H, L, R, T, B] = [340, 180, 42, 12, 12, 24];
  const values = points.map((p) => p.value);
  let [min, max] = [Math.min(...values), Math.max(...values)];
  // Körpergewicht: kleine Tagesschwankungen nicht zu Bergen aufblasen.
  if (max - min < least) [min, max] = [(min + max) / 2 - least / 2, (min + max) / 2 + least / 2];
  // Achse auf runde Werte: Schrittweite 1, 2, 2,5 oder 5 mal Zehnerpotenz.
  const raw = (max - min || 10) / 3;
  const unit = 10 ** Math.floor(Math.log10(raw));
  const step = unit * [1, 2, 2.5, 5, 10].find((f) => f * unit >= raw);
  [min, max] = [Math.floor(min / step) * step, Math.ceil(max / step) * step];
  if (min === max) [min, max] = [Math.max(0, min - step), max + step];
  const times = points.map((p) => toDate(p.date).getTime());
  const single = points.length === 1;
  const x = (t) => (single ? (L + W - R) / 2 : L + ((t - times[0]) * (W - L - R)) / (times.at(-1) - times[0]));
  const y = (v) => T + ((max - v) * (H - T - B)) / (max - min);
  const el = (tag, attrs, content) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'slider', tabindex: 0, 'aria-label': label, 'aria-valuemin': 1, 'aria-valuemax': points.length });
  for (let i = 0; i <= Math.round((max - min) / step); i++) {
    const v = min + i * step;
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }),
      el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, num(v)));
  }
  const months = [];
  for (const d = new Date(times[0]), end = times.at(-1); ;) {
    d.setMonth(d.getMonth() + 1, 1);
    if (d > end) break;
    months.push(new Date(d));
  }
  if (months.length > 1) {
    const every = Math.ceil(months.length / 6);
    months.filter((_, i) => i % every === 0).forEach((d) => svg.append(el('text', { x: x(d.getTime()), y: H - 6, 'text-anchor': 'middle' }, d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''))));
  } else {
    svg.append(el('text', { x: L, y: H - 6 }, niceDay(points[0].date, SHORT_DATE)));
    if (!single) svg.append(el('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, niceDay(points.at(-1).date, SHORT_DATE)));
  }
  const path = points.map((p, i) => {
    const at = `${x(times[i])} ${y(p.value)}`;
    return !i || (gaps && gapDays(points[i - 1].date, p.date) >= 28) ? `M${at}L${at}` : `L${at}`;
  }).join('');
  svg.append(el('path', { d: path, class: 'line' }));
  if (points.length <= 40) points.forEach((p, i) => svg.append(el('circle', { cx: x(times[i]), cy: y(p.value), r: 3, class: 'dot' })));
  const cursor = el('line', { y1: T, y2: H - B, class: 'cursor' });
  const mark = el('circle', { r: 6 });
  svg.append(cursor, mark);

  const value = h('strong', {});
  const date = h('span', { class: 'hint' });
  let at;
  const pick = (i) => {
    at = Math.max(0, Math.min(points.length - 1, i));
    const p = points[at];
    value.textContent = text(p);
    date.textContent = niceDay(p.date, SHORT_DATE);
    for (const [node, name] of [[cursor, 'x1'], [cursor, 'x2'], [mark, 'cx']]) node.setAttribute(name, x(times[at]));
    mark.setAttribute('cy', y(p.value));
    svg.setAttribute('aria-valuenow', at + 1);
    svg.setAttribute('aria-valuetext', `${date.textContent}: ${value.textContent}`);
  };
  const point = (e) => {
    const box = svg.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * W;
    pick(times.reduce((best, t, i) => (Math.abs(x(t) - px) < Math.abs(x(times[best]) - px) ? i : best), 0));
  };
  svg.addEventListener('pointerdown', point);
  svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' || e.buttons) point(e); });
  svg.addEventListener('keydown', (e) => {
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: points.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(to);
  });
  pick(points.length - 1);
  return [h('p', { class: 'now spread' }, value, date), svg];
}

const saveWeight = once(async (all) => {
  const kg = toNumber(typed.kg);
  const date = typed.date ?? today();
  if (!(kg >= 20 && kg <= 400)) return toast('Trag dein Gewicht in kg ein, zwischen 20 und 400.', true);
  if (!date || date > today()) return toast('Wähle ein Datum, das nicht in der Zukunft liegt.', true);
  if (!(await attempt(() => api('/api/weights', 'PUT', { date, today: today(), kg })))) return;
  typed = { kg: '', date: null };
  toast(all.some((w) => w.date === date) ? `Wert vom ${niceDay(date, SHORT_DATE)} ersetzt.` : 'Eingetragen.');
  await render();
});

async function removeWeight({ date, kg }, i) {
  if (!(await ask('Eintrag löschen?', `${kgText(kg)} kg vom ${niceDay(date, SHORT_DATE)} werden gelöscht.`))) return;
  if (!(await attempt(() => api(`/api/weights/${date}`, 'DELETE')))) return;
  await render();
  // Der Löschen-Knopf ist weg: der nachgerückte, sonst der davor, sonst das Eingabefeld.
  ($(`[data-key="wx${i}"]`) || $(`[data-key="wx${i - 1}"]`) || $('[data-key="wkg"]'))?.focus();
}

const more = (key, rest, show) => rest > 0 && h('button', { class: 'btn ghost wide', 'data-key': key, onclick: () => { show(); render(); } }, `Mehr anzeigen (noch ${rest})`);
const listHead = (title) => h('div', { class: 'row spread listhead' }, h('h2', { class: 'label' }, title), h('span', { class: 'hint' }, 'neueste zuerst'));

function weightBlock(all) {
  const field = (label, props, key) => h('label', {}, h('span', { class: 'mono' }, label),
    h('input', { ...props, 'data-key': `w${key}`, oninput: (e) => { typed[key] = e.target.value; } }));
  const days = daysOf('weight', all);
  const points = since(all, days).map((w) => ({ date: w.date, value: w.kg }));
  const diff = points.length > 1 ? Math.round((points.at(-1).value - points[0].value) * 10) / 10 : null;
  const newest = all.toReversed();
  return [
    h('section', { class: 'card' },
      h('h2', {}, 'Körpergewicht'),
      !all.length ? h('p', { class: 'hint' }, 'Trag deinen ersten Wert ein, dann wächst hier deine Kurve.') : [
        points.length ? chart(points, { label: 'Körpergewicht', text: (p) => `${kgText(p.value)} kg`, least: 4 }) : h('p', { class: 'hint' }, 'In diesem Zeitraum gibt es keinen Eintrag.'),
        diff !== null && h('p', { class: 'hint' }, `${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${kgText(Math.abs(diff))} kg seit ${niceDay(points[0].date, SHORT_DATE)}`),
        rangePills('weight', days),
      ]),
    h('form', { class: 'card weight', novalidate: true, onsubmit: (e) => { e.preventDefault(); saveWeight(all); } },
      field('Gewicht (kg)', { value: typed.kg, inputmode: 'decimal', maxlength: 6, autocomplete: 'off' }, 'kg'),
      field('Datum', { type: 'date', value: typed.date ?? today(), min: '2000-01-01', max: today() }, 'date'),
      h('button', { class: 'btn', 'data-key': 'wsave' }, 'Eintragen')),
    all.length > 0 && [
      listHead('Einträge'),
      h('ul', { class: 'card entries' }, newest.slice(0, weightsShown).map((w, i) => h('li', {},
        h('span', {}, niceDay(w.date, SHORT_DATE)), h('strong', {}, `${kgText(w.kg)} kg`),
        h('button', { class: 'x', 'data-key': `wx${i}`, 'aria-label': `Eintrag vom ${niceDay(w.date, SHORT_DATE)} löschen`, onclick: () => removeWeight(w, i) }, '×')))),
      more('wmore', newest.length - weightsShown, () => { weightsShown += 20; }),
    ],
  ];
}

function liftBlock(history) {
  const names = Object.keys(history).sort((a, b) => a.localeCompare(b, 'de'));
  if (!names.length) return h('div', { class: 'empty' }, h('h2', {}, 'Noch keine Daten'), h('p', {}, 'Speichere ein Krafttraining, dann siehst du hier deine Kurve.'));
  if (!names.includes(selected)) selected = names[0];
  const { kind, points } = history[selected];
  const weighted = kind === 'kg';
  const fixed = weighted && points.every((p) => p.value === points[0].value);
  const show = weighted ? mode ?? (fixed ? 'reps' : 'weight') : 'reps';
  const days = daysOf('lift', points);
  const unit = selected.endsWith('(Sekunden)') || kind === 'seconds' ? 'seconds' : 'reps';
  const shown = since(points, days).map((p) => ({
    date: p.date, value: weighted && show === 'weight' ? p.value : p.reps,
    text: setText({ weight: weighted ? p.value : 0, reps: p.reps }, unit),
  }));
  return h('section', { class: 'card lift' },
    h('div', { class: 'row pickex' },
      fig(keyByName(selected.replace(/ \((Sekunden|Wdh\.)\)$/, '')), person()),
      h('select', { 'aria-label': 'Übung', 'data-key': 'exercise', onchange: (e) => { selected = e.target.value; mode = null; render(); } },
        names.map((n) => h('option', { value: n, selected: n === selected }, n)))),
    weighted && h('div', { class: 'row filters', role: 'group', 'aria-label': 'Wert' }, [['weight', 'Gewicht'], ['reps', 'Wiederholungen']].map(([key, label]) =>
      h('button', { class: 'pill', 'data-key': `mode-${key}`, 'aria-pressed': String(show === key), onclick: () => { mode = key; render(); } }, label))),
    shown.length ? chart(shown, { label: `${selected}, ${show === 'weight' ? 'Gewicht in kg' : unit === 'seconds' ? 'Sekunden' : 'Wiederholungen'}`, text: (p) => p.text, gaps: true })
      : h('p', { class: 'hint' }, 'In diesem Zeitraum gibt es keinen Eintrag.'),
    rangePills('lift', days),
    fixed && show === 'reps' && h('p', { class: 'hint' }, `Dein Gewicht blieb bei ${num(points[0].value)} kg. Darum zeigen wir zuerst die Wiederholungen.`));
}

const recordBlock = (records) => [
  listHead('Bestleistungen'),
  records.length
    ? h('ul', { class: 'records' }, records.slice(0, recordsShown).map((r) => h('li', {},
      h('span', { class: 'gold', 'aria-hidden': 'true' }, '★'),
      h('span', {}, h('strong', {}, r.name), h('span', { class: 'mono' }, niceDay(r.date, SHORT_DATE))),
      h('b', {}, setText(r, r.unit)))))
    : h('p', { class: 'hint' }, 'Noch keine Bestleistungen.'),
  more('rmore', records.length - recordsShown, () => { recordsShown += 20; }),
];

function showTab(key) {
  tab = key;
  for (const el of $('#view').querySelectorAll('.col')) el.classList.toggle('sel', el.dataset.tab === key);
  for (const el of $('#view').querySelectorAll('[data-show]')) el.setAttribute('aria-pressed', String(el.dataset.show === key));
}

export async function showProgress() {
  const [data] = await Promise.all([api(`/api/progress?today=${today()}`), loadPlans()]);
  setChips(data);
  const { level, stats, records, history, fitness, milestones } = data;
  const block = (on, name, ...children) => h('div', { class: `col ${name}${tab === on ? ' sel' : ''}`, 'data-tab': on }, ...children);
  const stat = (value, label) => h('li', {}, h('strong', {}, value), h('span', { class: 'hint' }, label));
  const months = fitness?.history.length > 1 && [h('h3', {}, 'Verlauf über die Monate'),
    chart(fitness.history, { label: 'Fitnessprofil über die Monate' })];

  return [h('div', { class: 'prog' },
    h('div', { class: 'city' },
      art(bannerArt(person())),
      block('over', 'level', h('section', { class: 'plaque card' },
        h('div', { class: 'row spread' },
          h('div', { class: 'levelbox' }, h('strong', {}, String(level.level)), h('span', { class: 'mono' }, 'Level')),
          h('div', { class: 'xptotal' }, h('strong', {}, num(level.xp)), h('span', { class: 'mono' }, 'XP gesamt'))),
        xpBar(level.into, level.need, 'XP bis zum nächsten Level', 28),
        h('p', { class: 'hint center' }, `${num(level.need - level.into)} XP bis Level ${level.level + 1}`))),
      block('over', 'values', h('ul', { class: 'stats' },
        stat(num(stats.strength), 'Sätze'),
        stat(num(stats.discipline), 'Quests'),
        stat(`${num(stats.consistency)} ${stats.consistency === 1 ? 'Tag' : 'Tage'}`, 'längste Streak')))),
    h('div', { class: 'mid' },
      h('h1', {}, 'FORTSCHRITT'),
      h('div', { class: 'switcher' }, h('div', { class: 'row', role: 'group', 'aria-label': 'Bereich' }, [['over', 'Überblick'], ['body', 'Körper'], ['lifts', 'Übungen']].map(([key, label]) =>
        h('button', { class: 'pill', 'data-key': `tab-${key}`, 'data-show': key, 'aria-pressed': String(tab === key), onclick: () => showTab(key) }, label)))),
      block('body', 'bodyweight', weightBlock(data.weights)),
      block('lifts', 'lifts', liftBlock(history))),
    h('div', { class: 'aside' },
      block('over', 'profile', fitnessSection(fitness, data.quiz, months)),
      block('over', 'miles',
        h('h2', { class: 'label' }, 'Meilensteine'),
        h('ul', { class: 'card miles-list' }, milestones.map((m) => h('li', { class: m.done ? 'done' : '' },
          h('span', { 'aria-hidden': 'true' }, m.done ? '✓' : '›'),
          h('strong', {}, m.name, m.done && h('span', { class: 'sr' }, ' erreicht')),
          h('span', { class: 'hint' }, m.done ? niceDay(m.date, SHORT_DATE) : m.left))))),
      block('lifts', 'bests', recordBlock(records))))];
}
