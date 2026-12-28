import { render, setChips } from './app.js';
import { bannerArt, icon } from './art.js';
import { $, api, art, ask, attempt, h, modal, niceDay, num, once, SHORT_DATE, today, toast } from './ui.js';

const LEGACY_KEY = 'iron-arc-draft'; // Entwurf aus der Zeit ohne Konten
let storageKey;
const open = new Set();
let data = { workouts: [], templates: [] };
let draft = null;

const isDraft = (d) => typeof d?.name === 'string' && typeof d.date === 'string' && Array.isArray(d.exercises)
  && d.exercises.every((e) => typeof e?.name === 'string' && Array.isArray(e.sets)
    && e.sets.every((s) => typeof s?.weight === 'string' && typeof s.reps === 'string'));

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
}

const store = () => (draft ? localStorage.setItem(storageKey, JSON.stringify(draft)) : localStorage.removeItem(storageKey));
const emptySet = () => ({ weight: '', reps: '' });
const newExercise = (name = '', sets = 1) => ({ name, sets: Array.from({ length: sets }, emptySet) });
const comma = (n) => String(n).replace('.', ',');
const setText = (s) => `${num(s.weight)} kg × ${s.reps}`;
const volume = (w) => w.exercises.reduce((sum, e) => sum + e.sets.reduce((s, x) => s + x.weight * x.reps, 0), 0);
const setTotal = (w) => w.exercises.reduce((sum, e) => sum + e.sets.length, 0);

/** Nach einem Import gehören id und Schlüssel des Entwurfs nicht mehr zu den Daten. */
export function detachDraft() {
  if (!draft) return;
  delete draft.id;
  delete draft.key;
  store();
}

export async function showTraining() {
  const [workouts, day] = await Promise.all([api('/api/workouts'), api(`/api/day?date=${today()}&today=${today()}`)]);
  data = workouts;
  setChips(day);
  return draft ? editor() : overview();
}

async function start(next) {
  if (draft && !(await ask('Training verwerfen?', 'Du hast noch ein laufendes Training.', 'Verwerfen'))) return;
  draft = next;
  store();
  await render();
  scrollTo(0, 0);
}

const fromTemplate = (t) => ({
  date: today(), name: t ? t.name : 'Training',
  exercises: t ? t.exercises.map((e) => newExercise(e.name, e.sets)) : [newExercise()],
});

function overview() {
  const tile = (template) => h('li', {},
    h('button', { class: 'tile', 'data-key': `t${template?.id ?? 'new'}`, onclick: () => start(fromTemplate(template)) },
      art(icon(template ? 'dumbbell' : 'plus'), `swatch sw-${!template ? 'new' : template.builtin ? template.id : 'own'}`),
      h('strong', {}, template?.name ?? 'Neu'),
      h('span', { class: 'mono' }, template ? `${template.exercises.length} ${template.exercises.length === 1 ? 'Übung' : 'Übungen'}` : 'Leer')),
    template && !template.builtin && h('button', {
      class: 'x', 'aria-label': `Vorlage ${template.name} löschen`,
      onclick: async () => {
        if (!(await ask('Vorlage löschen?', `„${template.name}“ wird gelöscht. Gespeicherte Trainings bleiben.`))) return;
        await attempt(() => api(`/api/templates/${template.id}`, 'DELETE'));
        render();
      },
    }, '×'));

  const last = data.workouts[0];
  const fact = (label, value) => h('div', {}, h('dt', { class: 'mono' }, label), h('dd', {}, String(value)));

  return [
    h('h1', {}, 'TRAINING'),
    h('section', { class: 'banner' },
      h('div', { class: 'scene' }, art(bannerArt()),
        last && h('div', { class: 'badges' }, h('span', { class: 'badge' }, `Zuletzt: ${last.name}`), h('span', { class: 'badge' }, niceDay(last.date, SHORT_DATE))),
        h('p', { class: 'bigtitle' }, 'Train hard. ', h('em', {}, 'Level up.'))),
      h('div', { class: 'bannerbody' },
        last && h('dl', { class: 'facts', 'aria-label': 'Letztes Training' },
          fact('Übungen', last.exercises.length), fact('Sätze', setTotal(last)), fact('kg bewegt', num(Math.round(volume(last))))),
        h('button', { class: 'btn wide', 'data-key': 'start', onclick: () => start(fromTemplate()) }, '▶ Training starten'))),
    h('h2', { class: 'label' }, 'Schnellstart'),
    h('ul', { class: 'tiles' }, tile(), data.templates.map(tile)),
    h('h2', { class: 'label' }, 'Verlauf'),
    data.workouts.length
      ? h('ul', { class: 'history' }, data.workouts.map(historyItem))
      : h('div', { class: 'empty' }, h('h2', {}, 'Noch kein Training'), h('p', {}, 'Dein erstes gespeichertes Workout bringt dir mindestens 50 XP.')),
  ];
}

function historyItem(w) {
  return h('li', {}, h('details', {
    open: open.has(w.id),
    ontoggle: (e) => (e.target.open ? open.add(w.id) : open.delete(w.id)),
  },
    h('summary', { 'data-key': `w${w.id}` },
      h('span', {}, h('strong', {}, w.name), h('span', { class: 'mono' }, `${niceDay(w.date, { weekday: 'short', ...SHORT_DATE })} · ${setTotal(w)} ${setTotal(w) === 1 ? 'Satz' : 'Sätze'}`)),
      w.records.length ? h('span', { class: 'gold-badge' }, '★ Rekord') : null,
      h('span', { class: 'badge' }, `${num(Math.round(volume(w)))} kg`)),
    h('dl', {}, w.exercises.map((e) => [
      h('dt', {}, e.name, w.records.some((r) => r.name.toLowerCase() === e.name.toLowerCase()) ? h('span', { class: 'gold' }, ' ★') : null),
      h('dd', {}, e.sets.map(setText).join(' · ')),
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
          exercises: w.exercises.map((e) => ({ name: e.name, sets: e.sets.map((s) => ({ weight: comma(s.weight), reps: String(s.reps) })) })),
        }),
      }, 'Bearbeiten'))));
}

/** Letzte Werte einer Übung aus einem früheren Training. */
function lastValues(name) {
  const key = name.trim().toLowerCase();
  if (!key) return '';
  for (const w of data.workouts) {
    // Beim Bearbeiten zählt nur, was vor diesem Training lag.
    if (draft.id && (w.date > draft.date || (w.date === draft.date && w.id >= draft.id))) continue;
    const sets = w.exercises.filter((e) => e.name.toLowerCase() === key).flatMap((e) => e.sets);
    if (sets.length) return `Letztes Mal (${niceDay(w.date, SHORT_DATE)}): ${sets.map(setText).join(' · ')}`;
  }
  return 'Neue Übung, noch keine Werte.';
}

/** Fehler, der auf das ungültige Feld (data-key) zeigt. */
const fail = (field, message) => { throw Object.assign(new Error(message), { field }); };

/** Entwurf in API-Daten wandeln. Komplett leere Zeilen zählen nicht. */
function parseDraft() {
  if (!draft.name.trim()) fail('wname', 'Gib dem Training einen Namen.');
  if (!draft.date || draft.date > today()) fail('wdate', 'Wähle ein Datum bis heute.');
  const exercises = [];
  draft.exercises.forEach((exercise, i) => {
    const sets = [];
    exercise.sets.forEach((set, j) => {
      const weight = set.weight.trim().replace(',', '.');
      const reps = set.reps.trim();
      if (!weight && !reps) return;
      const where = `${exercise.name || 'Übung ohne Namen'}, Satz ${j + 1}`;
      if (weight && !/^\d+(\.\d+)?$/.test(weight)) fail(`e${i}s${j}`, `${where}: Gewicht ist keine Zahl.`);
      if (!/^\d+$/.test(reps)) fail(`e${i}r${j}`, `${where}: Wiederholungen als ganze Zahl eintragen.`);
      if (Number(weight) > 1000) fail(`e${i}s${j}`, `${where}: höchstens 1000.`);
      if (Number(reps) > 1000) fail(`e${i}r${j}`, `${where}: höchstens 1000.`);
      sets.push({ weight: Number(weight), reps: Number(reps) });
    });
    if (!sets.length) return;
    if (!exercise.name.trim()) fail(`e${i}`, 'Eine Übung hat noch keinen Namen.');
    exercises.push({ name: exercise.name.trim(), sets });
  });
  if (!exercises.some((e) => e.sets.some((s) => s.reps > 0))) fail('e0r0', 'Trag mindestens einen Satz mit Wiederholungen ein.');
  return { date: draft.date, today: today(), name: draft.name.trim(), exercises };
}

const save = once(async (button) => {
  button.disabled = true;
  try {
    const body = parseDraft();
    // Derselbe Schlüssel beim zweiten Versuch: kein doppeltes Workout.
    draft.key ??= crypto.randomUUID();
    store();
    const { id, key } = draft;
    const result = await api(id ? `/api/workouts/${id}` : '/api/workouts', id ? 'PUT' : 'POST', { ...body, key });
    draft = null;
    store();
    await render();
    scrollTo(0, 0);
    if (!result.records.length) return toast(id ? 'Änderungen gespeichert.' : 'Training gespeichert. XP kassiert!');
    const dialog = modal('ask record',
      h('p', { class: 'mono gold' }, '★ 新記録 ★'),
      h('h2', {}, 'Neue Bestleistung'),
      result.records.map((r) => h('p', { class: 'big' }, `${r.name}: ${num(r.weight)} kg`)),
      h('button', { class: 'btn wide', autofocus: true, onclick: () => dialog.close() }, 'Weiter so'));
  } catch (error) {
    toast(error.message, true);
    button.disabled = false;
    const field = error.field && $(`[data-key="${error.field}"]`);
    field?.setAttribute('aria-invalid', 'true');
    (field || button).focus();
  }
});

const saveTemplate = once(() => attempt(async () => {
  const exercises = draft.exercises.filter((e) => e.name.trim()).map((e) => ({ name: e.name.trim(), sets: e.sets.length }));
  if (!exercises.length || !draft.name.trim()) throw new Error('Eine Vorlage braucht einen Namen und mindestens eine Übung.');
  await api('/api/templates', 'POST', { name: draft.name.trim(), exercises });
  toast(`Vorlage „${draft.name.trim()}“ gespeichert.`);
  await render();
}));

function editor() {
  const names = new Map();
  for (const name of [...data.workouts, ...data.templates].flatMap((w) => w.exercises.map((e) => e.name))) names.set(name.toLowerCase(), name);
  // Nur lokal neu zeichnen: kein Warten auf die API.
  const redraw = (focus) => {
    store();
    $('#view').replaceChildren(...editor());
    $(`[data-key="${focus}"]`)?.focus();
  };
  const input = (target, field, props) => h('input', {
    ...props, value: target[field], autocomplete: 'off',
    oninput: (e) => { target[field] = e.target.value; e.target.removeAttribute('aria-invalid'); store(); },
  });

  const card = (exercise, i) => {
    const last = h('p', { class: 'hint' }, lastValues(exercise.name));
    const name = input(exercise, 'name', { list: 'exercise-names', maxlength: 60, placeholder: 'Name der Übung', 'aria-label': `Übung ${i + 1}`, 'data-key': `e${i}`, class: 'exname' });
    name.addEventListener('input', () => (last.textContent = lastValues(name.value)));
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
      h('div', { class: 'setrow mono' }, h('span', {}, 'Satz'), h('span', {}, 'kg'), h('span', {}, 'Wdh.'), h('span')),
      exercise.sets.map((set, j) => h('div', { class: 'setrow' },
        h('b', {}, String(j + 1)),
        input(set, 'weight', { inputmode: 'decimal', maxlength: 8, placeholder: '0', 'aria-label': `${exercise.name} Satz ${j + 1} Gewicht in kg`, 'data-key': `e${i}s${j}` }),
        input(set, 'reps', { inputmode: 'numeric', maxlength: 4, placeholder: '0', 'aria-label': `${exercise.name} Satz ${j + 1} Wiederholungen`, 'data-key': `e${i}r${j}` }),
        h('button', {
          class: 'x', 'aria-label': `Satz ${j + 1} entfernen`, disabled: exercise.sets.length === 1,
          onclick: async (e) => {
            if (e.detail > 1) return;
            if ((set.weight || set.reps) && !(await ask('Satz entfernen?', `Satz ${j + 1} ist schon ausgefüllt.`, 'Entfernen'))) return;
            const at = exercise.sets.indexOf(set);
            if (at < 0 || exercise.sets.length === 1) return;
            exercise.sets.splice(at, 1);
            redraw(`add${i}`);
          },
        }, '×'))),
      h('button', {
        class: 'pill', 'data-key': `add${i}`, disabled: exercise.sets.length >= 50,
        onclick: () => { exercise.sets.push({ ...exercise.sets.at(-1) }); redraw(`e${i}s${exercise.sets.length - 1}`); },
      }, '+ Satz'));
  };

  return [
    h('h1', {}, draft.id ? 'BEARBEITEN' : 'WORKOUT'),
    h('p', { class: 'mono accent' }, draft.id ? 'Gespeichertes Training' : 'Laufende Session · wird als Entwurf gemerkt'),
    h('div', { class: 'row meta' },
      input(draft, 'name', { maxlength: 60, 'aria-label': 'Name des Trainings', 'data-key': 'wname' }),
      input(draft, 'date', { type: 'date', max: today(), min: '2000-01-01', 'aria-label': 'Datum', 'data-key': 'wdate' })),
    h('datalist', { id: 'exercise-names' }, [...names.values()].map((n) => h('option', { value: n }))),
    h('ul', { class: 'exercises' }, draft.exercises.map(card)),
    h('button', {
      class: 'btn ghost wide', 'data-key': 'addex', disabled: draft.exercises.length >= 40,
      onclick: () => { draft.exercises.push(newExercise()); redraw(`e${draft.exercises.length - 1}`); },
    }, '+ Übung'),
    h('button', { class: 'btn wide', onclick: (e) => save(e.currentTarget) }, 'Training speichern'),
    h('div', { class: 'row spread aftersave' },
      h('button', {
        class: 'btn danger',
        onclick: async () => {
          if (!(await ask('Entwurf verwerfen?', draft.id ? 'Deine Änderungen gehen verloren.' : 'Das laufende Training geht verloren.', 'Verwerfen'))) return;
          draft = null;
          store();
          render();
        },
      }, 'Verwerfen'),
      h('button', { class: 'btn ghost', onclick: saveTemplate }, 'Als Vorlage speichern')),
  ];
}
