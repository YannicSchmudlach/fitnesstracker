// Geführtes Training (eine Übung im Mittelpunkt), allein oder zu zweit an einem Gerät.
import { trainingOf } from './art.js';
import { careInfo, fig, howTo, isGentle, keyByName, loadPlans, P, PERSON, person, targetText } from './catalog.js';
import { draft, draftActions, emptySets, lastValues, metaRow, redraw, setRows, start } from './training.js';
import { $, api, ask, attempt, h, modal, once, today, toast } from './ui.js';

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
/** Ein Plan für eine Person: die Hinweise (Startgewichte) gelten nicht für die andere. */
function sideItems(plan, day, who, starter) {
  const items = dayItems(day, who, starter);
  if ((plan.for === 'm' || plan.for === 'f') && plan.for !== who) for (const x of items) x.t.hint = '';
  return items;
}

/** duo: {partner} oder nichts. quest: ID der Wochen-Quest, die das Speichern abhakt. */
export async function startDay(plan, dayKey, duo, quest) {
  const day = plan.days.find((d) => d.key === dayKey);
  const { starter } = P.state[plan.key];
  const who = person();
  const started = await start({
    date: today(), name: day.name, guided: true, step: 0, plan: plan.key, plan_day: day.key, starter, ...(quest && { quest }),
    exercises: sideItems(plan, day, who, starter),
    ...(duo && { duo: { ...duo, show: who === 'm' ? 0 : 1 }, other: sideItems(plan, day, other(who), starter) }),
  });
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
  const wrap = (e, sets) => ({ name: e.name.trim(), unit: e.unit ?? 'reps', sets, t: { figure: keyByName(e.name) } });
  draft.exercises = list.map((e) => wrap(e, e.sets));
  draft.other = list.map((e) => wrap(e, emptySets(e.sets.length)));
  Object.assign(draft, { guided: true, step: 0, duo: { ...duo, show: person() === 'm' ? 0 : 1 } });
  redraw();
  scrollTo(0, 0);
}

const filled = (e) => e.sets.some((s) => s.reps.trim());

/** Wer ist dran: erster leerer Satz in der Reihenfolge Er, Sie. */
function turn(i) {
  const lists = person() === 'm' ? [[0, draft.exercises[i]], [1, draft.other[i]]] : [[1, draft.other[i]], [0, draft.exercises[i]]];
  const rounds = Math.max(...lists.map(([, e]) => e.sets.length));
  for (let j = 0; j < rounds; j++) {
    for (const [who, e] of lists) if (e.sets[j] && !e.sets[j].reps.trim()) return { who, set: j };
  }
  return null;
}

async function swap(list, i) {
  const current = list[i];
  if (current.sets.some((s) => s.weight || s.reps) && !(await ask('Übung tauschen?', 'Die eingetragenen Sätze gehen verloren.', 'Tauschen'))) return false;
  const { alt, ...t } = current.t;
  // Der Hinweis gehört nur zur Hauptübung: er bleibt bei ihr im Entwurf.
  list[i] = { ...alt, sets: emptySets(current.sets.length), t: { ...alt.t, alt: { ...current, sets: [], t } } };
  return true;
}

/** Karte einer Person für die aktuelle Übung. who: 0 = ich, 1 = Partner. */
function card(i, who) {
  const list = who ? draft.other : draft.exercises;
  const exercise = list[i];
  const { t } = exercise;
  const info = P.exercises[keyByName(exercise.name)]; // Ausführung nur, wenn Name und Katalog passen
  const side = who ? other(person()) : person();
  const prefix = who ? 'p' : 'e';
  const owner = draft.duo ? (who ? draft.duo.partner : 'Du') : '';
  // Werte des Partners kennt dieses Gerät nicht.
  const last = who ? '' : lastValues(exercise.name, exercise.unit);
  const home = P.plans.find((p) => p.key === draft.plan)?.place === 'home';
  // Kein Satz zuhause (feste Hanteln) oder wenn der Hinweis schon ein Gewicht nennt.
  const pickWeight = info?.load === 'kg' && !home && !/\d[\s-]*kg/i.test(t.hint ?? '') && !last.startsWith('Letztes Mal');
  return h('section', { class: 'exercise focus', 'data-who': String(who) },
    owner && h('p', { class: 'row spread' }, h('strong', { class: 'owner' }, `${owner} · ${PERSON[side]}`), h('span', { class: 'badge turnbadge' })),
    fig(t.figure, side, 'big', exercise.name),
    h('h2', {}, exercise.name),
    h('p', { class: 'target' }, targetText(exercise.sets.length, t.reps, exercise.unit, info?.per_side)),
    h('p', { class: 'mono' }, [t.rest != null && `Pause ${t.rest} s`, t.optional && 'Optional'].filter(Boolean).join(' · ')),
    t.hint && h('p', { class: 'hint' }, t.hint),
    !who && h('p', { class: 'hint' }, last),
    pickWeight && h('p', { class: 'hint' }, `Wähle ein Gewicht, bei dem am Satzende noch ${draft.starter ? 'etwa 4' : '2–3'} saubere Wiederholungen möglich wären.`),
    info?.load_hint && h('p', { class: 'hint' }, `kg: ${info.load_hint}`),
    setRows(exercise, `${prefix}${i}`, { label: owner ? `${owner}: ${exercise.name}` : exercise.name }),
    h('div', { class: 'row' },
      t.alt && h('button', {
        class: 'pill', 'data-key': `${prefix}${i}swap`,
        onclick: async () => { if (await swap(list, i)) redraw(`${prefix}${i}swap`); },
      }, `Tauschen: ${t.alt.name}`),
      t.optional && !who && i < draft.exercises.length - 1 && h('button', { class: 'pill', onclick: () => jump(i + 1) }, 'Überspringen')),
    info && h('details', { class: 'info' }, h('summary', { 'data-key': `${prefix}${i}how` }, 'So geht’s'),
      h('div', {}, howTo(info))));
}

function jump(i) {
  draft.step = Math.max(0, Math.min(i, draft.exercises.length - 1));
  if (draft.duo) draft.duo.show = turn(draft.step)?.who ?? 0;
  redraw();
  $('.stepper [aria-current]')?.focus({ preventScroll: true });
  $('.stage')?.scrollIntoView();
}

/** Markiert „dran“, ohne beim Tippen neu zu zeichnen. */
function markTurn(root, i) {
  const now = turn(i);
  for (const el of root.querySelectorAll('[data-who]')) {
    const mine = now?.who === Number(el.dataset.who);
    el.classList.toggle('dran', mine);
    const badge = el.querySelector('.turnbadge');
    if (badge) badge.textContent = !now ? 'Fertig' : mine ? `Dran: Satz ${now.set + 1}` : 'Pause';
  }
  for (const el of root.querySelectorAll('[data-tab]')) el.classList.toggle('dran', now?.who === Number(el.dataset.tab));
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
        const items = (side) => dayItems(d, side, starter).map((x) => ({ ...x, t: { ...x.t, core: true } }));
        draft.exercises.push(...items(who));
        draft.other?.push(...items(other(who)));
        draft.core = d.key;
        toast(`${d.name} angehängt.`);
        jump(at);
      },
    }, d.key === next ? `★ ${d.name}` : d.name)));
}

export function guidedView() {
  const count = draft.exercises.length;
  draft.step = Math.max(0, Math.min(draft.step, count - 1));
  const i = draft.step;
  const plan = P.plans.find((p) => p.key === draft.plan);
  const next = draft.exercises[i + 1];
  const who = person();
  const done = (k) => filled(draft.exercises[k]) || (draft.duo && filled(draft.other[k]));

  const cards = draft.duo
    ? (who === 'm' ? [0, 1] : [1, 0]).map((k) => {
      const el = card(i, k);
      el.classList.toggle('show', draft.duo.show === k);
      return el;
    })
    : [card(i, 0)];
  const stage = h('div', { class: draft.duo ? 'stage duo' : 'stage' }, cards);
  const tabs = draft.duo && h('div', { class: 'row duotabs' }, (who === 'm' ? [0, 1] : [1, 0]).map((k) => h('button', {
    class: 'pill', 'data-tab': String(k), 'data-key': `tab${k}`, 'aria-pressed': String(draft.duo.show === k),
    onclick: () => { draft.duo.show = k; redraw(`tab${k}`); },
  }, k ? draft.duo.partner : 'Du')));
  const rest = draft.exercises[i].t.rest;

  const nodes = [
    h('h1', {}, 'WORKOUT'),
    h('p', { class: 'mono accent' }, [plan?.name ?? 'Laufende Session', draft.duo && `Duo mit ${draft.duo.partner}`].filter(Boolean).join(' · ')),
    metaRow(),
    draft.starter && h('p', { class: 'notice' }, 'Einstiegsphase (Woche 1–2): je Übung ein Satz weniger. Lass dir noch etwa 4 Wiederholungen Reserve.'),
    i === 0 && careInfo(plan),
    h('nav', { class: 'stepper', 'aria-label': 'Übungen' }, draft.exercises.map((e, k) => h('button', {
      class: `pill${done(k) ? ' ok' : ''}`, 'data-key': `step${k}`, 'aria-current': k === i ? 'step' : null,
      'aria-label': `Übung ${k + 1}: ${e.name}${done(k) ? ', eingetragen' : ''}`, onclick: () => jump(k),
    }, done(k) ? `✓${k + 1}` : String(k + 1)))),
    h('p', { class: 'mono' }, `Übung ${i + 1} von ${count}`),
    draft.duo && h('p', { class: 'hint' }, `Runde: Satz Er, Satz Sie${rest != null ? `, Pause ${rest} s` : ', Pause'}.`),
    tabs,
    stage,
    next
      ? h('button', { class: 'card exrow upnext', 'data-key': 'upnext', onclick: () => jump(i + 1) },
        fig(next.t.figure, who, 'thumb'), h('span', {}, h('span', { class: 'mono' }, 'Als Nächstes'), h('strong', {}, next.name)))
      : h('p', { class: 'hint center' }, 'Letzte Übung. Danach speichern!'),
    h('div', { class: 'row stepnav' },
      h('button', { class: 'btn ghost', 'data-key': 'back1', disabled: i === 0, onclick: () => jump(i - 1) }, '‹ Zurück'),
      h('button', { class: 'btn', 'data-key': 'next1', disabled: i === count - 1, onclick: () => jump(i + 1) }, 'Weiter ›')),
    !draft.core && !draft.id && plan?.key !== P.core && !isGentle(plan) && coreAppend(),
    draftActions(),
  ].flat().filter(Boolean);

  if (draft.duo) {
    const root = h('div', {}, tabs, stage);
    root.addEventListener('input', () => markTurn(root, i));
    markTurn(root, i);
    nodes.splice(nodes.indexOf(tabs), 2, root);
  }
  return nodes;
}
