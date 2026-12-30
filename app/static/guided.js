// Geführtes Training (eine Übung im Mittelpunkt), allein oder zu zweit an einem Gerät.
import { questArt, trainingOf } from './art.js';
import { careInfo, fig, GENTLE, howTo, isGentle, keyByName, loadPlans, P, PERSON, person, setName, setText, targetText, tipByName, tipOf, unitByName } from './catalog.js';
import { pickExercise } from './plans.js';
import { sparks } from './levelup.js';
import { awake, beep, unlockSound } from './sound.js';
import { draft, draftActions, emptySets, lastValues, metaRow, redraw, start, store, textInput } from './training.js';
import { $, api, art, ask, attempt, h, modal, niceDay, num, once, today, toast } from './ui.js';
import { resetUnit } from './week.js';

const fewer = (sets, starter) => (starter ? Math.max(1, sets - 1) : sets);

// Auf Zeit und je Seite: jede Seite ist ein eigener Satz (links, rechts, links, …), mit eigener Zeit und Pause.
const isSides = (unit, info) => unit === 'seconds' && !!info?.per_side;
const roundsOf = (e) => e.sets.length / (e.t.sides ? 2 : 1);
const roundSets = (rounds, sides) => emptySets(Math.min(50, rounds * (sides ? 2 : 1)));

/** Eine Planübung als Eingabekarte. t merkt Ziel und Bild im Entwurf. */
function item(x, rest, starter) {
  const e = P.exercises[x.exercise];
  const unit = e?.unit ?? 'reps';
  const sides = isSides(unit, e);
  const out = {
    name: e?.name ?? x.name, unit, sets: roundSets(fewer(x.sets, starter), sides),
    t: { figure: x.exercise ?? x.figure ?? keyByName(x.name), reps: x.reps, rest, hint: x.hint ?? '', optional: !!x.optional, ...(sides && { sides }) },
  };
  if (x.alternative) out.t.alt = item({ ...x, exercise: x.alternative, name: '', alternative: null, hint: '', optional: false }, rest, starter);
  return out;
}

const dayItems = (day, who, starter) => day.exercises.map((x) => (x.m ? item(x[who], x.rest, starter) : item(x, x.rest, starter)));
const other = (who) => (who === 'm' ? 'f' : 'm');
/** Vorschläge gibt es nur aus den eigenen Trainings, nicht für den Partner. */
function withTips(items, who, place) {
  if (who !== person()) return items;
  for (const x of items.flatMap((i) => (i.t.alt ? [i, i.t.alt] : [i]))) x.t.tip = tipOf(x.name, x.unit, x.t.reps, place, roundsOf(x));
  return items;
}
/** Ein Plan für eine Person: die Hinweise (Startgewichte) gelten nicht für die andere. */
export function sideItems(plan, day, who, starter) {
  const items = withTips(dayItems(day, who, starter), who, plan.place);
  if ((plan.for === 'm' || plan.for === 'f') && plan.for !== who) for (const x of items) x.t.hint = '';
  return items;
}

/** duo: {partner} oder nichts. quest: ID der Wochen-Quest, die das Speichern abhakt. step: Übung, bei der es losgeht. */
export async function startDay(plan, dayKey, duo, quest, step = 0) {
  const day = plan.days.find((d) => d.key === dayKey);
  const { starter } = P.state[plan.key];
  const who = person();
  const started = await start({
    date: today(), name: day.name, guided: true, step, started: Date.now(), plan: plan.key, plan_day: day.key, starter, ...(quest && { quest }),
    exercises: sideItems(plan, day, who, starter),
    ...(duo && { duo: { ...duo, show: who === 'm' ? 0 : 1 }, other: sideItems(plan, day, other(who), starter) }),
  });
  if (started) resetUnit();
  // Wer ohne aktiven Plan loslegt, bekommt diesen als Plan. Sanfte Pläne nicht: ein Warm-up wäre sonst der Hauptplan.
  if (started && !P.active && !isGentle(plan) && await attempt(() => api('/api/settings', 'PUT', { plan: plan.key }))) P.active = plan.key;
  return started;
}

const PICKS = {
  yoga: ['Yoga', (p) => p.type === 'yoga'],
  mobility: ['Mobility', (p) => p.type === 'mobility'],
  tractus: ['Tractus-Training', (p) => p.key === 'alle-home-roller-tractus'],
  feet: ['Plattfuß-Training', (p) => p.type === 'feet'],
  balance: ['Balance-Training', (p) => p.type === 'balance'],
  posture: ['Haltungs-Training', (p) => p.type === 'posture'],
  lordosis: ['Hohlkreuz-Training', (p) => p.type === 'lordosis'],
};

/** Von „Heute“ aus ein fertiges Training zur Quest wählen und sofort starten. */
export const pickTraining = once(async (quest, edit) => {
  if (!(await attempt(loadPlans))) return;
  const kind = trainingOf(quest);
  const [title, fits] = PICKS[kind];
  const plans = P.plans.filter((p) => !p.own && fits(p));
  const button = (plan, d, props, ...content) => h('button', {
    'data-key': `pick-${plan.key}-${d.key}`,
    onclick: async (e) => {
      if (e.detail > 1) return; // zweiter Klick eines Doppelklicks auf die Karte träfe das neue Blatt
      dialog.close();
      if (await startDay(plan, d.key, null, quest.id)) location.hash = 'training';
    },
    ...props,
  }, content, h('span', { class: 'play', 'aria-hidden': 'true' }, '▶'));
  const [last] = plans.map((plan) => ({ plan, ...P.state[plan.key].last })).filter((l) => l.plan.days.some((d) => d.key === l.day))
    .sort((a, b) => b.date.localeCompare(a.date));
  const lastDay = last?.plan.days.find((d) => d.key === last.day);
  const dialog = modal('sheet pickday',
    h('div', { class: 'pickhead' },
      art(questArt(quest), 'art qimg'),
      h('div', {}, h('h2', {}, title), h('p', { class: 'hint' }, 'Antippen startet das Training')),
      h('button', { class: 'square', 'aria-label': 'Schließen', onclick: () => dialog.close() }, '×')),
    h('div', { class: 'pickscroll' },
      lastDay && [
        h('h3', { class: 'label' }, `Zuletzt gemacht, am ${niceDay(last.date, { day: '2-digit', month: '2-digit' })}`),
        h('div', { class: 'picklist' }, button(last.plan, lastDay, { class: 'card exrow', 'data-key': 'pick-last' },
          fig(lastDay.exercises[0].exercise ?? lastDay.exercises[0].figure, person(), 'thumb'),
          h('span', {}, h('strong', {}, lastDay.name), h('span', { class: 'hint' }, `${last.plan.name} · ${lastDay.minutes} Min.`)))),
      ],
      plans.map((plan) => [
        h('h3', { class: 'label' }, plan.name),
        ['tractus', 'feet', 'balance', 'posture', 'lordosis'].includes(kind) && h('p', { class: 'hint' }, plan.summary), // Warnhinweise, Einstieg, Zubehör
        h('ul', { class: 'links' }, plan.days.map((d) => h('li', {}, button(plan, d, {},
          h('strong', {}, d.name), h('span', { class: 'push' }, `${d.minutes} Min.`))))),
      ]),
      h('button', { class: 'btn ghost wide', onclick: () => { dialog.close(); edit(); } }, 'Quest bearbeiten')));
});

/** Fragt den Partnernamen ab. Ich bin die Figur meines Kontos, der Partner die andere. */
export function duoStart(plan, done) {
  const name = h('input', { maxlength: 20, autocomplete: 'off', autofocus: true, placeholder: 'z. B. Alex' });
  const error = h('p', { class: 'error', role: 'alert' });
  const pair = (plan?.for === 'm' || plan?.for === 'f') && P.plans.find((p) => p.for === 'duo' && p.place === plan.place && p.type === plan.type);
  const dialog = modal('sheet',
    h('form', {
      novalidate: true,
      onsubmit: (e) => {
        e.preventDefault();
        if (!name.value.trim()) return (error.textContent = 'Wie heißt dein Partner?');
        dialog.close();
        done({ partner: name.value.trim() });
      },
    },
    h('h2', {}, 'Zu zweit'),
    h('label', {}, h('span', { class: 'mono' }, 'Name deines Partners'), name),
    pair && h('p', { class: 'hint' }, `Tipp: „${pair.name}“ hat Startgewichte für euch beide.`),
    error,
    h('div', { class: 'row end' }, h('button', { type: 'button', class: 'btn ghost', onclick: () => dialog.close() }, 'Abbrechen'), h('button', { class: 'btn' }, 'Los'))));
}

/** Aus der Liste (Vorlage oder „Neu“) wird ein geführtes Duo-Training. */
export function toDuo(duo) {
  const list = draft.exercises.filter((e) => e.name.trim());
  if (!list.length) return toast('Trag zuerst mindestens eine Übung ein.', true);
  const wrap = (e, sets, own) => {
    const name = e.name.trim();
    const unit = e.unit ?? 'reps';
    const sides = isSides(unit, P.exercises[keyByName(name)]);
    // Ein eingetragener Satz galt „je Seite“: er zählt für links und rechts.
    return { name, unit, sets: sides ? sets.flatMap((s) => [s, { ...s }]) : sets, t: { figure: keyByName(name), ...(own && { tip: tipByName(name, unit) }), ...(sides && { sides }) } };
  };
  draft.exercises = list.map((e) => wrap(e, e.sets, true));
  draft.other = list.map((e) => wrap(e, emptySets(e.sets.length)));
  Object.assign(draft, { guided: true, step: 0, started: Date.now(), duo: { ...duo, show: person() === 'm' ? 0 : 1 } });
  redraw();
  scrollTo(0, 0);
}

const filled = (e) => e.sets.some((s) => s.reps.trim());
/** Ein Satz gilt als erledigt, sobald Wiederholungen eingetragen sind. */
const isDone = (set) => !!set?.reps.trim();
const comma = (n) => String(n).replace('.', ',');
const toKg = (text) => Number(text.trim().replace(',', '.'));
// Deutlich leichter als der Vorschlag ist Aufwärmen und gilt nicht für die nächsten Sätze, außer es steht zweimal da.
const TYPED_MIN = 0.75;

/** Der graue Vorschlag eines Satzes: was er nach dem Abhaken wieder hatte, ein geändertes Gewicht davor, sonst der vom Server. */
function suggestion(exercise, j) {
  const { t, sets } = exercise;
  const base = (k) => {
    const s = t.tip?.sets[k] ?? t.tip?.sets.at(-1);
    return { weight: s?.weight ? comma(s.weight) : '', reps: String(s?.reps ?? t.reps?.[0] ?? '') };
  };
  const own = sets.slice(0, j).findLastIndex((s) => s.weight.trim());
  const last = own >= 0 ? sets[own].weight.trim() : '';
  const planned = base(j).weight;
  const changed = last && toKg(last) !== toKg(base(own).weight)
    && (!planned || toKg(last) >= TYPED_MIN * toKg(planned) || toKg(sets[own - 1]?.weight ?? '') === toKg(last)) && last;
  return { weight: sets[j].was?.weight || changed || base(j).weight, reps: sets[j].was?.reps || base(j).reps };
}

/** Vor dem Speichern: ein erledigter Satz mit leerem Gewicht zeigt den Vorschlag, also wird er auch gespeichert. */
export function fillWeights(list) {
  for (const e of list) e.sets.forEach((s, j) => { if (isDone(s) && !s.weight.trim()) s.weight = suggestion(e, j).weight; });
}

/** Wer ist dran: erster leerer Satz in der Reihenfolge Er, Sie. */
function turn(i) {
  const lists = person() === 'm' ? [[0, draft.exercises[i]], [1, draft.other[i]]] : [[1, draft.other[i]], [0, draft.exercises[i]]];
  const rounds = Math.max(...lists.map(([, e]) => e.sets.length));
  for (let j = 0; j < rounds; j++) {
    for (const [who, e] of lists) if (e.sets[j] && !e.sets[j].reps.trim()) return { who, set: j };
  }
  return null;
}

// --- Pause ---

let ticking;

/** Nach Satz j der Übung i, wenn noch etwas folgt. Zu zweit erst, wenn beide ihn haben. */
function startRest(i, j) {
  const lists = draft.duo ? [draft.exercises, draft.other] : [draft.exercises];
  const rest = draft.exercises[i].t.rest;
  if (!rest || !lists.every((l) => !l[i].sets[j] || isDone(l[i].sets[j]))) return;
  if (i === draft.exercises.length - 1 && lists.every((l) => l[i].sets.every(isDone))) return;
  draft.rest = { end: Date.now() + rest * 1000, total: rest * 1000 };
  store();
}

/** Anzeige der laufenden Pause. draft.rest sind Zeitstempel: übersteht Reload und Tab im Hintergrund. */
function restBar() {
  clearInterval(ticking);
  const time = h('strong', {});
  const fill = h('i', {});
  const paint = (live) => {
    if (draft?.rest && draft.rest.end <= Date.now()) {
      delete draft.rest;
      store();
      if (live) {
        navigator.vibrate?.(200);
        toast('Pause vorbei');
        // Nur bei Übungen auf Zeit: beim Krafttraining soll nicht jede Pause die Musik unterbrechen.
        if (draft.exercises[draft.step]?.unit === 'seconds') beep('rest');
      }
    }
    bar.hidden = !draft?.rest;
    if (!draft?.rest) return;
    const left = Math.ceil((draft.rest.end - Date.now()) / 1000);
    time.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    fill.style.width = `${Math.min(100, (left * 100000) / draft.rest.total)}%`;
  };
  const bar = h('div', { class: 'pause', role: 'timer', 'aria-label': 'Pause' },
    h('span', {}, h('span', {}, 'Pause'), time),
    h('span', { class: 'pauseline', 'aria-hidden': 'true' }, fill),
    h('button', {
      class: 'btn ghost', 'data-key': 'rest15',
      onclick: () => { if (!draft.rest) return; draft.rest.end += 15000; draft.rest.total += 15000; store(); paint(); },
    }, '+15 s'),
    h('button', { class: 'btn', 'data-key': 'restgo', onclick: () => { delete draft.rest; store(); paint(); } }, 'Pause beenden'));
  ticking = setInterval(() => {
    if (!bar.isConnected) { clearInterval(ticking); return awake(false); }
    paint(true);
    awake(!!(draft?.rest || draft?.watch));
  }, 250);
  paint();
  return { bar, paint };
}

// --- Stoppuhr für Übungen auf Zeit ---

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Für den ersten offenen Satz. draft.watch ist ein Zeitstempel: übersteht Reload und Tab im Hintergrund. */
function stopwatch(i, who) {
  const box = h('div', { class: 'card watch', role: 'timer', 'aria-label': 'Stoppuhr' });
  const label = h('span', { class: 'mono' });
  const time = h('strong', {});
  const fill = h('i');
  const status = h('p', { class: 'hint' });
  let ticker;
  const exercise = () => (who ? draft.other : draft.exercises)[i];
  const openSet = () => exercise().sets.findIndex((s) => !isDone(s));
  const running = () => draft.watch?.i === i && draft.watch.who === who && draft.watch.set === openSet();
  const [lo, hi] = exercise().t.reps ?? [];
  const full = Math.max((hi ?? 60) * 1.25, 1);
  const mark = (at) => h('b', { style: `left: ${(at / full) * 100}%`, 'data-label': `${at} s` });
  const gentle = GENTLE.includes(P.exercises[keyByName(exercise().name)]?.group);
  /** Trägt die Zeit in den offenen Satz ein. */
  const enter = (seconds) => {
    const j = openSet();
    const set = exercise().sets[j];
    set.reps = String(seconds);
    delete draft.watch;
    store();
    typed = set; // wie frisch getippt: der Haken bestätigt
    tick(i, who, j, true);
  };
  // Nur aus dem Takt, nie aus paint(): das läuft schon beim Aufbau der Ansicht, ein redraw dort wäre eine Rekursion.
  const check = () => {
    const watch = draft?.watch;
    if (watch?.i !== i || watch.who !== who) return;
    // Der Satz wurde anders erledigt: die verwaiste Uhr würde sonst später von selbst eintragen.
    if (!running()) { delete draft.watch; return store(); }
    if (!hi || watch.rang || Date.now() - watch.start < hi * 1000) return;
    watch.rang = true;
    store();
    beep('hold');
    navigator.vibrate?.(200);
    // Nur sanfte Übungen: bei Plank und Co. kann längeres Halten eine Bestleistung sein.
    if (gentle) enter(hi);
  };
  const button = h('button', {
    class: 'btn wide', 'data-key': `${who ? 'p' : 'e'}${i}watch`,
    onclick: () => {
      const j = openSet();
      if (!running()) {
        unlockSound();
        delete draft.rest; // der nächste Satz läuft, die Pause ist vorbei
        draft.watch = { i, who, set: j, start: Date.now() };
        store();
        return paint();
      }
      enter(Math.max(1, Math.min(1000, Math.round((Date.now() - draft.watch.start) / 1000))));
    },
  });
  const paint = () => {
    if (!draft) return clearInterval(ticker);
    const j = openSet();
    box.hidden = j < 0 || (!!draft.duo && turn(i)?.who !== who);
    if (box.hidden) return;
    const on = running();
    const s = on ? Math.floor((Date.now() - draft.watch.start) / 1000) : 0;
    label.textContent = `Satz ${setName(exercise(), j)}`;
    time.textContent = clock(s);
    fill.style.width = `${Math.min(100, (s / full) * 100)}%`;
    fill.className = lo && s >= lo ? 'ok' : '';
    status.textContent = !on || !lo ? '' : s < lo ? `Noch ${lo - s} s bis zum Ziel.` : s <= hi ? 'Im Zielbereich. Halte durch!' : 'Ziel geschafft!';
    button.textContent = on ? 'Stopp und eintragen' : '▶ Start';
  };
  box.append(label, time, h('div', { class: 'watchbar', 'aria-hidden': 'true' }, fill, lo && [mark(lo), hi > lo && mark(hi)]), status, button);
  box.paint = paint;
  ticker = setInterval(() => {
    if (!box.isConnected) return clearInterval(ticker);
    check();
    paint();
  }, 250);
  return box;
}

// --- Neue Bestleistung mitten im Training ---

let cheering = null; // {i, until, value, before}: übersteht das Neuzeichnen beim Abhaken

function cheerBox() {
  const box = h('div', { class: 'cheer', role: 'status' },
    h('div', { class: 'lv-flash', 'aria-hidden': 'true' }), sparks(20, 130),
    h('strong', {}, 'Neue Bestleistung'), h('b', {}, cheering.value), h('span', {}, `vorher ${cheering.before}`));
  setTimeout(() => { box.parentElement?.classList.remove('cheering'); box.remove(); }, cheering.until - Date.now());
  return box;
}

/** Einmal je Übung, nur eigene Sätze und nicht beim Bearbeiten. */
function cheer(i, who, j) {
  const exercise = draft.exercises[i];
  const { t, sets, unit } = exercise;
  const best = t.tip?.best;
  if (who || draft.id || t.cheered || !best || !isDone(sets[j])) return;
  const weight = Number((sets[j].weight.trim() || suggestion(exercise, j).weight || '0').replace(',', '.'));
  const reps = Number(sets[j].reps);
  if (!(weight > best.weight || (weight === best.weight && reps > best.reps))) return;
  t.cheered = true;
  store();
  cheering = { i, until: Date.now() + 2200, value: setText({ weight, reps }, unit), before: setText(best, unit) };
  const pic = $('[data-who="0"] .fig.big');
  pic?.classList.add('cheering');
  pic?.append(cheerBox());
}

// --- Sätze ---

let typed; // Satz, in dem zuletzt getippt wurde

/** Haken: übernimmt für leere Felder den Vorschlag. Haken weg: die Werte werden wieder zum Vorschlag. */
function tick(i, who, j, fromWatch) {
  const exercise = (who ? draft.other : draft.exercises)[i];
  const set = exercise.sets[j];
  const prefix = who ? 'p' : 'e';
  // Direkt nach dem Tippen gilt der Satz schon als erledigt: der erste Tipp auf den Haken bestätigt, statt aufzuheben.
  const confirm = typed === set;
  typed = null;
  if (isDone(set) && !confirm) {
    set.was = { weight: set.weight, reps: set.reps };
    set.weight = set.reps = '';
    delete set.rested;
    delete draft.rest;
    return redraw(`${prefix}${i}c${j}`);
  }
  const s = suggestion(exercise, j);
  const weight = set.weight.trim() || s.weight;
  const reps = set.reps.trim() || s.reps;
  const needsWeight = P.exercises[keyByName(exercise.name)]?.load === 'kg' && !weight;
  if (needsWeight || !reps) {
    $(`[data-key="${prefix}${i}${needsWeight ? 's' : 'r'}${j}"]`)?.focus();
    return toast(needsWeight ? 'Trag zuerst das Gewicht ein.' : `Trag zuerst die ${exercise.unit === 'seconds' ? 'Sekunden' : 'Wiederholungen'} ein.`, true);
  }
  const rested = set.rested; // beim Tippen schon gestartet: nicht doppelt
  Object.assign(set, { weight, reps, rested: true });
  delete set.was;
  if (!rested) startRest(i, j);
  // Aus der Stoppuhr ist der nächste Handgriff wieder „Start“, der Haken würde am Handy wegscrollen.
  redraw(fromWatch && !draft.duo && !exercise.sets.every(isDone) ? `${prefix}${i}watch`
    : j < exercise.sets.length - 1 ? `${prefix}${i}c${j + 1}` : 'next1');
  cheer(i, who, j);
}

function setTable(exercise, i, who, label, onRest) {
  const prefix = who ? 'p' : 'e';
  const seconds = exercise.unit === 'seconds';
  const info = P.exercises[keyByName(exercise.name)];
  const kg = info?.load !== 'bodyweight' || exercise.sets.some((s) => s.weight) || !!exercise.t.tip?.sets.some((s) => s.weight);
  const { sides } = exercise.t;
  const cls = `setrow${kg ? '' : ' nokg'}${sides ? ' sides' : ''}`;
  return [
    h('div', { class: `${cls} mono` }, h('span', {}, 'Satz'), kg && h('span', {}, 'kg'),
      h('span', {}, `${seconds ? 'Sek.' : 'Wdh.'}${info?.per_side && !sides ? ' je Seite' : ''}`), h('span', {}, 'Fertig')),
    exercise.sets.map((set, j) => {
      const nr = setName(exercise, j);
      const reps = textInput(set, 'reps', { inputmode: 'numeric', maxlength: 4, 'aria-label': `${label} Satz ${nr} ${seconds ? 'Sekunden' : 'Wiederholungen'}`, 'data-key': `${prefix}${i}r${j}` });
      // change statt input: die Pause soll erst beginnen, wenn die Zahl fertig getippt ist.
      const weight = kg && textInput(set, 'weight', { inputmode: 'decimal', maxlength: 8, 'aria-label': `${label} Satz ${nr} Gewicht in kg`, 'data-key': `${prefix}${i}s${j}` });
      if (weight) weight.addEventListener('change', () => cheer(i, who, j));
      reps.addEventListener('change', () => {
        cheer(i, who, j);
        if (!isDone(set)) return delete set.rested;
        if (set.rested) return;
        set.rested = true;
        store();
        startRest(i, j);
        onRest();
      });
      return h('div', { class: cls, 'data-set': String(j), oninput: () => { typed = set; } },
        h('b', {}, nr),
        weight,
        reps,
        h('button', { class: 'check', 'data-key': `${prefix}${i}c${j}`, 'aria-label': `${label} Satz ${nr} fertig`, onclick: () => tick(i, who, j) }, '✓'));
    }),
  ];
}

/** Haken, Hervorhebung, Vorschläge und „dran“ nachziehen, ohne beim Tippen neu zu zeichnen. */
function refresh(root, i) {
  const lists = draft.duo ? [draft.exercises, draft.other] : [draft.exercises];
  for (const el of root.querySelectorAll('.watch')) el.paint();
  for (const box of root.querySelectorAll('[data-who]')) {
    const exercise = lists[Number(box.dataset.who)][i];
    const open = exercise.sets.findIndex((s) => !isDone(s));
    box.querySelectorAll('[data-set]').forEach((row, j) => {
      const done = isDone(exercise.sets[j]);
      row.classList.toggle('ok', done);
      row.classList.toggle('now', j === open);
      row.querySelector('.check').setAttribute('aria-pressed', String(done));
      const hint = suggestion(exercise, j);
      const [weight, reps] = [row.querySelector('[inputmode=decimal]'), row.querySelector('[inputmode=numeric]')];
      if (weight) weight.placeholder = hint.weight;
      reps.placeholder = hint.reps;
    });
  }
  draft.exercises.forEach((e, k) => {
    const el = root.querySelector(`[data-key="step${k}"]`);
    const done = filled(e) || (draft.duo && filled(draft.other[k]));
    el.classList.toggle('ok', !!done);
    el.querySelector('.nr').textContent = done ? `✓${k + 1}` : String(k + 1);
    el.setAttribute('aria-label', `Übung ${k + 1}: ${e.name}${done ? ', eingetragen' : ''}`);
  });
  root.querySelector('[data-key=next1]').classList.toggle('ghost', !lists.every((l) => l[i].sets.every(isDone)));
  if (!draft.duo) return;
  const now = turn(i);
  for (const el of root.querySelectorAll('[data-who]')) {
    const mine = now?.who === Number(el.dataset.who);
    el.classList.toggle('dran', mine);
    el.querySelector('.turnbadge').textContent = !now ? 'Fertig' : mine ? `Dran: Satz ${setName(lists[now.who][i], now.set)}` : 'Pause';
  }
  for (const el of root.querySelectorAll('[data-tab]')) el.classList.toggle('dran', now?.who === Number(el.dataset.tab));
}

// --- Übung wechseln ---

const confirmLoss = async (current, title, yes) =>
  !current.sets.some((s) => s.weight || s.reps) || ask(title, 'Die eingetragenen Sätze gehen verloren.', yes);

async function swap(list, i) {
  const current = list[i];
  if (!(await confirmLoss(current, 'Übung tauschen?', 'Tauschen'))) return false;
  const { alt, ...t } = current.t;
  // Der Hinweis gehört nur zur Hauptübung: er bleibt bei ihr im Entwurf.
  list[i] = { ...alt, sets: roundSets(roundsOf(current), alt.t.sides), t: { ...alt.t, alt: { ...current, sets: [], t } } };
  return true;
}

/** „Andere Übung“: Satzzahl und Pause bleiben, das Ziel nur bei gleicher Einheit. */
async function replace(list, i, who) {
  const pick = await pickExercise(who ? other(person()) : person(), true);
  const current = list[i];
  if (!pick || !(await confirmLoss(current, 'Andere Übung?', 'Ersetzen'))) return false;
  const name = P.exercises[pick.exercise]?.name ?? pick.name;
  const unit = P.exercises[pick.exercise]?.unit ?? unitByName(name);
  const { reps, rest, optional, core } = current.t;
  const sides = isSides(unit, P.exercises[pick.exercise ?? keyByName(name)]);
  list[i] = {
    name, unit, sets: roundSets(roundsOf(current), sides),
    t: { figure: pick.exercise ?? keyByName(name), ...(unit === current.unit && { reps }), rest, hint: '', optional, core, ...(!who && { tip: tipByName(name, unit) }), ...(sides && { sides }) },
  };
  return true;
}

// --- Ansicht ---

const sheet = (className, title, ...body) => {
  const dialog = modal(className, h('h2', {}, title), body,
    h('button', { type: 'button', class: 'btn ghost wide', autofocus: true, onclick: () => dialog.close() }, 'Zurück'));
  dialog.scrollTop = 0;
};

function lastText({ last }, unit) {
  const [first] = last;
  if (first.weight > 0 && last.every((s) => s.weight === first.weight)) {
    return `${num(first.weight)} kg × ${last.map((s) => s.reps).join(' · ')}${unit === 'seconds' ? ' s' : ''}`;
  }
  return last.map((s) => setText(s, unit)).join(' · ');
}

function tipBox(tip, exercise) {
  const { unit, t } = exercise;
  const part = (label, text, cls = '') => h('div', {}, h('span', { class: 'hint' }, label), h('strong', { class: cls }, text.replaceAll(' kg', '\u00a0kg')));
  const advice = tip.up && t.reps && tipAdvice(tip, t.reps[1]);
  return h('div', { class: 'card tipbox' },
    h('div', { class: 'two' },
      part(`Letztes Mal, ${niceDay(tip.date, { day: '2-digit', month: '2-digit' })}`, lastText(tip, unit)),
      tip.best && part('Bestleistung', setText(tip.best, unit), 'gold')),
    advice && h('p', {}, h('strong', {}, advice[0]), ' ', advice[1]));
}

function tipAdvice(tip, hi) {
  const all = `alle ${tip.need} Sätze bei ${hi}`;
  if (tip.up === 'kg') return ['Bereit für mehr:', `Alle Sätze bei ${hi}. Nimm heute ${num(Math.max(...tip.sets.map((s) => s.weight)))}\u00a0kg.`];
  if (tip.up === 'reps') return ['Bereit für mehr:', `Alle Sätze bei ${hi}. Senk langsamer ab (3 Sekunden) oder nimm eine schwerere Variante.`];
  if (tip.up === 'rep') return ['Heute 1 Wiederholung mehr:', tip.more ? `Mehr Gewicht gibt es, wenn ${all} sind.` : `Dein Ziel: ${all}.`];
  if (tip.up === 'sets') return ['Fast bereit:', `Schaff heute ${all}, dann ${tip.more ? 'gibt es mehr Gewicht' : 'wird es schwerer'}.`];
  return ['Nach der Pause:', tip.last.some((s) => s.weight > 0) ? 'Starte mit dem alten Gewicht oder etwas weniger.' : 'Starte ruhig, auch mit weniger Wiederholungen.'];
}

/** Karte einer Person für die aktuelle Übung. who: 0 = ich, 1 = Partner. */
function card(i, who, plan, onRest) {
  const list = who ? draft.other : draft.exercises;
  const exercise = list[i];
  const { t } = exercise;
  const info = P.exercises[keyByName(exercise.name)]; // Ausführung nur, wenn Name und Katalog passen
  const side = who ? other(person()) : person();
  const prefix = who ? 'p' : 'e';
  const owner = draft.duo ? (who ? draft.duo.partner : 'Du') : '';
  const tip = who ? null : t.tip;
  // Werte des Partners kennt dieses Gerät nicht.
  const last = who || tip ? '' : lastValues(exercise.name, exercise.unit);
  // Kein Satz zuhause (feste Hanteln) oder wenn der Hinweis schon ein Gewicht nennt.
  const pickWeight = info?.load === 'kg' && plan?.place !== 'home' && !/\d[\s-]*kg/i.test(t.hint ?? '') && !tip && !last.startsWith('Letztes Mal');
  const link = (label, key, onclick) => h('button', { class: 'textlink', 'data-key': key, onclick }, label);
  const care = () => {
    const box = careInfo(plan);
    sheet('sheet info', box.querySelector('summary').textContent, box.querySelector('div'));
  };
  const meta = [draft.starter && 'Einstiegsphase (ein Satz weniger)', t.rest != null && `Pause ${t.rest} s`, t.optional && 'Optional']
    .filter(Boolean).join(' · ');
  const picture = fig(t.figure, side, 'big', exercise.name);
  const more = t.sides ? 2 : 1;
  // Die Uhr der alten Übung darf nicht in die neue eintragen.
  const changed = (key) => {
    if (draft.watch?.i === i && draft.watch.who === who) delete draft.watch;
    redraw(key);
  };
  if (!who && cheering?.i === i && cheering.until > Date.now()) {
    picture.classList.add('cheering');
    picture.append(cheerBox());
  }
  return h('section', { class: 'focus', 'data-who': String(who) },
    owner && h('p', { class: 'row spread' }, h('strong', { class: 'owner' }, `${owner} · ${PERSON[side]}`), h('span', { class: 'badge turnbadge' })),
    h('div', { class: 'focuspic' }, picture,
      h('div', { class: 'exhead' },
        h('div', { class: 'extitle' }, h('h2', {}, exercise.name), meta && h('span', { class: 'hint' }, meta)),
        h('p', { class: 'target' }, targetText(roundsOf(exercise), t.reps, exercise.unit, info?.per_side)),
        h('div', { class: 'exlinks' },
          info && link('So geht’s', `${prefix}${i}how`, () => sheet('sheet howto info', exercise.name,
            fig(t.figure, side, 'big', exercise.name), t.hint && h('p', { class: 'hint' }, t.hint), info.load_hint && h('p', { class: 'hint' }, `kg: ${info.load_hint}`), howTo(info))),
          i === 0 && !who && link(isGentle(plan) ? careInfo(plan).querySelector('summary').textContent : 'Aufwärmen', 'warmup', care)))),
    h('div', { class: 'focusbody' },
    // Mit Vorwerten zählt der Platz: der Hinweis steht dann unter „So geht’s“.
    (!tip || !info) && t.hint && h('p', { class: 'hint' }, t.hint),
    tip && tipBox(tip, exercise),
    last.startsWith('Letztes Mal') && h('p', { class: 'hint' }, last),
    pickWeight && h('p', { class: 'hint' }, `Wähle ein Gewicht, bei dem am Satzende noch ${draft.starter ? 'etwa 4' : '2–3'} saubere Wiederholungen möglich wären.`),
    exercise.unit === 'seconds' && stopwatch(i, who),
    setTable(exercise, i, who, owner ? `${owner}: ${exercise.name}` : exercise.name, onRest),
    h('p', { class: 'hint' }, 'Der Haken übernimmt den Vorschlag. Antippen ändert ihn.'),
    h('div', { class: 'row' },
      h('button', {
        class: 'btn ghost', 'data-key': `${prefix}${i}add`, disabled: exercise.sets.length + more > 50,
        onclick: () => { exercise.sets.push(...emptySets(more)); redraw(`${prefix}${i}add`); },
      }, '+ Satz'),
      h('button', {
        class: 'btn ghost', 'data-key': `${prefix}${i}other`,
        onclick: async () => { if (await replace(list, i, who)) changed(`${prefix}${i}other`); },
      }, 'Andere Übung'),
      t.alt && h('button', {
        class: 'btn ghost', 'data-key': `${prefix}${i}swap`,
        onclick: async () => { if (await swap(list, i)) changed(`${prefix}${i}swap`); },
      }, `Tauschen: ${t.alt.name}`))));
}

function jump(i) {
  delete draft.finish;
  const step = Math.max(0, Math.min(i, draft.exercises.length - 1));
  if (step !== draft.step) delete draft.watch; // bei der Rückkehr hätte niemand die Zeit gehalten
  draft.step = step;
  if (draft.duo) draft.duo.show = turn(draft.step)?.who ?? 0;
  redraw();
  $('.stepper [aria-current]')?.focus({ preventScroll: true });
  scrollTo(0, 0);
}

function finish() {
  draft.finish = true;
  delete draft.watch;
  redraw();
  $('#view').focus({ preventScroll: true });
  scrollTo(0, 0);
}

function coreAppend() {
  const core = P.plans.find((p) => p.key === P.core);
  const { next, starter } = P.state[core.key];
  return h('div', { class: 'card row core' }, h('span', { class: 'mono' }, 'Core anhängen'),
    core.days.map((d) => h('button', {
      class: 'pill', 'data-key': `core-${d.key}`,
      onclick: () => {
        const at = draft.exercises.length;
        const who = person();
        const items = (side) => withTips(dayItems(d, side, starter), side, core.place).map((x) => ({ ...x, t: { ...x.t, core: true } }));
        draft.exercises.push(...items(who));
        draft.other?.push(...items(other(who)));
        draft.core = d.key;
        toast(`${d.name} angehängt.`);
        jump(at);
      },
    }, d.key === next ? `★ ${d.name}` : d.name)));
}

/** Minuten seit dem Start; ohne Wert oder nach 5 Stunden (vergessen zu beenden) null. */
function minutes() {
  const m = draft.started ? Math.floor((Date.now() - draft.started) / 60000) : 300;
  return m < 300 ? m : null;
}

/** Abschluss: was ist eingetragen, was fehlt, dann speichern. */
function finishView(plan) {
  const who = person();
  const counts = draft.exercises.map((e, k) => [e, draft.other?.[k]].filter(Boolean).map((x) => x.sets.filter(isDone).length));
  const of = (e, n) => `${n} von ${e.sets.length} ${e.sets.length === 1 ? 'Satz' : 'Sätzen'}`;
  const total = counts.flat().reduce((a, b) => a + b, 0);
  const empty = counts.filter((c) => !c.some(Boolean)).length;
  const sets = (n) => `${n} ${n === 1 ? 'Satz' : 'Sätze'}`;
  const min = minutes();
  return h('div', { class: 'finish' },
    h('h1', {}, 'Fertig für heute?'),
    h('p', { class: 'hint' }, [draft.name, min !== null && `${min} Min.`, sets(total)].filter(Boolean).join(' · ')),
    metaRow(),
    h('ul', { class: 'finishlist' }, draft.exercises.map((e, k) => {
      const done = counts[k].some(Boolean);
      const all = [e, draft.other?.[k]].filter(Boolean).every((x) => x.sets.every(isDone));
      return h('li', { class: done ? 'card exrow' : 'card exrow open' },
        fig(e.t.figure, who, 'thumb'),
        h('div', {}, h('strong', {}, e.name),
          h('span', { class: 'hint' }, !done ? 'noch leer'
            : draft.duo ? `Du ${of(e, counts[k][0])} · ${draft.duo.partner} ${of(draft.other[k], counts[k][1])}` : of(e, counts[k][0]))),
        all ? h('span', { class: 'tick', role: 'img', 'aria-label': 'vollständig' }, '✓')
          : h('button', { class: 'btn ghost', 'data-key': `fill${k}`, 'aria-label': `${e.name} ${done ? 'weiter' : 'eintragen'}`, onclick: () => jump(k) }, done ? 'Weiter' : 'Eintragen'));
    })),
    !draft.core && !draft.id && plan?.key !== P.core && !isGentle(plan) && coreAppend(),
    draftActions(
      !empty || empty === counts.length ? 'Training speichern' : empty === 1 ? 'Speichern ohne die leere Übung' : `Speichern ohne die ${empty} leeren`,
      'Training verwerfen',
      h('button', { class: 'btn ghost wide', 'data-key': 'resume', onclick: () => jump(draft.step) }, 'Weiter trainieren')));
}

export function guidedView() {
  const count = draft.exercises.length;
  draft.step = Math.max(0, Math.min(draft.step, count - 1));
  const i = draft.step;
  const plan = P.plans.find((p) => p.key === draft.plan);
  if (draft.finish) return [finishView(plan)];
  const who = person();
  const order = who === 'm' ? [0, 1] : [1, 0];
  const rest = restBar();

  const cards = draft.duo
    ? order.map((k) => {
      const el = card(i, k, plan, rest.paint);
      el.classList.toggle('show', draft.duo.show === k);
      return el;
    })
    : [card(i, 0, plan, rest.paint)];
  const min = minutes();
  const since = min === null ? '' : min < 1 ? 'Gerade gestartet' : `Läuft seit ${min} Min.`;
  // Bild und Name sieht man nur in der Liste am Desktop.
  const stepper = h('nav', { class: 'stepper', 'aria-label': 'Übungen' }, draft.exercises.map((e, k) => h('button', {
    class: 'pill', 'data-key': `step${k}`, 'aria-current': k === i ? 'step' : null, onclick: () => jump(k),
  }, !draft.duo && fig(e.t.figure, who, 'thumb'), h('span', { class: 'name', 'aria-hidden': 'true' }, e.name), h('span', { class: 'nr' }))));
  const root = h('div', { class: `workout${draft.duo ? '' : ' solo'}` },
    h('header', { class: 'workhead' },
      h('div', {}, h('h1', {}, draft.name),
        h('p', { class: 'mono' }, [since, draft.duo && `Duo mit ${draft.duo.partner}`].filter(Boolean).join(' · '))),
      h('button', { class: 'btn ghost', 'data-key': 'finish', onclick: finish }, 'Beenden')),
    stepper,
    draft.duo && h('div', { class: 'row duotabs' }, order.map((k) => h('button', {
      class: 'pill', 'data-tab': String(k), 'data-key': `tab${k}`, 'aria-pressed': String(draft.duo.show === k),
      onclick: () => { draft.duo.show = k; redraw(`tab${k}`); },
    }, k ? draft.duo.partner : 'Du'))),
    h('div', { class: draft.duo ? 'stage duo' : 'stage' }, cards),
    h('div', { class: 'dock' },
      rest.bar,
      h('div', { class: 'row stepnav' },
        h('button', { class: 'btn ghost', 'data-key': 'back1', disabled: i === 0, onclick: () => jump(i - 1) }, 'Zurück'),
        h('button', { class: 'btn', 'data-key': 'next1', onclick: () => (i === count - 1 ? finish() : jump(i + 1)) },
          i === count - 1 ? 'Fertig ›' : 'Nächste Übung ›'))));
  root.addEventListener('input', () => refresh(root, i));
  refresh(root, i);
  // Die aktuelle Nummer sichtbar halten, sobald die Leiste im Dokument ist.
  requestAnimationFrame(() => {
    const current = stepper.children[i];
    stepper.scrollLeft = current.offsetLeft - (stepper.clientWidth - current.offsetWidth) / 2;
  });
  return [root];
}
