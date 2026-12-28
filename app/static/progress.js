import { account, render, setChips, toNumber, xpBar } from './app.js';
import { backdropArt, icon } from './art.js';
import { bestText, P, PERSON, person } from './catalog.js';
import { fitnessSection } from './fitness.js';
import { detachDraft } from './training.js';
import { api, art, ask, attempt, h, niceDay, num, once, SHORT_DATE, shiftDay, signalSession, toDate, today, toast } from './ui.js';

let selected = null;

const UNITS = { kg: ['kg', 'Höchstes Gewicht'], reps: ['Wdh.', 'Meiste Wiederholungen'], seconds: ['s', 'Längste Zeit'], weight: ['kg', 'Körpergewicht'] };

function chart({ kind, points }, name) {
  const [unitText, title] = UNITS[kind];
  const [W, H, L, R, T, B] = [340, 180, 42, 12, 12, 24];
  const weights = points.map((p) => p.value);
  let [min, max] = [Math.min(...weights), Math.max(...weights)];
  // Körpergewicht: kleine Tagesschwankungen nicht zu Bergen aufblasen.
  if (kind === 'weight' && max - min < 4) [min, max] = [(min + max) / 2 - 2, (min + max) / 2 + 2];
  // Achse auf runde Werte: Schrittweite 1, 2, 2,5 oder 5 mal Zehnerpotenz.
  const raw = (max - min || 10) / 3;
  const unit = 10 ** Math.floor(Math.log10(raw));
  const step = unit * [1, 2, 2.5, 5, 10].find((f) => f * unit >= raw);
  [min, max] = [Math.floor(min / step) * step, Math.ceil(max / step) * step];
  if (min === max) [min, max] = [Math.max(0, min - step), max + step];
  const days = points.map((p) => toDate(p.date).getTime());
  const x = (i) => (points.length === 1 ? (L + W - R) / 2 : L + ((days[i] - days[0]) * (W - L - R)) / (days.at(-1) - days[0]));
  const y = (v) => T + ((max - v) * (H - T - B)) / (max - min);
  const el = (tag, attrs, text) => {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const dayText = (date) => niceDay(date, kind === 'weight' ? SHORT_DATE : undefined);
  const valueText = (v) => `${num(v)} ${unitText}`;
  // Körpergewicht hat schnell hunderte Werte: nur zusammenfassen.
  const spoken = kind === 'weight'
    ? `${dayText(points[0].date)} bis ${dayText(points.at(-1).date)}, erster Wert ${valueText(weights[0])}, letzter ${valueText(weights.at(-1))}, kleinster ${valueText(Math.min(...weights))}, größter ${valueText(Math.max(...weights))}`
    : points.map((p) => `${dayText(p.date)} ${valueText(p.value)}`).join(', ');
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${[title, name].filter(Boolean).join(' ')}: ${spoken}` });
  for (let i = 0; i <= Math.round((max - min) / step); i++) {
    const v = min + i * step;
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }),
      el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, num(v)));
  }
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  svg.append(el('polygon', { points: `${x(0)},${H - B} ${line} ${x(points.length - 1)},${H - B}`, class: 'area' }), el('polyline', { points: line, class: 'line' }));
  points.forEach((p, i) => {
    const dot = el('circle', { cx: x(i), cy: y(p.value), r: points.length > 100 ? 0 : points.length > 40 ? 1.5 : 3.5 });
    dot.append(el('title', {}, `${dayText(p.date)}: ${valueText(p.value)}`));
    svg.append(dot);
  });
  svg.append(el('text', { x: L, y: H - 6 }, niceDay(points[0].date, SHORT_DATE)));
  if (points.length > 1) svg.append(el('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, niceDay(points.at(-1).date, SHORT_DATE)));
  return svg;
}

const RANGES = [[30, '1 Monat'], [91, '3 Monate'], [365, '1 Jahr'], [0, 'Alles']]; // Tage, 0 = alles
let range = null; // null: 3 Monate, oder alles, wenn dort nichts liegt
let typed = { kg: '', date: null }; // übersteht ein Neuzeichnen; date null = heute
let listOpen = false;

const kgText = (kg) => kg.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const since = (all, days) => (days ? all.filter((w) => w.date > shiftDay(today(), -days)) : all);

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

async function removeWeight({ date, kg }) {
  if (!(await ask('Eintrag löschen?', `${kgText(kg)} kg vom ${niceDay(date, SHORT_DATE)} werden gelöscht.`))) return;
  if (!(await attempt(() => api(`/api/weights/${date}`, 'DELETE')))) return;
  await render();
  // Der Löschen-Knopf ist weg: zurück zur Liste, nach dem letzten Eintrag zum Eingabefeld.
  (document.querySelector('[data-key="weights"]') || document.querySelector('[data-key="wkg"]'))?.focus();
}

async function disconnect() {
  if (!(await ask('Withings trennen?', 'Deine Gewichte und Schritte bleiben erhalten. Den Zugriff kannst du zusätzlich in deinem Withings-Konto entziehen.', 'Trennen'))) return;
  if (!(await attempt(() => api('/api/withings', 'DELETE')))) return;
  await render();
  document.querySelector('[data-key="withings"]')?.focus();
}

function withingsBlock(link) {
  if (!link) return null;
  const connect = (text, key) => h('a', { class: 'btn ghost', href: link.url, 'data-key': key }, text);
  const about = h('p', { class: 'hint' }, 'Gewicht und Schritte kommen von selbst, die Schritte landen in Quests mit der Einheit „Schritte“. Die Waage zählt keine Schritte. Dafür brauchst du eine Withings-Uhr oder du verknüpfst in der Withings-App die Schrittzählung deines Handys (Apple Health, Health Connect oder Samsung Health).');
  if (!link.connected) {
    return h('div', { class: 'withings' },
      about,
      connect('Mit Withings verbinden', 'withings'));
  }
  const last = link.synced
    ? `Letzter Abruf ${new Date(link.synced * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
    : 'Noch kein Abruf';
  return h('div', { class: 'withings' },
    h('p', { class: 'hint' }, `Withings verbunden · ${last}`),
    link.failed && h('p', { class: 'error' }, 'Der letzte Abruf hat nicht geklappt, wir versuchen es weiter. Bleibt es dabei, verbinde neu.'),
    about,
    !link.activity && h('p', { class: 'notice' }, 'Für die Schritte braucht Withings einmal deine neue Erlaubnis.'),
    h('div', { class: 'row' },
      (link.failed || !link.activity) && connect('Neu verbinden', 'wreconnect'),
      h('button', { class: 'btn ghost', 'data-key': 'withings', onclick: disconnect }, 'Trennen')));
}

function weightSection(all, link) {
  const field = (label, props, key) => h('label', {}, h('span', { class: 'mono' }, label),
    h('input', { ...props, 'data-key': `w${key}`, oninput: (e) => { typed[key] = e.target.value; } }));
  const days = range ?? (since(all, 91).length ? 91 : 0);
  const points = since(all, days).map((w) => ({ date: w.date, value: w.kg }));
  const last = all.at(-1);
  const diff = points.length > 1 ? Math.round((points.at(-1).value - points[0].value) * 10) / 10 : null;
  return [
    h('h2', { class: 'label' }, 'Körpergewicht'),
    h('section', { class: 'card weight' },
      h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); saveWeight(all); } },
        field('Gewicht (kg)', { value: typed.kg, inputmode: 'decimal', maxlength: 6, autocomplete: 'off' }, 'kg'),
        field('Datum', { type: 'date', value: typed.date ?? today(), min: '2000-01-01', max: today() }, 'date'),
        h('button', { class: 'btn', 'data-key': 'wsave' }, 'Eintragen')),
      !last ? h('p', { class: 'hint' }, 'Trag deinen ersten Wert ein, dann wächst hier deine Kurve.') : [
        h('p', { class: 'now' }, h('strong', {}, `${kgText(last.kg)} kg`), h('span', { class: 'mono' }, `Stand ${niceDay(last.date, SHORT_DATE)}`)),
        h('div', { class: 'row planfilter', role: 'group', 'aria-label': 'Zeitraum' }, RANGES.map(([value, label]) =>
          h('button', { class: 'pill', 'data-key': `range${value}`, 'aria-pressed': String(days === value), onclick: () => { range = value; render(); } }, label))),
        diff !== null && h('p', { class: 'hint' }, `Veränderung im Zeitraum: ${diff > 0 ? '+' : diff < 0 ? '−' : '±'}${kgText(Math.abs(diff))} kg`),
        points.length ? chart({ kind: 'weight', points }, '') : h('p', { class: 'hint' }, 'In diesem Zeitraum gibt es keinen Eintrag.'),
        h('details', { open: listOpen, ontoggle: (e) => { listOpen = e.target.open; } },
          h('summary', { 'data-key': 'weights' }, `Einträge (${all.length})`),
          h('ul', {}, all.toReversed().map((w) => h('li', {},
            h('span', {}, niceDay(w.date, SHORT_DATE)), h('strong', {}, `${kgText(w.kg)} kg`),
            h('button', { class: 'x', 'aria-label': `Eintrag vom ${niceDay(w.date, SHORT_DATE)} löschen`, onclick: () => removeWeight(w) }, '×'))))),
      ],
      withingsBlock(link)),
  ];
}

async function importFile(event) {
  const input = event.target;
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  await attempt(async () => {
    let backup;
    try {
      if (file.size > 10_000_000) throw new Error();
      backup = JSON.parse(await file.text());
    } catch {
      throw new Error('Das ist keine gültige Iron-Arc-Backup-Datei.');
    }
    if (!(await ask('Backup importieren?', `„${file.name}“ ersetzt ALLE Daten deines Kontos.${backup?.weights ? '' : ' Dein Körpergewicht bleibt erhalten, die Datei enthält keins.'}`, 'Ersetzen'))) return;
    await api(`/api/import?today=${today()}`, 'POST', backup);
    detachDraft();
    toast('Backup importiert.');
    await render();
  });
}

async function logout() {
  if (!(await attempt(() => api('/api/logout', 'POST')))) return;
  signalSession();
  history.replaceState(null, '', location.pathname);
  location.reload();
}

export async function showProgress() {
  const data = await api(`/api/progress?today=${today()}`);
  setChips(data);
  const { level, stats, records, history } = data;
  const names = Object.keys(history).sort((a, b) => a.localeCompare(b, 'de'));
  if (!names.includes(selected)) selected = names[0];

  const stat = (name, label, value, hint) => h('li', {},
    art(icon(name), 'ico'),
    h('span', {}, h('span', { class: 'label' }, label), h('span', { class: 'hint' }, hint)),
    h('strong', {}, num(value)));

  return [
    h('h1', {}, 'Dein Rating'),
    h('section', { class: 'plaque card' },
      h('div', { class: 'row spread' },
        h('div', { class: 'levelbox' }, h('strong', {}, String(level.level)), h('span', { class: 'mono' }, 'Level')),
        h('div', { class: 'xptotal' }, h('strong', {}, num(level.xp)), h('span', { class: 'mono' }, 'XP gesamt'))),
      xpBar(level.into, level.need, 'XP bis zum nächsten Level', 28),
      h('p', { class: 'mono center' }, `${level.need - level.into} XP bis Level ${level.level + 1}`)),
    ...fitnessSection(data.fitness, data.quiz),
    h('div', { class: 'statwrap' }, art(backdropArt(person()), 'art backdrop'),
      h('ul', { class: 'stats' },
        stat('dumbbell', 'Stärke', stats.strength, 'Sätze'),
        stat('lock', 'Disziplin', stats.discipline, 'erledigte Quests'),
        stat('flame', 'Konstanz', stats.consistency, 'längste Streak in Tagen'))),
    ...weightSection(data.weights, data.withings),
    h('h2', { class: 'label' }, 'Verlauf je Übung'),
    names.length
      ? h('section', { class: 'card' },
        h('select', { 'aria-label': 'Übung', 'data-key': 'exercise', onchange: (e) => { selected = e.target.value; render(); } },
          names.map((n) => h('option', { value: n, selected: n === selected }, n))),
        chart(history[selected], selected),
        h('p', { class: 'hint' }, `${UNITS[history[selected].kind][1]} pro Trainingstag in ${UNITS[history[selected].kind][0]}`))
      : h('div', { class: 'empty' }, h('h2', {}, 'Noch keine Daten'), h('p', {}, 'Speichere ein Krafttraining, dann siehst du hier deine Kurve.')),
    h('h2', { class: 'label' }, 'Bestleistungen'),
    records.length
      ? h('ul', { class: 'records' }, records.map((r) => h('li', {},
        h('span', { class: 'gold', 'aria-hidden': 'true' }, '★'),
        h('span', {}, h('strong', {}, r.name), h('span', { class: 'mono' }, r.weight > 0 ? `${niceDay(r.date, SHORT_DATE)} · ${r.reps} ${r.unit === 'seconds' ? 's' : 'Wdh.'}` : niceDay(r.date, SHORT_DATE))),
        h('b', {}, bestText(r)))))
      : h('p', { class: 'hint' }, 'Noch keine Bestleistungen.'),
    h('h2', { class: 'label' }, 'Backup'),
    h('section', { class: 'card' },
      h('p', { class: 'hint' }, 'Deine Daten als JSON-Datei sichern oder wiederherstellen.'),
      h('div', { class: 'row' },
        h('a', { class: 'btn', href: '/api/export', download: `iron-arc-${today()}.json` }, 'Exportieren'),
        h('label', { class: 'btn ghost file' }, 'Importieren', h('input', { type: 'file', accept: '.json,application/json', onchange: importFile })))),
    h('h2', { class: 'label' }, 'Konto'),
    h('section', { class: 'card' },
      h('div', { class: 'row spread' },
        h('p', {}, 'Angemeldet als ', h('strong', {}, account.name)),
        h('button', { class: 'btn ghost', 'data-key': 'logout', onclick: logout }, 'Abmelden')),
      h('p', { class: 'hint' }, `Figur: ${PERSON[P.person] ?? 'noch nicht festgelegt'}`)),
  ];
}
