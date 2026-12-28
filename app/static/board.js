import { render, setChips } from './app.js';
import { icon } from './art.js';
import { api, art, h, niceDay, num, shiftDay, today, weekStart } from './ui.js';

let span = 'week';

export async function showBoard() {
  const data = await api(`/api/leaderboard?today=${today()}`);
  const me = data.total.find((r) => r.me);
  setChips({ level: { level: me.level, xp: me.xp }, streak: me.streak });
  const rows = data[span];
  const monday = shiftDay(weekStart(today()), span === 'last' ? -7 : 0);
  const tab = (name, label) =>
    h('button', { class: 'pill', 'data-key': name, 'aria-pressed': String(span === name), onclick: () => { span = name; render(); } }, label);
  const day = (d) => niceDay(d, { weekday: 'short', day: '2-digit', month: '2-digit' });
  const winners = data.last.filter((r) => r.rank === 1 && r.xp > 0);
  const names = winners.map((r) => r.name);

  return [
    h('h1', {}, 'BESTENLISTE'),
    h('div', { class: 'row filters', role: 'group', 'aria-label': 'Zeitraum' }, tab('week', 'Diese Woche'), tab('last', 'Letzte Woche'), tab('total', 'Gesamt')),
    h('p', { class: 'hint' }, span === 'total' ? 'Alles seit der Anmeldung. Wer länger dabei ist, hat mehr gesammelt.' : `${day(monday)} bis ${day(shiftDay(monday, 6))}`),
    h('ol', { class: 'board' }, rows.map((r) => h('li', { class: r.me ? 'me' : '', 'aria-current': r.me ? 'true' : null },
      h('b', { class: `rank r${r.xp > 0 ? r.rank : 0}` }, r.xp > 0 ? String(r.rank) : '–'),
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, [...r.name][0].toUpperCase()),
      h('span', { class: 'who' },
        h('strong', {}, r.name, r.me ? ' (du)' : ''),
        h('span', { class: 'hint' }, `Level ${r.level} `,
          h('span', { class: 'flames', role: 'img', 'aria-label': `Streak ${r.streak}`, title: 'Streak in Tagen' }, art(icon('flame'), 'ico'), String(r.streak)))),
      h('span', { class: 'score' }, h('strong', {}, num(r.xp)), h('span', { class: 'mono' }, ' XP'))))),
    span === 'week' && winners.length > 0 && h('button', { class: 'card winner', 'data-key': 'winner', onclick: () => { span = 'last'; render(); } },
      h('span', {}, `Letzte Woche ${names.length > 1 ? 'gewannen' : 'gewann'} `,
        h('strong', {}, names.length > 1 ? `${names.slice(0, -1).join(', ')} und ${names.at(-1)}` : names[0]), ` mit ${num(winners[0].xp)} XP`),
      h('span', { 'aria-hidden': 'true' }, '›')),
    rows.length === 1 && h('div', { class: 'empty' }, h('h2', {}, 'Noch keine Konkurrenz'), h('p', {}, 'Sobald sich noch jemand registriert, seht ihr hier, wer vorne liegt.')),
  ].filter(Boolean);
}
