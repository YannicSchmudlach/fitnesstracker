import { render, setChips } from './app.js';
import { icon } from './art.js';
import { api, art, h, niceDay, num, shiftDay, today, weekStart } from './ui.js';

let span = 'week';

export async function showBoard() {
  const data = await api(`/api/leaderboard?today=${today()}`);
  const me = data.total.find((r) => r.me);
  setChips({ level: { level: me.level, xp: me.xp }, streak: me.streak });
  const rows = data[span];
  const mine = rows.find((r) => r.me);
  const monday = weekStart(today());
  const tab = (name, label) =>
    h('button', { class: 'pill', 'data-key': name, 'aria-pressed': String(span === name), onclick: () => { span = name; render(); } }, label);

  return [
    h('h1', {}, 'BESTENLISTE'),
    h('p', { class: 'slogan board-slogan' }, 'Wer levelt am härtesten?'),
    h('div', { class: 'row filters' }, tab('week', 'Diese Woche'), tab('total', 'Gesamt')),
    h('p', { class: 'mono' }, span === 'week' ? `${niceDay(monday)} – ${niceDay(shiftDay(monday, 6))}` : 'Alle XP seit dem Start'),
    h('section', { class: 'plaque card' },
      h('div', { class: 'row spread' },
        h('div', { class: 'levelbox' }, h('strong', {}, `#${mine.rank}`), h('span', { class: 'mono' }, 'Dein Platz')),
        h('div', { class: 'xptotal' }, h('strong', {}, num(mine.xp)), h('span', { class: 'mono' }, span === 'week' ? 'XP diese Woche' : 'XP gesamt')))),
    h('ol', { class: 'board' }, rows.map((r) => h('li', { class: r.me ? 'me' : '', 'aria-current': r.me ? 'true' : null },
      h('b', { class: `rank r${r.rank}` }, String(r.rank)),
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, [...r.name][0].toUpperCase()),
      h('span', { class: 'who' },
        h('span', { class: 'row' }, h('strong', {}, r.name, r.me ? ' (du)' : ''),
          h('span', { class: 'streak mono', role: 'img', 'aria-label': `Streak ${r.streak}`, title: 'Streak in Tagen' }, art(icon('flame'), 'ico'), String(r.streak))),
        h('span', { class: 'mono' }, `LVL ${r.level}`)),
      h('span', { class: 'score' }, h('strong', {}, num(r.xp)), h('span', { class: 'mono' }, 'XP'))))),
    rows.length === 1 && h('div', { class: 'empty' }, h('h2', {}, 'Noch keine Konkurrenz'), h('p', {}, 'Sobald sich noch jemand registriert, seht ihr hier, wer vorne liegt.')),
  ].filter(Boolean);
}
