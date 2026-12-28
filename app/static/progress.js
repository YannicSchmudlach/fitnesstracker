import { account, render, setChips, xpBar } from './app.js';
import { backdropArt, icon } from './art.js';
import { bestText } from './catalog.js';
import { detachDraft } from './training.js';
import { api, art, ask, attempt, h, niceDay, num, SHORT_DATE, signalSession, toDate, today, toast } from './ui.js';

let selected = null;

const UNITS = { kg: ['kg', 'Höchstes Gewicht'], reps: ['Wdh.', 'Meiste Wiederholungen'], seconds: ['s', 'Längste Zeit'] };

function chart({ kind, points }, name) {
  const [unitText, title] = UNITS[kind];
  const [W, H, L, R, T, B] = [340, 180, 42, 12, 12, 24];
  const weights = points.map((p) => p.value);
  let [min, max] = [Math.min(...weights), Math.max(...weights)];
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
  const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img', 'aria-label': `${title} ${name}: ${points.map((p) => `${niceDay(p.date)} ${num(p.value)} ${unitText}`).join(', ')}` });
  for (let i = 0; i <= Math.round((max - min) / step); i++) {
    const v = min + i * step;
    svg.append(el('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }),
      el('text', { x: L - 6, y: y(v) + 4, 'text-anchor': 'end' }, num(v)));
  }
  const line = points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ');
  svg.append(el('polygon', { points: `${x(0)},${H - B} ${line} ${x(points.length - 1)},${H - B}`, class: 'area' }), el('polyline', { points: line, class: 'line' }));
  points.forEach((p, i) => {
    const dot = el('circle', { cx: x(i), cy: y(p.value), r: points.length > 40 ? 1.5 : 3.5 });
    dot.append(el('title', {}, `${niceDay(p.date)}: ${num(p.value)} ${unitText}`));
    svg.append(dot);
  });
  svg.append(el('text', { x: L, y: H - 6 }, niceDay(points[0].date, SHORT_DATE)));
  if (points.length > 1) svg.append(el('text', { x: W - R, y: H - 6, 'text-anchor': 'end' }, niceDay(points.at(-1).date, SHORT_DATE)));
  return svg;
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
    if (!(await ask('Backup importieren?', `„${file.name}“ ersetzt ALLE Daten deines Kontos.`, 'Ersetzen'))) return;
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
    h('div', { class: 'statwrap' }, art(backdropArt(), 'art backdrop'),
      h('ul', { class: 'stats' },
        stat('dumbbell', 'Stärke', stats.strength, 'Sätze'),
        stat('lock', 'Disziplin', stats.discipline, 'erledigte Quests'),
        stat('flame', 'Konstanz', stats.consistency, 'längste Streak in Tagen'))),
    h('h2', { class: 'label' }, 'Verlauf je Übung'),
    names.length
      ? h('section', { class: 'card' },
        h('select', { 'aria-label': 'Übung', 'data-key': 'exercise', onchange: (e) => { selected = e.target.value; render(); } },
          names.map((n) => h('option', { value: n, selected: n === selected }, n))),
        chart(history[selected], selected),
        h('p', { class: 'hint' }, `${UNITS[history[selected].kind][1]} pro Trainingstag in ${UNITS[history[selected].kind][0]}`))
      : h('div', { class: 'empty' }, h('h2', {}, 'Noch keine Daten'), h('p', {}, 'Speichere ein Training, dann siehst du hier deine Kurve.')),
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
    h('section', { class: 'card row spread' },
      h('p', {}, 'Angemeldet als ', h('strong', {}, account.name)),
      h('button', { class: 'btn ghost', 'data-key': 'logout', onclick: logout }, 'Abmelden')),
  ];
}
