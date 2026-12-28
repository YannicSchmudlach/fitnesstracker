// Monatskalender zum Springen auf einen Tag von „Heute“.
import { icon } from './art.js';
import { api, art, attempt, h, modal, niceDay, shiftDay, today } from './ui.js';

const WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const monthName = (month) => niceDay(`${month}-01`, { month: 'long', year: 'numeric' });
/** Zeichen: Hantel = Training, Haken = alle Quests. */
const marks = (trained, full) => h('span', { class: 'marks', 'aria-hidden': 'true' }, trained && art(icon('dumbbell'), 'ico'), full && '✓');

export async function openCalendar(selected, pick) {
  const now = today();
  const body = h('div', {});
  let asked = 0;
  let first = null; // erster Monat mit Einträgen
  let counts = {}; // Trainings je Monat
  let dialog;
  // Ausgeblendet statt entfernt: der Dialog behält seine Höhe.
  const legend = h('p', { class: 'row key' }, h('i', { class: 'counts' }), 'Tag zählt', marks(true), 'Training', marks(false, true), 'alle Quests');
  const trainingCount = (n) => `${n} ${n === 1 ? 'Training' : 'Trainings'}`;

  const focusOn = (key) => {
    const button = body.querySelector(`[data-key="${key}"]`);
    if (button) (button.disabled ? body.querySelector('button:not(:disabled)') : button).focus();
  };

  async function show(month, focus) {
    const mine = ++asked;
    const data = await api(`/api/month?month=${month}&today=${now}`);
    if (mine !== asked) return;
    first = data.first.slice(0, 7);
    counts = data.months;
    legend.style.visibility = '';
    const start = `${month}-01`;
    const title = monthName(month);
    const trainings = Object.values(data.workouts).reduce((a, b) => a + b, 0);
    const days = [];
    for (let d = start; d.startsWith(month); d = shiftDay(d, 1)) days.push(d);
    const offset = (new Date(`${start}T12:00`).getDay() + 6) % 7;
    const turn = (key, label, to, disabled) => h('button', {
      class: 'square', 'data-key': key, 'aria-label': label, disabled, onclick: () => attempt(() => show(to.slice(0, 7), key)),
    }, key === 'prevmonth' ? '‹' : '›');
    body.replaceChildren(
      h('div', { class: 'row spread monthhead' },
        turn('prevmonth', 'Vorheriger Monat', shiftDay(start, -1), month <= '2000-01'),
        h('div', { class: 'center', 'aria-live': 'polite' },
          h('h2', {}, h('button', { 'data-key': 'months', 'aria-label': `${title}: Monat wählen`, onclick: () => months(month) },
            title, h('span', { 'aria-hidden': 'true' }, ' ▾'))),
          h('p', { class: 'mono' }, trainingCount(trainings))),
        turn('nextmonth', 'Nächster Monat', shiftDay(start, 32), month >= now.slice(0, 7))),
      h('div', { class: 'month' },
        WEEKDAYS.map((d) => h('span', { class: 'mono', 'aria-hidden': 'true' }, d)),
        Array.from({ length: offset }, () => h('span')),
        days.map((d, i) => {
          const trained = d in data.workouts;
          const full = data.full.includes(d);
          return h('button', {
            class: [(trained || full) && 'counts', d === selected && 'picked', d === now && 'now'].filter(Boolean).join(' '),
            disabled: d > now, autofocus: d === selected, 'aria-current': d === selected ? 'date' : null,
            'aria-label': [niceDay(d, { day: 'numeric', month: 'long' }), trained && 'Training', full && 'alle Quests erledigt'].filter(Boolean).join(', '),
            onclick: () => { dialog.close(); pick(d); },
          }, String(i + 1), marks(trained, full));
        }),
        // Immer sechs Wochen: die Pfeile bleiben beim Blättern an ihrem Platz.
        Array.from({ length: 42 - offset - days.length }, () => h('span'))));
    dialog?.setAttribute('aria-label', title);
    if (focus) focusOn(focus);
  }

  /** Monatswahl, neueste zuerst, vom ersten Eintrag bis heute. */
  function months(shown) {
    const list = [];
    const oldest = [first, shown].sort()[0];
    for (let month = now.slice(0, 7); month >= oldest; month = shiftDay(`${month}-01`, -1).slice(0, 7)) list.push(month);
    body.replaceChildren(
      h('h2', { class: 'center' }, 'Monat wählen'),
      h('div', { class: 'months' }, list.map((month) => h('button', {
        class: 'pill', 'data-key': `m-${month}`, 'aria-pressed': String(month === shown), onclick: () => attempt(() => show(month, 'months')),
        'aria-label': `${monthName(month)}, ${trainingCount(counts[month] ?? 0)}`,
      }, `${monthName(month)} · ${counts[month] ?? 0}`))));
    legend.style.visibility = 'hidden';
    focusOn(`m-${shown}`);
  }

  await show(selected.slice(0, 7));
  dialog = modal('sheet calendar', body, legend,
    h('div', { class: 'row end' },
      h('button', { class: 'btn ghost', onclick: () => dialog.close() }, 'Schließen'),
      h('button', { class: 'btn', onclick: () => { dialog.close(); pick(now); } }, 'Zu heute')));
}
