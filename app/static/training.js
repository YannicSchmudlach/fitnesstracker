import { render, setChips } from './app.js';
import { icon } from './art.js';
import { infoByName, loadPlans, P, person, setName, setText, unitByName, volume } from './catalog.js';
import { duoStart, fillWeights, guidedView, toDuo } from './guided.js';
import { levelUpShown, sparks } from './levelup.js';
import { detachPlanDraft, go, loadPlanDraft, pickExercise, plansPage, showPlansPage } from './plans.js';
import { trainOverview } from './week.js';
import { $, api, art, ask, attempt, h, modal, niceDay, num, once, SHORT_DATE, toDate, today, toast } from './ui.js';

const LEGACY_KEY = 'iron-arc-draft'; // Entwurf aus der Zeit ohne Konten
let storageKey;
const open = new Set();
let data = { workouts: [], templates: [] };
export let draft = null;

const isList = (list) => Array.isArray(list) && list.every((e) => typeof e?.name === 'string' && Array.isArray(e.sets)
  && e.sets.every((s) => typeof s?.weight === 'string' && typeof s.reps === 'string'));
const isDraft = (d) => typeof d?.name === 'string' && typeof d.date === 'string' && isList(d.exercises)
  && (!d.duo || (isList(d.other) && d.other.length === d.exercises.length))
  && (!d.guided || d.exercises.every((e) => e.t));

/** Jedes Konto hat seinen eigenen Entwurf. Den alten bekommt das Konto, das die Daten aus Version 1 übernommen hat. */
export function loadDraft(account) {
  storageKey = `${LEGACY_KEY}:${account.name.toLowerCase()}`;
  const legacy = account.first && localStorage.getItem(LEGACY_KEY);
  if (legacy) {
    if (!localStorage.getItem(storageKey)) localStorage.setItem(storageKey, legacy);
    localStorage.removeItem(LEGACY_KEY);
  }
  try {
    draft = JSON.parse(localStorage.getItem(storageKey));
  } catch { /* kaputter Entwurf: ohne weitermachen */ }
  if (!isDraft(draft)) draft = null;
  loadPlanDraft(account);
}

export const store = () => (draft ? localStorage.setItem(storageKey, JSON.stringify(draft)) : localStorage.removeItem(storageKey));
const emptySet = () => ({ weight: '', reps: '' });
export const emptySets = (n) => Array.from({ length: n }, emptySet);
const newExercise = (name = '', sets = 1) => ({ name, unit: unitByName(name), sets: emptySets(sets) });
const comma = (n) => String(n).replace('.', ',');
const setTotal = (w) => w.exercises.reduce((sum, e) => sum + e.sets.length, 0);

/** Nach einem Import gehören id und Schlüssel des Entwurfs nicht mehr zu den Daten. */
export function detachDraft() {
  detachPlanDraft();
  if (!draft) return;
  delete draft.id;
  delete draft.key;
  delete draft.quest;
  if (draft.plan?.startsWith('own-')) delete draft.plan;
  store();
}

export async function showTraining() {
  const [workouts, day] = await Promise.all([api('/api/workouts'), api(`/api/day?date=${today()}&today=${today()}`), loadPlans()]);
  data = workouts;
  setChips(day);
  return plansPage() ?? (draft ? draftView() : overview());
}

const draftView = () => (draft.guided ? guidedView() : editor());

/** Entwurf merken und nur lokal neu zeichnen: kein Warten auf die API. */
export function redraw(focus) {
  store();
  $('#view').replaceChildren(...draftView());
  if (focus) $(`[data-key="${focus}"]`)?.focus();
}

export async function start(next) {
  if (draft && !(await ask('Training verwerfen?', 'Du hast noch ein laufendes Training.', 'Verwerfen'))) return;
  draft = next;
  store();
  showPlansPage(null);
  await render();
  scrollTo(0, 0);
  return true;
}

export const fromTemplate = (t) => ({
  date: today(), name: t ? t.name : 'Training',
  exercises: t ? t.exercises.map((e) => newExercise(e.name, e.sets)) : [newExercise()],
});

function overview() {
  const tile = (template) => h('li', {},
    h('button', { class: 'tile', 'data-key': `t${template.id}`, onclick: () => start(fromTemplate(template)) },
      art(icon('dumbbell'), `swatch sw-${template.builtin ? template.id : 'own'}`),
      h('strong', {}, template.name),
      h('span', { class: 'mono' }, `${template.exercises.length} ${template.exercises.length === 1 ? 'Übung' : 'Übungen'}`)),
    !template.builtin && h('button', {
      class: 'x', 'aria-label': `Vorlage ${template.name} löschen`,
      onclick: async () => {
        if (!(await ask('Vorlage löschen?', `„${template.name}“ wird gelöscht. Gespeicherte Trainings bleiben.`))) return;
        await attempt(() => api(`/api/templates/${template.id}`, 'DELETE'));
        render();
      },
    }, '×'));

  return [trainOverview(data.workouts,
    h('details', { class: 'card free', open: open.has('free'), ontoggle: (e) => (e.target.open ? open.add('free') : open.delete('free')) },
      h('summary', { 'data-key': 'free' }, 'Freies Training'),
      h('ul', { class: 'tiles' }, data.templates.map(tile))))];
}

/** Die Übersicht ohne Netz neu zeichnen (anderer Tag, anderer Ort), ohne nach oben zu springen. */
export function repaint(focus) {
  $('#view').replaceChildren(...overview());
  $(`[data-key="${focus}"]`)?.focus({ preventScroll: true });
}

const monthOf = (w) => w.date.slice(0, 7);
const opened = new Map(); // Monat -> auf/zu; ohne Eintrag ist nur der neueste offen
const full = new Set(); // Monate, die alle Trainings zeigen
const monthName = (month, options = { month: 'long', year: 'numeric' }) => niceDay(`${month}-01`, options);
const kg = (list) => Math.round(list.reduce((sum, w) => sum + volume(w), 0));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** Säulen der letzten 14 Monate seit dem ersten Training; antippen öffnet den Monat. */
function monthBars(groups) {
  const now = today().slice(0, 7);
  const months = [];
  const d = toDate(`${now}-01`);
  for (let i = 0; i < 14; i++, d.setMonth(d.getMonth() - 1)) months.unshift(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  const first = monthOf(data.workouts.at(-1));
  const shown = months.filter((m) => m >= first);
  const max = Math.max(1, ...shown.map((m) => groups.get(m)?.length ?? 0));
  return h('section', { class: 'card bars' },
    h('div', { class: 'row spread' }, h('h2', {}, 'Trainings pro Monat'), h('span', { class: 'hint' }, 'antippen springt hin')),
    h('div', { class: 'barrow' }, shown.map((m, i) => {
      const n = groups.get(m)?.length ?? 0;
      return h('button', {
        class: m === now ? 'now' : '', 'data-key': `bar${m}`, disabled: !n, 'aria-label': `${monthName(m)}: ${count(n, 'Training', 'Trainings')}`,
        onclick: () => {
          const el = $(`#m${m}`);
          el.open = true;
          opened.set(m, true);
          el.scrollIntoView({ block: 'start' });
          el.querySelector('summary').focus({ preventScroll: true });
        },
      }, h('span', {}, String(n)), h('i', { style: `height:${Math.round((n / max) * 56)}px` }),
      h('b', {}, monthName(m, { month: 'narrow' })), h('small', {}, !i || m.endsWith('-01') ? m.slice(0, 4) : '\u00a0'));
    })));
}

export function historyList() {
  if (!data.workouts.length) return [h('div', { class: 'empty' }, h('h2', {}, 'Noch kein Training'), h('p', {}, 'Dein erstes gespeichertes Workout bringt dir mindestens 50 XP.'))];
  const groups = new Map(); // neueste zuerst, wie die Liste
  for (const w of data.workouts) groups.set(monthOf(w), [...(groups.get(monthOf(w)) ?? []), w]);
  const months = [...groups.keys()];
  return [
    h('p', { class: 'hint since' }, h('strong', {}, count(data.workouts.length, 'Training', 'Trainings')), ` seit ${monthName(monthOf(data.workouts.at(-1)))}`),
    monthBars(groups),
    ...months.flatMap((month, i) => {
      const list = groups.get(month);
      const moved = kg(list);
      const records = list.reduce((n, w) => n + w.records.length, 0);
      const shown = full.has(month) ? list : list.slice(0, 4);
      const older = groups.get(months[i + 1])?.[0];
      const pause = older ? Math.round((toDate(list.at(-1).date) - toDate(older.date)) / 86400000) : 0;
      return [
        h('details', { class: 'card hmonth', id: `m${month}`, open: opened.get(month) ?? i === 0, ontoggle: (e) => opened.set(month, e.target.open) },
          h('summary', { 'data-key': `m${month}` },
            h('span', {}, h('h2', {}, monthName(month)),
              h('span', { class: 'hint' }, [count(list.length, 'Training', 'Trainings'), moved > 0 && `${num(moved)} kg bewegt`, records > 0 && count(records, 'Rekord', 'Rekorde')].filter(Boolean).map((t) => t.replaceAll(' ', '\u00a0')).join(' · ')))),
          h('ul', {}, shown.map(historyItem)),
          shown.length < list.length && h('button', {
            class: 'textlink', 'data-key': `more${month}`,
            onclick: () => {
              full.add(month);
              $('#view').replaceChildren(...plansPage());
              $(`[data-key="w${list[4].id}"]`)?.focus();
            },
          }, `${list.length - 4} weitere zeigen`)),
        pause >= 28 && h('p', { class: 'gapline' }, `${Math.floor(pause / 7)} Wochen Pause`),
      ].filter(Boolean);
    }),
  ];
}

/** Monat und Eintrag aufklappen, bevor die Liste gezeichnet wird. */
function reveal(id, date) {
  open.add(id);
  opened.set(date.slice(0, 7), true);
  full.add(date.slice(0, 7));
}

/** Zum Eintrag im Verlauf, aufgeklappt. */
export async function showEntry(id) {
  const entry = data.workouts.find((w) => w.id === id);
  if (entry) reveal(id, entry.date);
  await go({ name: 'history' });
  focusEntry(id);
}
function focusEntry(id) {
  const summary = $(`[data-key="w${id}"]`);
  summary?.focus({ preventScroll: true });
  summary?.scrollIntoView({ block: 'center' });
}

function historyItem(w) {
  return h('li', {}, h('details', {
    open: open.has(w.id),
    ontoggle: (e) => (e.target.open ? open.add(w.id) : open.delete(w.id)),
  },
    h('summary', { 'data-key': `w${w.id}` },
      h('span', {}, h('strong', {}, w.name), h('span', { class: 'hint' },
        [niceDay(w.date), count(setTotal(w), 'Satz', 'Sätze'), volume(w) > 0 && `${num(kg([w]))} kg`].filter(Boolean).join(' · '))),
      w.records.length ? h('span', { class: 'gold', role: 'img', 'aria-label': 'Rekord' }, '★') : null),
    h('dl', {}, w.exercises.map((e) => [
      h('dt', {}, e.name, w.records.some((r) => r.name.toLowerCase() === e.name.toLowerCase()) ? h('span', { class: 'gold' }, ' ★') : null),
      h('dd', {}, e.sets.map((s) => setText(s, e.unit)).join(' · ')),
    ])),
    h('div', { class: 'row end' },
      h('button', {
        class: 'btn danger', 'data-key': `del${w.id}`,
        onclick: async (e) => {
          const button = e.currentTarget;
          if (!(await ask('Training löschen?', `${w.name} vom ${niceDay(w.date)} wird samt XP gelöscht.`))) return;
          if (!(await attempt(() => api(`/api/workouts/${w.id}`, 'DELETE')))) return button.focus();
          if (draft?.id === w.id) { draft = null; store(); }
          render();
        },
      }, 'Löschen'),
      h('button', {
        class: 'btn ghost',
        onclick: () => start({
          id: w.id, date: w.date, name: w.name,
          plan: w.plan, plan_day: w.plan_day, core: w.core,
          exercises: w.exercises.map((e) => ({ name: e.name, unit: e.unit ?? 'reps', sets: e.sets.map((s) => ({ weight: s.weight ? comma(s.weight) : '', reps: String(s.reps) })) })),
        }),
      }, 'Bearbeiten'))));
}

/** Letzte Werte einer Übung aus einem früheren Training. */
export function lastValues(name, unit = 'reps') {
  const key = name.trim().toLowerCase();
  if (!key) return '';
  for (const w of data.workouts) {
    // Beim Bearbeiten zählt nur, was vor diesem Training lag.
    if (draft.id && (w.date > draft.date || (w.date === draft.date && w.id >= draft.id))) continue;
    const sets = w.exercises.filter((e) => e.name.toLowerCase() === key && (e.unit ?? 'reps') === unit).flatMap((e) => e.sets);
    if (sets.length) return `Letztes Mal (${niceDay(w.date, SHORT_DATE)}): ${sets.map((s) => setText(s, unit)).join(' · ')}`;
  }
  return 'Neue Übung, noch keine Werte.';
}

/** Fehler, der auf das ungültige Feld (data-key) zeigt. */
const fail = (field, message, at) => { throw Object.assign(new Error(message), { field, ...at }); };

/** Eingaben in API-Daten wandeln. Komplett leere Zeilen zählen nicht. prefix: 'e' eigene, 'p' Partner. */
function parseList(list, prefix) {
  const exercises = [];
  list.forEach((exercise, i) => {
    const sets = [];
    const at = { step: i, partner: prefix === 'p' };
    const noun = exercise.unit === 'seconds' ? 'Sekunden' : 'Wiederholungen';
    exercise.sets.forEach((set, j) => {
      const weight = set.weight.trim().replace(',', '.');
      const reps = set.reps.trim();
      if (!weight && !reps) return;
      const where = `${exercise.name || 'Übung ohne Namen'}, Satz ${setName(exercise, j)}`;
      const [w, r] = [`${prefix}${i}s${j}`, `${prefix}${i}r${j}`];
      if (weight && !/^\d+(\.\d+)?$/.test(weight)) fail(w, `${where}: Gewicht ist keine Zahl.`, at);
      if (!/^\d+$/.test(reps)) fail(r, `${where}: ${noun} als ganze Zahl eintragen.`, at);
      if (Number(weight) > 1000) fail(w, `${where}: höchstens 1000.`, at);
      if (Number(reps) > 1000) fail(r, `${where}: höchstens 1000.`, at);
      sets.push({ weight: Number(weight), reps: Number(reps) });
    });
    if (!sets.length) return;
    if (!exercise.name.trim()) fail(`${prefix}${i}`, 'Eine Übung hat noch keinen Namen.', at);
    exercises.push({ name: exercise.name.trim(), sets, ...(exercise.unit === 'seconds' && { unit: 'seconds' }) });
  });
  return exercises;
}

const hasReps = (exercises) => exercises.some((e) => e.sets.some((s) => s.reps > 0));
/** Was fehlt: Wiederholungen, Sekunden oder beides. */
function nounOf(list) {
  const timed = list.filter((e) => e.unit === 'seconds').length;
  return !timed ? 'Wiederholungen' : timed === list.length ? 'Sekunden' : 'Wiederholungen oder Sekunden';
}

/** Ein angehängter Core-Tag zählt nur, wenn davon etwas eingetragen ist. */
function coreOf(list) {
  const added = list.filter((e) => e.t?.core);
  return added.length && !hasReps(added) ? null : draft.core ?? null;
}

function parseDraft() {
  if (!draft.name.trim()) fail('wname', 'Gib dem Training einen Namen.');
  if (!draft.date || draft.date > today()) fail('wdate', 'Wähle ein Datum bis heute.');
  const exercises = parseList(draft.exercises, 'e');
  if (!hasReps(exercises)) fail('e0r0', `Trag mindestens einen Satz mit ${nounOf(draft.exercises)} ein.`, { step: 0 });
  const { plan = null, plan_day = null } = draft;
  return { date: draft.date, today: today(), name: draft.name.trim(), exercises, plan, plan_day, core: coreOf(draft.exercises) };
}

function showError(error, button) {
  if (error.step !== undefined && draft.guided) {
    delete draft.finish; // vom Abschluss zurück zur Übung mit dem Fehler
    draft.step = error.step;
    if (draft.duo) draft.duo.show = error.partner ? 1 : 0;
    redraw();
    button = $('[data-key=finish]');
  }
  toast(error.message, true);
  button.disabled = false;
  const field = error.field && $(`[data-key="${error.field}"]`);
  field?.setAttribute('aria-invalid', 'true');
  (field || button).focus();
}

/** Nach erfolgreichem Speichern: Entwurf weg, Rekorde feiern. */
async function saved(result, message, date) {
  const { quest, id } = draft;
  if (id) { showPlansPage({ name: 'history' }); reveal(id, date); } // Bearbeitet wird aus dem Verlauf
  draft = null;
  store();
  // Die Quest, aus der das Training gestartet wurde; vor dem Neuzeichnen, damit ein Level-up beides kennt.
  let missed = null;
  if (quest) {
    await api('/api/entries', 'POST', { quest_id: quest, date, today: today(), delta: 1 })
      .catch(() => { missed = 'Training gespeichert, aber die Quest ließ sich nicht abhaken. Hak sie auf „Heute“ selbst ab.'; });
  }
  document.querySelectorAll('dialog.sheet').forEach((d) => d.close()); // Duo-Abfrage: nicht unter dem Level-up liegen lassen
  await render();
  if (id) focusEntry(id);
  else scrollTo(0, 0);
  await levelUpShown();
  if (!result.records.length) return toast(missed ?? message, !!missed);
  const dialog = modal('ask record',
    h('div', { class: 'lv-flash', 'aria-hidden': 'true' }),
    sparks(24, 130),
    h('p', { class: 'mono gold' }, '★ 新記録 ★'),
    h('h2', {}, 'Neue Bestleistung'),
    result.records.map((r) => h('div', {}, h('p', {}, h('strong', {}, r.name)), h('p', { class: 'big' }, setText(r, r.unit)),
      r.old && h('p', { class: 'hint' }, `vorher ${setText(r.old, r.unit)}`))),
    missed && h('p', { class: 'error' }, missed),
    h('button', { class: 'btn wide', autofocus: true, onclick: () => dialog.close() }, 'Weiter so'));
}

async function send(body) {
  // Derselbe Schlüssel beim zweiten Versuch: kein doppeltes Workout.
  draft.key ??= crypto.randomUUID();
  store();
  const { id, key } = draft;
  const result = await api(id ? `/api/workouts/${id}` : '/api/workouts', id ? 'PUT' : 'POST', { ...body, key });
  await saved(result, id ? 'Änderungen gespeichert.' : 'Training gespeichert. XP kassiert!', body.date);
}

export const save = once(async (button) => {
  button.disabled = true;
  try {
    if (draft.guided) {
      fillWeights(draft.exercises);
      fillWeights(draft.other ?? []);
    }
    const body = parseDraft();
    if (draft.duo) {
      button.disabled = false;
      return duoSave(body);
    }
    await send(body);
  } catch (error) {
    showError(error, button);
  }
});

/** Duo speichern: der Partner gibt Name und Passwort ein. Das Passwort steht nur im Eingabefeld. */
function duoSave(body) {
  const name = h('input', { value: draft.duo.partner, maxlength: 20, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false' });
  const password = h('input', { type: 'password', maxlength: 128, autocomplete: 'off', autofocus: true });
  const error = h('p', { class: 'error', role: 'alert' });
  const run = once(async (guest) => {
    error.textContent = '';
    try {
      if (guest) {
        await send(body);
      } else {
        const exercises = parseList(draft.other, 'p');
        if (!hasReps(exercises)) throw new Error(`${draft.duo.partner} hat noch keine Sätze mit ${nounOf(draft.other)}.`);
        if (!name.value.trim() || !password.value) throw new Error('Name und Passwort deines Partners fehlen.');
        draft.key ??= crypto.randomUUID();
        store();
        const result = await api('/api/duo', 'POST', { ...body, key: draft.key, partner: { name: name.value.trim(), password: password.value, exercises, core: coreOf(draft.other) } });
        await saved(result, 'Für beide gespeichert. XP für euch beide!', body.date);
      }
      dialog.close();
    } catch (e) {
      if (e.step !== undefined) { dialog.close(); return showError(e, $('.savebtn')); }
      error.textContent = e.message;
    }
  });
  const dialog = modal('sheet',
    h('form', { onsubmit: (e) => { e.preventDefault(); run(false); }, novalidate: true },
      h('h2', {}, 'Für beide speichern'),
      h('p', { class: 'hint' }, 'Dein Partner bestätigt mit dem eigenen Konto. Das Passwort wird nicht gemerkt.'),
      h('label', {}, h('span', { class: 'mono' }, 'Nutzername des Partners'), name),
      h('label', {}, h('span', { class: 'mono' }, 'Passwort des Partners'), password),
      error,
      h('button', { class: 'btn wide' }, 'Für beide speichern'),
      h('button', { type: 'button', class: 'btn ghost wide', onclick: () => run(true) }, 'Als Gast: nur meins speichern'),
      h('button', { type: 'button', class: 'btn ghost wide', onclick: () => dialog.close() }, 'Abbrechen')));
}

const saveTemplate = once(() => attempt(async () => {
  const exercises = draft.exercises.filter((e) => e.name.trim()).map((e) => ({ name: e.name.trim(), sets: e.sets.length }));
  if (!exercises.length || !draft.name.trim()) throw new Error('Eine Vorlage braucht einen Namen und mindestens eine Übung.');
  await api('/api/templates', 'POST', { name: draft.name.trim(), exercises });
  toast(`Vorlage „${draft.name.trim()}“ gespeichert.`);
  await render();
}));

export const textInput = (target, field, props) => h('input', {
  ...props, value: target[field], autocomplete: 'off',
  oninput: (e) => { target[field] = e.target.value; e.target.removeAttribute('aria-invalid'); store(); },
});

/** Zeilen für die Sätze einer Übung im freien Editor. key: data-key-Anfang, z. B. "e0". */
function setRows(exercise, key) {
  const label = exercise.name;
  const seconds = exercise.unit === 'seconds';
  const info = infoByName(exercise.name);
  const kg = info?.load !== 'bodyweight' || exercise.sets.some((s) => s.weight);
  const count = `${seconds ? 'Sek.' : 'Wdh.'}${info?.per_side ? ' je Seite' : ''}`;
  const cls = kg ? 'setrow' : 'setrow nokg';
  return [
    h('div', { class: `${cls} mono` }, h('span', {}, 'Satz'), kg && h('span', {}, 'kg'), h('span', {}, count), h('span')),
    exercise.sets.map((set, j) => h('div', { class: cls },
      h('b', {}, String(j + 1)),
      kg && textInput(set, 'weight', { inputmode: 'decimal', maxlength: 8, placeholder: '0', 'aria-label': `${label} Satz ${j + 1} Gewicht in kg`, 'data-key': `${key}s${j}` }),
      textInput(set, 'reps', { inputmode: 'numeric', maxlength: 4, placeholder: '0', 'aria-label': `${label} Satz ${j + 1} ${seconds ? 'Sekunden' : 'Wiederholungen'}`, 'data-key': `${key}r${j}` }),
      h('button', {
        class: 'x', 'aria-label': `${label} Satz ${j + 1} entfernen`, disabled: exercise.sets.length === 1,
        onclick: async (e) => {
          if (e.detail > 1) return;
          if ((set.weight || set.reps) && !(await ask('Satz entfernen?', `Satz ${j + 1} ist schon ausgefüllt.`, 'Entfernen'))) return;
          const at = exercise.sets.indexOf(set);
          if (at < 0 || exercise.sets.length === 1) return;
          exercise.sets.splice(at, 1);
          redraw(`${key}add`);
        },
      }, '×'))),
    h('button', {
      class: 'pill', 'data-key': `${key}add`, disabled: exercise.sets.length >= 50,
      onclick: () => { exercise.sets.push({ ...exercise.sets.at(-1) }); redraw(`${key}${kg ? 's' : 'r'}${exercise.sets.length - 1}`); },
    }, '+ Satz'),
  ];
}

export const metaRow = () => h('div', { class: 'row meta' },
  textInput(draft, 'name', { maxlength: 60, 'aria-label': 'Name des Trainings', 'data-key': 'wname' }),
  textInput(draft, 'date', { type: 'date', max: today(), min: '2000-01-01', 'aria-label': 'Datum', 'data-key': 'wdate' }));

export const draftActions = (label = 'Training speichern', discard = 'Verwerfen', ...between) => [
  h('button', { class: 'btn wide savebtn', 'data-key': 'save', onclick: (e) => save(e.currentTarget) }, label),
  ...between,
  h('div', { class: 'row spread aftersave' },
    h('button', { class: 'btn ghost', onclick: saveTemplate }, 'Als Vorlage speichern'),
    h('button', {
      class: 'btn danger',
      onclick: async () => {
        if (!(await ask('Entwurf verwerfen?', draft.id ? 'Deine Änderungen gehen verloren.' : 'Das laufende Training geht verloren.', 'Verwerfen'))) return;
        if (draft.id) showPlansPage({ name: 'history' });
        draft = null;
        store();
        render();
      },
    }, discard)),
];

function editor() {
  const names = new Map();
  for (const name of [...data.workouts, ...data.templates].flatMap((w) => w.exercises.map((e) => e.name))) names.set(name.toLowerCase(), name);
  for (const e of Object.values(P.exercises)) names.set(e.name.toLowerCase(), e.name);

  const card = (exercise, i) => {
    const last = h('p', { class: 'hint' }, lastValues(exercise.name, exercise.unit));
    const name = textInput(exercise, 'name', { list: 'exercise-names', maxlength: 60, placeholder: 'Name der Übung', 'aria-label': `Übung ${i + 1}`, 'data-key': `e${i}`, class: 'exname' });
    const body = () => {
      const e = infoByName(exercise.name);
      return [e?.load === 'optional' && h('p', { class: 'hint' }, `kg: ${e.load_hint}`), setRows(exercise, `e${i}`)].flat(Infinity).filter(Boolean);
    };
    const rows = h('div', {}, body());
    const look = () => { const e = infoByName(exercise.name); return `${exercise.unit ?? 'reps'} ${e?.load} ${!!e?.per_side}`; };
    let shown = look();
    name.addEventListener('input', () => {
      const unit = unitByName(name.value);
      last.textContent = lastValues(name.value, unit);
      exercise.unit = unit;
      store();
      if (look() === shown) return;
      shown = look();
      rows.replaceChildren(...body());
    });
    return h('li', { class: 'exercise' },
      h('div', { class: 'row' }, name, h('button', {
        class: 'square', 'aria-label': `${exercise.name || 'Übung'} entfernen`,
        onclick: async (e) => {
          if (e.detail > 1) return; // zweiter Klick eines Doppelklicks
          const filled = exercise.sets.some((s) => s.weight || s.reps);
          if (filled && !(await ask('Übung entfernen?', 'Die eingetragenen Sätze gehen verloren.', 'Entfernen'))) return;
          const at = draft.exercises.indexOf(exercise);
          if (at < 0) return;
          draft.exercises.splice(at, 1);
          redraw('addex');
        },
      }, '×')),
      last,
      rows);
  };

  return [
    h('h1', {}, draft.id ? 'BEARBEITEN' : 'WORKOUT'),
    h('p', { class: 'mono accent' }, draft.id ? 'Gespeichertes Training' : 'Laufende Session · wird als Entwurf gemerkt'),
    metaRow(),
    h('datalist', { id: 'exercise-names' }, [...names.values()].map((n) => h('option', { value: n }))),
    h('ul', { class: 'exercises' }, draft.exercises.map(card)),
    h('button', {
      class: 'btn ghost wide', 'data-key': 'addex', disabled: draft.exercises.length >= 40,
      onclick: async () => {
        const pick = await pickExercise(person(), true);
        if (!pick) return;
        draft.exercises = draft.exercises.filter((e) => e.name || e.sets.some((s) => s.weight || s.reps)); // unberührte Leerzeile ersetzen
        draft.exercises.push(newExercise(P.exercises[pick.exercise]?.name ?? pick.name));
        // Aus dem Katalog steht der Name fest: auf „+ Satz“, damit am Handy keine Tastatur aufspringt.
        redraw(`e${draft.exercises.length - 1}${pick.exercise ? 'add' : ''}`);
      },
    }, '+ Übung'),
    !draft.id && h('button', { class: 'btn ghost wide', 'data-key': 'duo', onclick: () => duoStart(null, toDuo) }, 'Zu zweit trainieren'),
    draftActions(),
  ].flat().filter(Boolean);
}
