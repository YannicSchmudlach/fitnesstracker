// Geführtes Training (eine Übung im Mittelpunkt), allein oder zu zweit an einem Gerät.
import { trainingOf } from './art.js';
import { careInfo, fig, howTo, isGentle, keyByName, loadPlans, P, PERSON, person, setText, targetText, tipByName, tipOf, unitByName } from './catalog.js';
import { pickExercise } from './plans.js';
import { draft, draftActions, emptySets, lastValues, metaRow, redraw, start, store, textInput } from './training.js';
import { $, api, ask, attempt, h, modal, niceDay, num, once, today, toast } from './ui.js';
import { resetUnit } from './week.js';

const fewer = (sets, starter) => (starter ? Math.max(1, sets - 1) : sets);

/** Eine Planübung als Eingabekarte. t merkt Ziel und Bild im Entwurf. */
function item(x, rest, starter) {
  const e = P.exercises[x.exercise];
  const unit = e?.unit ?? 'reps';
  const out = {
    name: e?.name ?? x.name, unit, sets: emptySets(fewer(x.sets, starter)),
    t: { figure: x.exercise ?? x.figure ?? keyByName(x.name), reps: x.reps, rest, hint: x.hint ?? '', optional: !!x.optional },
  };
  if (x.alternative) out.t.alt = item({ ...x, exercise: x.alternative, name: '', alternative: null, hint: '', optional: false }, rest, starter);
  return out;
}

const dayItems = (day, who, starter) => day.exercises.map((x) => (x.m ? item(x[who], x.rest, starter) : item(x, x.rest, starter)));
const other = (who) => (who === 'm' ? 'f' : 'm');
/** Vorschläge gibt es nur aus den eigenen Trainings, nicht für den Partner. */
function withTips(items, who, place) {
  if (who !== person()) return items;
  for (const x of items.flatMap((i) => (i.t.alt ? [i, i.t.alt] : [i]))) x.t.tip = tipOf(x.name, x.unit, x.t.reps, place);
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
};

/** Von „Heute“ aus ein fertiges Training zur Quest wählen und sofort starten. */
export const pickTraining = once(async (quest, edit) => {
  if (!(await attempt(loadPlans))) return;
  const kind = trainingOf(quest);
  const [title, fits] = PICKS[kind];
  const day = (plan, d) => h('li', {}, h('button', {
    class: 'card exrow', 'data-key': `pick-${plan.key}-${d.key}`,
    onclick: async (e) => {
      if (e.detail > 1) return; // zweiter Klick eines Doppelklicks auf die Karte träfe das neue Blatt
      dialog.close();
      if (await startDay(plan, d.key, null, quest.id)) location.hash = 'training';
    },
  }, fig(d.exercises[0].exercise ?? d.exercises[0].figure, person(), 'thumb'),
  h('span', {}, h('strong', {}, d.name),
    h('span', { class: 'mono' }, `${d.exercises.length} ${d.exercises.length === 1 ? 'Übung' : 'Übungen'} · ca. ${d.minutes} Min.`))));
  const dialog = modal('sheet',
    h('h2', {}, `${title}: Was machst du heute?`),
    P.plans.filter((p) => !p.own && fits(p)).map((plan) => [
      h('h3', { class: 'label' }, plan.name),
      (kind === 'tractus' || kind === 'feet') && h('p', { class: 'hint' }, plan.summary), // Warnhinweise, Einstieg, Zubehör
      h('ul', { class: 'picklist' }, plan.days.map((d) => day(plan, d))),
    ]),
    h('button', { class: 'btn ghost wide', onclick: () => { dialog.close(); edit(); } }, 'Quest bearbeiten'),
    h('button', { class: 'btn ghost wide', onclick: () => dialog.close() }, 'Abbrechen'));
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
    return { name, unit, sets, t: { figure: keyByName(name), ...(own && { tip: tipByName(name, unit) }) } };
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

/** Der graue Vorschlag eines Satzes: was er nach dem Abhaken wieder hatte, ein geändertes Gewicht davor, sonst der vom Server. */
function suggestion(exercise, j) {
  const { t, sets } = exercise;
  const base = (k) => {
    const s = t.tip?.sets[k] ?? t.tip?.sets.at(-1);
    return { weight: s?.weight ? comma(s.weight) : '', reps: String(s?.reps ?? t.reps?.[0] ?? '') };
  };
  const own = sets.slice(0, j).findLastIndex((s) => s.weight.trim());
  const changed = own >= 0 && sets[own].weight.trim() !== base(own).weight && sets[own].weight.trim();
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
      if (live) { navigator.vibrate?.(200); toast('Pause vorbei'); }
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
    h('button', { class: 'btn', 'data-key': 'restgo', onclick: () => { delete draft.rest; store(); paint(); } }, 'Los'));
  ticking = setInterval(() => (bar.isConnected ? paint(true) : clearInterval(ticking)), 250);
  paint();
  return { bar, paint };
}

// --- Sätze ---

let typed; // Satz, in dem zuletzt getippt wurde

/** Haken: übernimmt für leere Felder den Vorschlag. Haken weg: die Werte werden wieder zum Vorschlag. */
function tick(i, who, j) {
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
    return toast(needsWeight ? 'Trag zuerst das Gewicht ein.' : 'Trag zuerst die Wiederholungen ein.', true);
  }
  const rested = set.rested; // beim Tippen schon gestartet: nicht doppelt
  Object.assign(set, { weight, reps, rested: true });
  delete set.was;
  if (!rested) startRest(i, j);
  redraw(j < exercise.sets.length - 1 ? `${prefix}${i}c${j + 1}` : 'next1');
}

function setTable(exercise, i, who, label, onRest) {
  const prefix = who ? 'p' : 'e';
  const seconds = exercise.unit === 'seconds';
  const info = P.exercises[keyByName(exercise.name)];
  const kg = info?.load !== 'bodyweight' || exercise.sets.some((s) => s.weight) || !!exercise.t.tip?.sets.some((s) => s.weight);
  const cls = kg ? 'setrow' : 'setrow nokg';
  return [
    h('div', { class: `${cls} mono` }, h('span', {}, 'Satz'), kg && h('span', {}, 'kg'),
      h('span', {}, `${seconds ? 'Sek.' : 'Wdh.'}${info?.per_side ? ' je Seite' : ''}`), h('span', {}, 'Fertig')),
    exercise.sets.map((set, j) => {
      const reps = textInput(set, 'reps', { inputmode: 'numeric', maxlength: 4, 'aria-label': `${label} Satz ${j + 1} ${seconds ? 'Sekunden' : 'Wiederholungen'}`, 'data-key': `${prefix}${i}r${j}` });
      // change statt input: die Pause soll erst beginnen, wenn die Zahl fertig getippt ist.
      reps.addEventListener('change', () => {
        if (!isDone(set)) return delete set.rested;
        if (set.rested) return;
        set.rested = true;
        store();
        startRest(i, j);
        onRest();
      });
      return h('div', { class: cls, 'data-set': String(j), oninput: () => { typed = set; } },
        h('b', {}, String(j + 1)),
        kg && textInput(set, 'weight', { inputmode: 'decimal', maxlength: 8, 'aria-label': `${label} Satz ${j + 1} Gewicht in kg`, 'data-key': `${prefix}${i}s${j}` }),
        reps,
        h('button', { class: 'check', 'data-key': `${prefix}${i}c${j}`, 'aria-label': `${label} Satz ${j + 1} fertig`, onclick: () => tick(i, who, j) }, '✓'));
    }),
  ];
}

/** Haken, Hervorhebung, Vorschläge und „dran“ nachziehen, ohne beim Tippen neu zu zeichnen. */
function refresh(root, i) {
  const lists = draft.duo ? [draft.exercises, draft.other] : [draft.exercises];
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
    el.textContent = done ? `✓${k + 1}` : String(k + 1);
    el.setAttribute('aria-label', `Übung ${k + 1}: ${e.name}${done ? ', eingetragen' : ''}`);
  });
  root.querySelector('[data-key=next1]').classList.toggle('ghost', !lists.every((l) => l[i].sets.every(isDone)));
  if (!draft.duo) return;
  const now = turn(i);
  for (const el of root.querySelectorAll('[data-who]')) {
    const mine = now?.who === Number(el.dataset.who);
    el.classList.toggle('dran', mine);
    el.querySelector('.turnbadge').textContent = !now ? 'Fertig' : mine ? `Dran: Satz ${now.set + 1}` : 'Pause';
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
  list[i] = { ...alt, sets: emptySets(current.sets.length), t: { ...alt.t, alt: { ...current, sets: [], t } } };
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
  list[i] = {
    name, unit, sets: emptySets(current.sets.length),
    t: { figure: pick.exercise ?? keyByName(name), ...(unit === current.unit && { reps }), rest, hint: '', optional, core, ...(!who && { tip: tipByName(name, unit) }) },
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
  return h('div', { class: 'card tipbox' },
    h('div', { class: 'two' },
      part(`Letztes Mal, ${niceDay(tip.date, { day: '2-digit', month: '2-digit' })}`, lastText(tip, unit)),
      tip.best && part('Bestleistung', setText(tip.best, unit), 'gold')),
    tip.up && t.reps && h('p', {}, h('strong', {}, 'Bereit für mehr: '), `Alle Sätze bei ${t.reps[1]}. `,
      tip.up === 'kg' ? `Nimm heute ${num(tip.sets[0].weight)}\u00a0kg.` : 'Senk langsamer ab (3 Sekunden) oder nimm eine schwerere Variante.'));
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
  return h('section', { class: 'focus', 'data-who': String(who) },
    owner && h('p', { class: 'row spread' }, h('strong', { class: 'owner' }, `${owner} · ${PERSON[side]}`), h('span', { class: 'badge turnbadge' })),
    fig(t.figure, side, 'big', exercise.name),
    h('div', { class: 'exhead' },
      h('div', { class: 'extitle' }, h('h2', {}, exercise.name), meta && h('span', { class: 'hint' }, meta)),
      h('p', { class: 'target' }, targetText(exercise.sets.length, t.reps, exercise.unit, info?.per_side)),
      h('div', { class: 'exlinks' },
        info && link('So geht’s', `${prefix}${i}how`, () => sheet('sheet howto info', exercise.name,
          fig(t.figure, side, 'big', exercise.name), t.hint && h('p', { class: 'hint' }, t.hint), info.load_hint && h('p', { class: 'hint' }, `kg: ${info.load_hint}`), howTo(info))),
        i === 0 && !who && link(isGentle(plan) ? careInfo(plan).querySelector('summary').textContent : 'Aufwärmen', 'warmup', care))),
    // Mit Vorwerten zählt der Platz: der Hinweis steht dann unter „So geht’s“.
    (!tip || !info) && t.hint && h('p', { class: 'hint' }, t.hint),
    tip && tipBox(tip, exercise),
    last.startsWith('Letztes Mal') && h('p', { class: 'hint' }, last),
    pickWeight && h('p', { class: 'hint' }, `Wähle ein Gewicht, bei dem am Satzende noch ${draft.starter ? 'etwa 4' : '2–3'} saubere Wiederholungen möglich wären.`),
    setTable(exercise, i, who, owner ? `${owner}: ${exercise.name}` : exercise.name, onRest),
    h('p', { class: 'hint' }, 'Der Haken übernimmt den Vorschlag. Antippen ändert ihn.'),
    h('div', { class: 'row' },
      h('button', {
        class: 'btn ghost', 'data-key': `${prefix}${i}add`, disabled: exercise.sets.length >= 50,
        onclick: () => { exercise.sets.push(...emptySets(1)); redraw(`${prefix}${i}add`); },
      }, '+ Satz'),
      h('button', {
        class: 'btn ghost', 'data-key': `${prefix}${i}other`,
        onclick: async () => { if (await replace(list, i, who)) redraw(`${prefix}${i}other`); },
      }, 'Andere Übung'),
      t.alt && h('button', {
        class: 'btn ghost', 'data-key': `${prefix}${i}swap`,
        onclick: async () => { if (await swap(list, i)) redraw(`${prefix}${i}swap`); },
      }, `Tauschen: ${t.alt.name}`)));
}

function jump(i) {
  delete draft.finish;
  draft.step = Math.max(0, Math.min(i, draft.exercises.length - 1));
  if (draft.duo) draft.duo.show = turn(draft.step)?.who ?? 0;
  redraw();
  $('.stepper [aria-current]')?.focus({ preventScroll: true });
  scrollTo(0, 0);
}

function finish() {
  draft.finish = true;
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
      return h('li', { class: done ? 'card exrow' : 'card exrow open' },
        fig(e.t.figure, who, 'thumb'),
        h('div', {}, h('strong', {}, e.name),
          h('span', { class: 'hint' }, !done ? 'noch leer' : draft.duo ? `Du ${counts[k][0]} · ${draft.duo.partner} ${sets(counts[k][1])}` : sets(counts[k][0]))),
        done ? h('span', { class: 'tick', role: 'img', 'aria-label': 'eingetragen' }, '✓')
          : h('button', { class: 'btn ghost', 'data-key': `fill${k}`, 'aria-label': `${e.name} eintragen`, onclick: () => jump(k) }, 'Eintragen'));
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
  const stepper = h('nav', { class: 'stepper', 'aria-label': 'Übungen' }, draft.exercises.map((e, k) => h('button', {
    class: 'pill', 'data-key': `step${k}`, 'aria-current': k === i ? 'step' : null, onclick: () => jump(k),
  })));
  const root = h('div', { class: 'workout' },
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
