// Monatskalender zum Springen auf einen Tag von „Heute“.
import { api, attempt, h, modal, niceDay, shiftDay, today } from './ui.js';

export async function openCalendar(selected, pick) {
  const now = today();
  const body = h('div', {});
  let asked = 0;
  let dialog;

  async function show(month, focus) {
    const mine = ++asked;
    const data = await api(`/api/month?month=${month}&today=${now}`);
    if (mine !== asked) return;
    const first = `${month}-01`;
    const title = niceDay(first, { month: 'long', year: 'numeric' });
    const trainings = Object.values(data.workouts).reduce((a, b) => a + b, 0);
    const days = [];
    for (let d = first; d.startsWith(month); d = shiftDay(d, 1)) days.push(d);
    const turn = (key, label, to, disabled) => h('button', {
      class: 'square', 'data-key': key, 'aria-label': label, disabled, onclick: () => attempt(() => show(to.slice(0, 7), key)),
    }, key === 'prevmonth' ? '‹' : '›');
    body.replaceChildren(
      h('div', { class: 'row spread' },
        turn('prevmonth', 'Vorheriger Monat', shiftDay(first, -1), month <= '2000-01'),
        h('div', { class: 'center', 'aria-live': 'polite' }, h('h2', {}, title), h('p', { class: 'mono' }, `${trainings} ${trainings === 1 ? 'Training' : 'Trainings'}`)),
        turn('nextmonth', 'Nächster Monat', shiftDay(first, 32), month >= now.slice(0, 7))),
      h('div', { class: 'month' },
        ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'].map((d) => h('span', { class: 'mono', 'aria-hidden': 'true' }, d)),
        days.map((d, i) => {
          const trained = d in data.workouts;
          const full = data.full.includes(d);
          const button = h('button', {
            class: [trained && 'trained', full && 'full', d === selected && 'picked'].filter(Boolean).join(' '),
            disabled: d > now, autofocus: d === selected, 'aria-current': d === selected ? 'date' : null,
            'aria-label': [niceDay(d, { day: 'numeric', month: 'long' }), trained && 'Training', full && 'alle Quests erledigt'].filter(Boolean).join(', '),
            onclick: () => { dialog.close(); pick(d); },
          }, String(i + 1));
          if (!i) button.style.gridColumnStart = String(((new Date(`${d}T12:00`).getDay() + 6) % 7) + 1);
          return button;
        })));
    dialog?.setAttribute('aria-label', title);
    if (focus) {
      const button = body.querySelector(`[data-key="${focus}"]`);
      (button.disabled ? body.querySelector('button:not(:disabled)') : button).focus();
    }
  }

  await show(selected.slice(0, 7));
  dialog = modal('sheet calendar', body,
    h('p', { class: 'row key' }, h('i', { class: 'trained' }), 'Training', h('i', { class: 'full' }), 'Alle Quests erledigt'),
    h('div', { class: 'row end' },
      h('button', { class: 'btn ghost', onclick: () => dialog.close() }, 'Schließen'),
      h('button', { class: 'btn', onclick: () => { dialog.close(); pick(now); } }, 'Zu heute')));
}
