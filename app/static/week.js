// Oben auf der Trainingsseite: heutiges Training, die Woche und die eigenen Pläne.
import { render } from './app.js';
import { bannerArt } from './art.js';
import { isGentle, loadPlans, P, person } from './catalog.js';
import { startDay } from './guided.js';
import { dayButtons, go, newPlan, onPlansPage, planItem, startButtons, TYPES } from './plans.js';
import { api, art, h, modal, niceDay, once, shiftDay, toast, today, weekStart } from './ui.js';

const DAYS = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag'];
const short = (i) => DAYS[i].slice(0, 2);
/** Vorschlag je Trainingstage pro Woche. */
const SPREAD = [[], [0], [0, 3], [0, 2, 4], [0, 1, 3, 4], [0, 1, 2, 3, 4], [0, 1, 2, 3, 4, 5], [0, 1, 2, 3, 4, 5, 6]];
const DAY_MONTH = { day: '2-digit', month: '2-digit' };

const planOf = (key) => P.plans.find((p) => p.key === key);
const weekdayOf = (date) => (new Date(`${date}T12:00`).getDay() + 6) % 7;
/** Trennstellen selbst setzen: nicht jeder Browser trennt Deutsch. */
const soft = (name) => name.replace('wirbelsäule', '\u00adwirbel\u00adsäule');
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

/** Heldenkarte: das Training, das jetzt dran ist. Hat als einzige den Hauptknopf der Seite. */
function hero(all) {
  const now = today();
  const todays = all.filter((o) => o.date === now);
  const open = todays.filter(isOpen);
  const next = all.find((o) => o.date > now && isOpen(o));
  const active = planOf(P.active);

  const card = (badges, title, info, ...actions) => h('section', { class: 'banner hero-card' },
    h('div', { class: 'scene' }, art(bannerArt(person())),
      h('div', { class: 'badges' }, badges.filter(Boolean).map((b) => h('span', { class: 'badge' }, b))),
      h('h2', { class: 'bigtitle' }, soft(title))),
    h('div', { class: 'bannerbody' }, info, actions));
  const line = (...parts) => h('p', { class: 'mono' }, parts.filter(Boolean).join(' · '));
  const facts = (plan, key) => {
    const day = plan.days.find((d) => d.key === key);
    return line(plan.name, `${day.exercises.length} ${day.exercises.length === 1 ? 'Übung' : 'Übungen'}`, day.minutes && `ca. ${day.minutes} Min.`);
  };
  if (open.length) {
    const main = pickNow(open, nowTime());
    return card(['Heute', main.time], main.name, facts(main.plan, main.day),
      h('div', { class: 'heroactions' }, startButtons(main.plan, main.day, '▶ Training starten', ' wide', 'start')),
      open.length > 1 && h('div', { class: 'row' }, h('span', { class: 'mono' }, 'Auch heute'), open.filter((o) => o !== main).map((o) =>
        h('button', { class: 'pill', 'data-key': `also-${o.plan.key}-${o.day}`, onclick: () => startDay(o.plan, o.day) }, [o.time, o.name].filter(Boolean).join(' ')))));
  }
  // Nur sanfte Termine ersetzen keinen Wochenplan für den aktiven Plan.
  const unplanned = active && !isGentle(active) && P.schedule.every((s) => isGentle(planOf(s.plan)));
  if (P.schedule.length && !unplanned) {
    const done = todays.some((o) => o.done);
    return card(['Heute'], done ? 'Heute erledigt ✓' : 'Heute ist Ruhetag',
      next && line(`Als Nächstes: ${when(next)}`, next.name),
      next && h('button', { class: 'btn ghost wide', 'data-key': 'start', onclick: () => startDay(next.plan, next.day) },
        done ? 'Vorziehen' : `▶ ${next.name} vorziehen`));
  }
  if (active) {
    const day = active.days.find((d) => d.key === P.state[active.key].next);
    return card(['Als Nächstes'], day.name, facts(active, day.key),
      h('div', { class: 'heroactions' }, startButtons(active, day.key, `▶ ${day.name} starten`, ' wide', 'start')),
      dayButtons(active, day.key),
      h('div', { class: 'ask-week' }, h('p', { class: 'hint' }, 'An welchen Tagen trainierst du?'),
        h('div', { class: 'row' },
          h('button', { class: 'pill', 'data-key': 'planweek', onclick: () => planSheet(active) }, 'Woche planen'),
          h('button', { class: 'pill', 'data-key': 'plandetail', onclick: () => go({ name: 'detail', key: active.key }) }, 'Übungen ansehen'))));
  }
  return card([], 'Wähle einen Plan', h('p', { class: 'hint' }, 'Nimm einen fertigen oder bau deinen eigenen. Dann planst du deine Woche.'),
    h('button', { class: 'btn wide', 'data-key': 'plans', onclick: () => go({ name: 'list' }) }, 'Pläne ansehen'));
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
    await (onPlansPage() ? go(null) : render()); // auf der Trainingsseite nicht nach oben springen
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
  const group = (label, plans) => plans.length && h('optgroup', { label }, plans.map((p) => option(p.key, p.name)));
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

function planning() {
  const own = P.plans.filter((p) => p.own);
  return [
    h('h2', { class: 'label' }, 'Training planen'),
    h('p', { class: 'hint planhint' }, 'Bau eigene Trainingspläne oder nimm einen fertigen und plane ihn in deine Woche.'),
    own.length ? h('ul', { class: 'planlist' }, own.map(planItem)) : null,
    h('button', { class: 'btn ghost wide', 'data-key': 'newplan', onclick: newPlan }, '+ Eigenen Plan anlegen'),
    h('button', { class: 'btn ghost wide', 'data-key': 'plans-all', onclick: () => go({ name: 'list' }) }, 'Fertige Pläne ansehen'),
  ].filter(Boolean); // replaceChildren schriebe sonst „null“ hin
}

export function weekSections() {
  const all = P.week.map((o) => ({ ...o, plan: planOf(o.plan) }));
  return [hero(all), ...week(all), ...planning()];
}
