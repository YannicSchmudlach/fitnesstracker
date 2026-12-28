// Übersicht der Trainingsseite (heutige Einheit, Woche), die Unterseite „Woche“ und die Trainingskarte auf „Heute“.
import { render } from './app.js';
import { bannerArt, icon } from './art.js';
import { fig, isGentle, loadPlans, P, person, targetText, volume } from './catalog.js';
import { duoStart, sideItems, startDay } from './guided.js';
import { go, onPlansPage, pageName, TYPES } from './plans.js';
import { draft, fromTemplate, repaint, showEntry, start } from './training.js';
import { api, art, h, modal, niceDay, num, once, shiftDay, soft, toast, today, weekStart } from './ui.js';

const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const short = (i) => DAYS[i].slice(0, 2);
/** Vorschlag je Trainingstage pro Woche. */
const SPREAD = [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
const DAY_MONTH = { day: '2-digit', month: '2-digit' };

const planOf = (key) => P.plans.find((p) => p.key === key);
const weekdayOf = (date) => (new Date(`${date}T12:00`).getDay() + 6) % 7;
const nowTime = () => new Date().toTimeString().slice(0, 5);
const when = (o) => `${DAYS[weekdayOf(o.date)]}${o.time ? ` ${o.time}` : ''}`;
const isOpen = (o) => o.slot && !o.done;
const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** Der Termin, dessen Uhrzeit „jetzt“ ("HH:MM") am nächsten liegt; ohne Uhrzeit nur, wenn keiner eine hat. */
function pickNow(list, now) {
  const timed = list.filter((o) => o.time);
  const gap = (o) => (o.time ? Math.abs(minutes(o.time) - minutes(now)) : 0);
  return (timed.length ? timed : list).toSorted((a, b) => gap(a) - gap(b))[0];
}
const same = (a, b) => a.weekday === b.weekday && a.plan === b.plan && a.day === b.day;

/** Speichert auf dem frischen Stand: ein anderes Gerät kann die Woche inzwischen geändert haben. */
async function saveWeek(change) {
  await loadPlans();
  const [body, message] = change(P.schedule);
  await api('/api/settings', 'PUT', body);
  toast(message);
}

const occurrences = () => P.week.map((o) => ({ ...o, plan: planOf(o.plan) }));

/** Was heute ansteht. Teilen sich die Trainingsseite und die Trainingskarte auf „Heute“. */
function situation(all) {
  const now = today();
  const todays = all.filter((o) => o.date === now);
  const active = planOf(P.active);
  // Nur sanfte Termine ersetzen keinen Wochenplan für den aktiven Plan.
  const unplanned = active && !isGentle(active) && P.schedule.every((s) => isGentle(planOf(s.plan)));
  return {
    open: todays.filter(isOpen), done: todays.find((o) => o.done), next: all.find((o) => o.date > now && isOpen(o)),
    planned: P.schedule.length > 0 && !unplanned, active,
  };
}

const count = (n) => `${n} ${n === 1 ? 'Übung' : 'Übungen'}`;

/** Trainingskarte auf „Heute“; für vergangene Tage nur, was trainiert wurde. */
export function todayCard(data, date) {
  const toTraining = () => { location.hash = 'training'; };
  if (date < today()) {
    return h('section', { class: 'card today-card pastline' }, art(icon('dumbbell'), 'ico'), data.workouts.length
      ? h('ul', {}, data.workouts.map((w) => h('li', {}, `✓ ${w.name} · ${w.sets} ${w.sets === 1 ? 'Satz' : 'Sätze'}`)))
      : [h('p', {}, 'Kein Training an diesem Tag'), h('button', {
        class: 'btn ghost', 'data-key': 'addpast',
        onclick: async () => { if (await start({ ...fromTemplate(), date })) toTraining(); },
      }, 'Nachtragen')]);
  }
  const card = (badge, title, ...rest) => h('section', { class: 'today-card tcard', 'aria-label': 'Training heute' },
    art(bannerArt(person())),
    h('div', {}, badge && h('span', { class: 'badge' }, badge), h('h2', {}, soft(title)), rest));
  const line = (text) => h('p', {}, text);
  const button = (label, onclick, style = '') => h('button', { class: `btn${style}`, 'data-key': 'start', onclick }, label);
  if (draft && !draft.id) {
    const filled = (e) => e?.sets.some((s) => s.reps.trim());
    const entered = draft.exercises.filter((e, i) => filled(e) || filled(draft.other?.[i])).length;
    return card('Läuft gerade', draft.name, draft.guided && line(`${entered} von ${count(draft.exercises.length)} eingetragen`),
      button('Fortsetzen', toTraining));
  }
  const { open, done, next, planned, active } = situation(occurrences());
  const startOrOpen = (plan, key) => (plan.for === 'duo'
    ? button('Öffnen', toTraining)
    : button('▶ Starten', async () => { if (await startDay(plan, key)) toTraining(); }));
  const facts = (plan, key) => {
    const day = plan.days.find((d) => d.key === key);
    return line([count(day.exercises.length), day.minutes && `ca. ${day.minutes} Min.`].filter(Boolean).join(' · '));
  };
  if (open.length) {
    const main = pickNow(open, nowTime());
    return card(['Heute', main.time].filter(Boolean).join(' · '), main.name, facts(main.plan, main.day), startOrOpen(main.plan, main.day),
      open.length > 1 && line(`+ ${open.length - 1} weiteres heute`));
  }
  const upcoming = next && line(`Als Nächstes: ${when(next)} · ${next.name}`);
  if (data.workouts.length || done) return card('', 'Heute erledigt\u00a0✓', line(done?.name ?? data.workouts.at(-1).name), upcoming);
  if (planned) return card('Heute', 'Ruhetag', upcoming, button('Zum Training', toTraining, ' ghost'));
  if (active) {
    const day = active.days.find((d) => d.key === P.state[active.key].next);
    return card('Als Nächstes', day.name, facts(active, day.key), startOrOpen(active, day.key));
  }
  return card('', 'Wähle einen Plan', button('Zum Training', toTraining));
}

let picked = null; // im Wochenfeld gewählter Termin {date, plan, day}
let place = null; // gewählter Ort; der gespeicherte Wochenplan ändert sich dadurch nicht
export const resetUnit = () => { picked = place = null; };

/** Die Einheit, die die Seite zeigt: von Hand gewählt, sonst was jetzt dran ist. */
function unit(all, workouts) {
  const now = today();
  const { open, done, next, planned, active } = situation(all);
  const weekday = (o) => DAYS[weekdayOf(o.date)];
  const of = (o, extra) => ({ plan: o.plan, day: o.day, date: o.date, ...extra });
  const due = (o) => of(o, { badge: ['Heute', o.time].filter(Boolean).join(' · '), label: '▶ Starten' });
  const chosen = picked && all.find((o) => isOpen(o) && o.date === picked.date && o.plan.key === picked.plan && o.day === picked.day);
  if (chosen) {
    return chosen.date === now ? due(chosen)
      : of(chosen, { badge: `${chosen.date > now ? 'Geplant für' : 'Offen seit'} ${weekday(chosen)}`, label: '▶ Heute starten' });
  }
  if (open.length) return due(pickNow(open, nowTime()));
  const own = active && { plan: active, day: P.state[active.key].next };
  const trained = done || workouts.some((w) => w.date === now);
  const already = { label: 'Schon heute trainieren', ghost: true };
  if (trained && (next || own)) {
    return { ...(next ? of(next) : own), after: next ? `Als Nächstes am ${weekday(next)}` : 'Als Nächstes', time: next?.time, ...already };
  }
  if (planned && next) return of(next, { badge: 'Heute ist Ruhetag', text: `Lust trotzdem? Dran wäre es ${weekday(next)}.`, label: '▶ Heute starten' });
  if (own) return { ...own, badge: 'Als Nächstes', label: '▶ Starten', ask: !P.schedule.some((s) => s.plan === active.key) };
  const plan = planOf(`${person() === 'f' ? 'frau' : 'mann'}-gym-ganzkoerper`);
  const suggestion = { plan, day: P.state[plan.key].next };
  return trained ? { ...suggestion, after: 'Als Nächstes', ...already } : { ...suggestion, badge: 'Vorschlag für dich', label: '▶ Starten', intro: true };
}

/** Allein oder mit Partnerfrage; bei Duo-Plänen ist zu zweit der Normalfall. */
const solo = (plan, key, step) => startDay(plan, key, null, undefined, step);
const pair = (plan, key, step) => duoStart(plan, (partner) => startDay(plan, key, partner, undefined, step));
const begin = (plan, key, step) => (plan.for === 'duo' ? pair : solo)(plan, key, step);

/** „Ganzkörper A“ → A, sonst der Anfang des Namens. */
const code = (name) => /\s(\S)$/.exec(name)?.[1] ?? name.charAt(0).toUpperCase() + name.slice(1, 4);

function weekRow(all, shown) {
  const now = today();
  const start = weekStart(now);
  return h('ul', { class: 'weekrow', 'aria-label': 'Diese Woche' }, DAYS.map((name, i) => {
    const date = shiftDay(start, i);
    const list = all.filter((o) => o.date === date);
    const open = list.filter(isOpen);
    const main = date === now && open.length ? pickNow(open, nowTime()) : open[0];
    const done = !main && list.some((o) => o.done);
    const mark = main ? code(main.name) : done ? '✓' : '–';
    const selected = !!main && shown.date === date;
    const cls = [date === now && 'today', selected && 'sel', done && 'ok', main && date < now && 'past'].filter(Boolean).join(' ');
    const content = [h('span', {}, short(i)), h('b', { class: mark.length > 1 ? 'long' : '' }, mark)];
    return h('li', {}, main
      ? h('button', {
        class: cls, 'data-key': `wd${i}`, 'aria-pressed': String(selected),
        'aria-label': [name, main.name, main.time, date === now && 'heute'].filter(Boolean).join(', '),
        onclick: () => { picked = { date, plan: main.plan.key, day: main.day }; repaint(`wd${i}`); },
      }, content)
      : h('span', { class: cls, role: 'img', 'aria-label': `${name}: ${done ? 'erledigt' : 'frei'}${date === now ? ', heute' : ''}` }, content));
  }));
}

/** „3 × 60 kg“ aus dem Vorschlag, ohne Vorwerte das Ziel. */
function rowValue(e) {
  const n = e.sets.length;
  const sets = e.t.tip?.sets;
  if (!sets) return targetText(n, e.t.reps, e.unit);
  const weight = Math.max(...sets.map((s) => s.weight));
  return `${n} × ${weight > 0 ? `${num(weight)} kg` : `${sets[0].reps}${e.unit === 'seconds' ? ' s' : ''}`}`;
}

/** Ein heute gespeichertes Training, führt zum Eintrag im Verlauf. */
function doneRow(w) {
  const sets = w.exercises.reduce((n, e) => n + e.sets.length, 0);
  const moved = Math.round(volume(w));
  return h('button', { class: 'card donerow', 'data-key': `done${w.id}`, onclick: () => showEntry(w.id) },
    h('span', { class: 'tick', 'aria-hidden': 'true' }, '✓'),
    h('span', {}, h('strong', {}, w.name),
      h('span', { class: 'hint' }, [`${sets} ${sets === 1 ? 'Satz' : 'Sätze'}`, moved > 0 && `${num(moved)} kg insgesamt`].filter(Boolean).join(' · '))),
    h('span', { 'aria-hidden': 'true' }, '›'));
}

/** „Lieber etwas anderes?“: ein Tipp startet sofort. */
function others(all, shown) {
  const { open, active } = situation(all);
  const who = person();
  const seen = new Set();
  const list = [];
  const id = (plan, key) => `${P.variants[plan.key]?.gym ?? plan.key}|${key}`;
  const add = (plan, key) => {
    if (seen.has(id(plan, key))) return;
    seen.add(id(plan, key));
    list.push([plan, plan.days.find((d) => d.key === key)]);
  };
  seen.add(id(shown.plan, shown.day));
  const next = (key) => { const plan = planOf(key); add(plan, P.state[key].next); };
  if (isGentle(shown.plan) && active && !isGentle(active)) next(active.key);
  for (const o of open) add(o.plan, o.day);
  for (const d of shown.plan.days.filter((d) => d.key !== shown.day).slice(0, 3)) add(shown.plan, d.key);
  next('alle-ueberall-mobility-ganzkoerper');
  next(P.core);
  const tile = (key, onclick, picture, title, sub) => h('li', {}, h('button', { class: 'card other', 'data-key': key, onclick },
    picture, h('span', {}, h('strong', {}, title), sub && h('span', { class: 'hint' }, sub)), h('span', { class: 'play', 'aria-hidden': 'true' }, '▶')));
  return h('ul', { class: 'others' }, list.map(([plan, d]) => {
    const x = d.exercises[0][who] ?? d.exercises[0];
    return tile(`other-${plan.key}-${d.key}`, () => begin(plan, d.key), fig(x.exercise ?? x.figure, who, 'thumb'), soft(d.name),
      [plan.type !== shown.plan.type && TYPES[plan.type], d.minutes && `${d.minutes} Min.`].filter(Boolean).join(' · '));
  }), tile('other-empty', async () => { if (await start(fromTemplate())) resetUnit(); },
    art(icon('plus'), 'swatch sw-new'), 'Leer starten'));
}

export function trainOverview(workouts, free) {
  const all = occurrences();
  const who = person();
  const shown = unit(all, workouts);
  const variants = P.variants[shown.plan.key];
  if (variants?.[place]) shown.plan = planOf(variants[place]);
  const { plan } = shown;
  const day = plan.days.find((d) => d.key === shown.day) ?? plan.days[0];
  const duo = plan.for === 'duo';
  const places = Object.entries({ gym: 'Gym', home: 'Zuhause', office: 'Büro' }).filter(([key]) => variants?.[key]);
  const slots = P.schedule.length;
  const ready = P.plans.filter((p) => !p.own).length;
  const link = (key, label, value, page) => h('li', {}, h('button', { 'data-key': key, onclick: () => go({ name: page }) },
    h('strong', {}, label), h('span', {}, `${value} ›`)));

  const starter = P.state[plan.key].starter;
  const todays = workouts.filter((w) => w.date === today()).toReversed();

  const card = h('section', { class: 'unit' },
    h('div', { class: 'unithead' },
      art(bannerArt(who)),
      h('span', { class: `badge${shown.after ? ' nextbadge' : ''}` }, shown.after ?? shown.badge),
      h('h1', {}, soft(day.name)),
      h('p', {}, shown.text || [count(day.exercises.length), day.minutes && `ca. ${day.minutes} Min.`, shown.time].filter(Boolean).join(' · ')),
      places.length > 1 && h('div', { class: 'places', role: 'group', 'aria-label': 'Ort' }, places.map(([key, label]) => h('button', {
        class: 'pill', 'data-key': `place-${key}`, 'aria-pressed': String(plan.place === key),
        onclick: () => { place = key; repaint(`place-${key}`); },
      }, label)))),
    h('ul', { class: 'unitlist', 'aria-label': 'Übungen' },
      starter && h('li', { class: 'startnote' }, h('strong', {}, 'Einstieg: '), '2 Wochen lang je Übung 1 Satz weniger.'),
      sideItems(plan, day, who, starter).map((e, k) => h('li', {},
        h('button', { 'data-key': `row${k}`, onclick: () => begin(plan, day.key, k) },
          fig(e.t.figure, who, 'thumb'), h('strong', {}, soft(e.name)), h('span', {}, rowValue(e)))))));

  const startbar = h('div', { class: 'startbar' },
    h('button', { class: `btn${shown.ghost ? ' ghost' : ''}`, 'data-key': 'start', onclick: () => begin(plan, day.key) },
      duo ? '▶ Zu zweit starten' : shown.label),
    h('button', { class: 'btn ghost', 'data-key': 'pair', onclick: () => (duo ? solo : pair)(plan, day.key) },
      art(icon('users'), 'ico'), duo ? 'Allein' : 'Zu zweit'));

  return h('div', { class: 'train' },
    h('div', { class: 'traintop' },
      !slots && h('div', { class: 'card noplan' }, h('p', {}, 'Noch keine festen Trainingstage'),
        h('button', { class: 'btn ghost', 'data-key': 'planweek', onclick: () => planSheet(plan) }, 'Woche planen')),
      shown.intro && h('p', { class: 'hint' }, 'Du brauchst keinen Plan, um loszulegen. Wähle den Ort und starte.'),
      all.some((o) => o.slot) && [h('h2', { class: 'label wide-only' }, 'Deine Woche'), weekRow(all, shown)],
      todays.length > 0 && [h('h2', { class: 'label' }, 'Heute erledigt'), todays.map(doneRow)],
      shown.after && h('h2', { class: 'label nextlabel' }, shown.after)),
    h('div', { class: 'lead' }, card,
      shown.ask && slots > 0 && h('button', { class: 'pill', 'data-key': 'planweek', onclick: () => planSheet(plan) }, 'Woche planen'),
      startbar),
    h('div', { class: 'side' },
      h('h2', { class: 'label' }, 'Lieber etwas anderes?'),
      others(all, { ...shown, day: day.key }),
      h('ul', { class: 'links' },
        link('history', 'Verlauf', `${workouts.length} ${workouts.length === 1 ? 'Training' : 'Trainings'}`, 'history'),
        link('week', slots ? 'Woche ändern' : 'Woche planen', slots ? `${slots} ${slots === 1 ? 'Termin' : 'Termine'}` : '', 'week'),
        link('plans', 'Pläne und eigene Trainings', `${ready} fertige`, 'list')),
      free));
}

function chip(o, now) {
  const doneOn = o.done_on && `am ${short(weekdayOf(o.done_on))}`;
  const label = [o.time && h('span', { class: 'mono' }, o.time), h('span', {}, soft(o.done ? `✓ ${o.name}` : o.name)), doneOn && h('span', { class: 'mono' }, doneOn)];
  const cls = `slot t-${o.plan?.type ?? 'own'}${o.done ? ' ok' : o.date < now ? ' past' : ''}`;
  if (!o.slot) return h('span', { class: cls }, label);
  return h('button', {
    class: cls, 'data-key': `slot-${o.date}-${o.slot.plan}-${o.slot.day}`,
    'aria-label': `${when(o)}: ${o.name}${o.done ? `, erledigt ${doneOn || ''}`.trimEnd() : ''}`, onclick: () => slotSheet(o.date, o),
  }, label);
}

function week(all) {
  const now = today();
  const start = weekStart(now);
  return [
    h('h2', { class: 'label' }, `Deine Woche · ${niceDay(start, DAY_MONTH)} – ${niceDay(shiftDay(start, 6), DAY_MONTH)}`),
    h('ul', { class: 'week' }, DAYS.map((name, i) => {
      const date = shiftDay(start, i);
      const list = all.filter((o) => o.date === date);
      return h('li', { class: date === now ? 'today' : '', 'aria-current': date === now ? 'date' : null },
        h('div', { class: 'daycol' }, h('strong', {}, short(i)), h('span', { class: 'mono' }, niceDay(date, DAY_MONTH))),
        h('div', { class: 'slots' }, list.length ? list.map((o) => chip(o, now)) : h('span', { class: 'mono rest' }, 'Ruhetag')),
        h('button', { class: 'square', 'data-key': `addslot${i}`, 'aria-label': `Training am ${name} eintragen`, onclick: () => slotSheet(date) }, '+'));
    })),
  ];
}

const field = (label, input) => h('label', {}, h('span', { class: 'mono' }, label), input);
const option = (value, label) => h('option', { value }, label);

/** Ein Sheet mit Formular; save schickt die Anfrage, Fehler stehen im Sheet. */
function sheet(title, fields, save, ...buttons) {
  const error = h('p', { class: 'error', role: 'alert' });
  const run = once(async (action) => {
    error.textContent = '';
    try {
      await action();
    } catch (e) {
      return (error.textContent = e.message);
    }
    dialog.close();
    // Von der Plan-Detailseite zurück zur Übersicht; „Woche“ und die Übersicht bleiben, wo sie sind.
    await (onPlansPage() && pageName() !== 'week' ? go(null) : render());
  });
  const close = () => dialog.close();
  const dialog = modal('sheet',
    h('form', { novalidate: true, onsubmit: (e) => { e.preventDefault(); run(save); } },
      h('h2', {}, title), fields.map((f) => (typeof f === 'function' ? f(run, close) : f)), error, buttons.map((b) => b(run, close)),
      h('div', { class: 'row end' },
        h('button', { type: 'button', class: 'btn ghost', onclick: () => dialog.close() }, 'Abbrechen'),
        h('button', { class: 'btn' }, 'Speichern'))));
  return dialog;
}

/** Ein Termin: ändern (o) oder neu am Wochentag von date. */
function slotSheet(date, o) {
  const weekday = h('select', {}, DAYS.map((d, i) => option(i, d)));
  weekday.value = String(o ? o.slot.weekday : weekdayOf(date));
  const time = h('input', { type: 'time', value: o?.slot.time ?? '' });
  const days = h('select', {});
  const dayField = field('Trainingstag', days);
  const select = h('select', { onchange: () => fill() });
  // Gleicher Name für ihn und sie: ohne Zusatz nicht zu unterscheiden.
  const named = (p) => (['m', 'f'].includes(p.for) && P.plans.some((q) => q !== p && q.name === p.name) ? `${p.name} (für ${p.for === 'm' ? 'ihn' : 'sie'})` : p.name);
  const group = (label, plans) => plans.length && h('optgroup', { label }, plans.map((p) => option(p.key, named(p))));
  const rest = P.plans.filter((p) => p.key !== P.active);
  select.append(...[
    group('Dein Plan', P.plans.filter((p) => p.key === P.active)),
    group('Eigene Pläne', rest.filter((p) => p.own)),
    ...Object.entries(TYPES).map(([type, label]) => group(label, rest.filter((p) => !p.own && p.type === type))),
  ].filter(Boolean));
  if (o) select.value = o.slot.plan;
  const fill = () => {
    const plan = planOf(select.value);
    days.replaceChildren(option('', 'Im Wechsel (immer der nächste)'), ...plan.days.map((d) => option(d.key, d.name)));
    days.value = o?.slot.plan === plan.key ? o.slot.day ?? '' : '';
    dayField.hidden = plan.days.length < 2 && !days.value;
  };
  fill();

  const others = (schedule) => schedule.filter((s) => !(o && same(s, o.slot)));
  const save = () => saveWeek((schedule) => [{
    schedule: [...others(schedule), { weekday: Number(weekday.value), time: time.value || null, plan: select.value, day: days.value || null }],
  }, 'Woche gespeichert.']);
  const start = o && !o.done && ((run, close) => h('button', {
    type: 'button', class: 'btn wide go', onclick: () => { close(); startDay(o.plan, o.day); },
  }, '▶ Starten'));
  const look = (run, close) => h('button', {
    type: 'button', class: 'btn ghost wide', onclick: () => { close(); go({ name: 'detail', key: select.value }); },
  }, 'Übungen ansehen');
  const remove = o && ((run) => h('button', {
    type: 'button', class: 'btn danger wide', onclick: () => run(() => saveWeek((schedule) => [{ schedule: others(schedule) }, 'Aus der Woche entfernt.'])),
  }, 'Entfernen'));

  sheet(o ? o.name : `Training am ${DAYS[weekdayOf(date)]}`, [
    start,
    !o && field('Plan', select),
    field('Wochentag', weekday), field('Uhrzeit (optional)', time), dayField,
  ], save, ...[look, remove].filter(Boolean));
}

/** „Woche planen“: an welchen Wochentagen läuft dieser Plan? Sanfte Pläne ändern nie den aktiven Plan. */
export function planSheet(plan) {
  const gentle = isGentle(plan);
  const normal = (s) => !isGentle(planOf(s.plan));
  const foreign = (slots) => slots.filter((s) => s.plan !== plan.key && normal(s));
  const own = P.schedule.filter((s) => s.plan === plan.key);
  const before = new Set(own.map((s) => s.weekday));
  const picked = new Set(own.length ? before : SPREAD[plan.days_per_week ?? plan.days.length]);
  const times = new Set(own.map((s) => s.time));
  const time = h('input', { type: 'time', value: times.size === 1 ? own[0].time ?? '' : '' });
  const shown = time.value;
  const fixed = () => picked.size === plan.days.length;
  const kept = () => own.length > 0 && picked.size === before.size && [...picked].every((d) => before.has(d));
  const sorted = () => [...picked].sort((a, b) => a - b);
  const preview = h('p', { class: 'hint', 'aria-live': 'polite' });
  const names = gentle ? [] : [...new Set(foreign(P.schedule).map((s) => planOf(s.plan).name))];
  const radio = (checked) => h('input', { type: 'radio', name: 'mode', checked, onchange: () => update() });
  const add = radio(true);
  const replace = radio(false);
  const choice = (input, text) => h('label', { class: 'choice' }, input, h('span', {}, text));
  const update = () => {
    const from = plan.days.findIndex((d) => d.key === P.state[plan.key].next);
    preview.textContent = !picked.size ? (names.length && add.checked ? 'Ohne Wochentage: keine Termine für diesen Plan.' : 'Ohne Wochentage: nur als dein Plan gemerkt, ohne Termine.')
      : kept() ? 'Bleibt wie eingetragen.'
        : fixed() ? `Jeder Tag hat sein festes Training: ${sorted().map((w, i) => `${short(w)} ${plan.days[i].name}`).join(' · ')}`
          : `Die Trainingstage wechseln sich ab, als Nächstes kommt immer der folgende: ${sorted().map((w, i) => `${short(w)} ${plan.days[(from + i) % plan.days.length].name}`).join(' · ')} …`;
  };
  const toggles = DAYS.map((name, i) => h('button', {
    type: 'button', class: 'pill', 'aria-label': name, 'aria-pressed': String(picked.has(i)),
    onclick: (e) => {
      if (!picked.delete(i)) picked.add(i);
      e.currentTarget.setAttribute('aria-pressed', String(picked.has(i)));
      update();
    },
  }, short(i)));
  update();

  const save = () => saveWeek((schedule) => {
    const current = schedule.filter((s) => s.plan === plan.key);
    // Gleiche Wochentage: Termine bleiben, nur eine geänderte Uhrzeit wird übernommen.
    const slots = kept() && current.length
      ? current.map((s) => (time.value === shown ? s : { ...s, time: time.value || null }))
      : sorted().map((weekday, i) => ({
        weekday,
        // Verschiedene Uhrzeiten bleiben, solange das Feld leer ist.
        time: time.value || (times.size > 1 ? current.find((s) => s.weekday === weekday)?.time ?? null : null),
        plan: plan.key,
        day: fixed() ? plan.days[i].key : null,
      }));
    const replacing = names.length > 0 && replace.checked;
    const activate = !gentle && (replacing || !foreign(schedule).length);
    const others = schedule.filter((s) => s.plan !== plan.key && !(replacing && normal(s)));
    return [
      { schedule: [...others, ...slots], ...(activate && { plan: plan.key }) },
      activate ? `„${plan.name}“ ist jetzt dein Plan.` : !gentle && slots.length ? `„${plan.name}“ steht jetzt auch in deiner Woche.` : 'Woche gespeichert.',
    ];
  });
  sheet('Woche planen', [
    h('p', { class: 'mono accent' }, plan.name),
    h('div', { class: 'row weekdays', role: 'group', 'aria-label': 'Wochentage' }, toggles),
    preview,
    field('Uhrzeit für alle (optional)', time),
    names.length > 0 && h('div', { role: 'radiogroup', 'aria-label': 'Bisherige Termine' },
      choice(add, 'Dazu eintragen'), choice(replace, `Bisherige ersetzen: ${names.join(', ')}`)),
  ].filter(Boolean), save);
}

export function weekPage() {
  const active = planOf(P.active);
  return [...week(occurrences()),
    active && h('button', { class: 'btn ghost wide', 'data-key': 'planweek', onclick: () => planSheet(active) }, 'Woche planen')];
}
