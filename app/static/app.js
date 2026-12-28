import { openAccount } from './account.js';
import { icon, questArt, trainingOf } from './art.js';
import { showAuth } from './auth.js';
import { showBoard } from './board.js';
import { openCalendar } from './calendar.js';
import { drawHero, loadPlans, P, personPills } from './catalog.js';
import { quizCard } from './fitness.js';
import { pickTraining } from './guided.js';
import { showProgress } from './progress.js';
import { checkLevel } from './levelup.js';
import { leavePlans, onPlansPage } from './plans.js';
import { draft, loadDraft, showTraining } from './training.js';
import { $, api, art, ask, attempt, h, modal, niceDay, num, once, shiftDay, toast, toDate, today, weekStart } from './ui.js';
import { resetUnit, todayCard } from './week.js';

const view = $('#view');
let day = null; // null = heute, damit ein offener Tab nach Mitternacht richtig bleibt
let list = 'day'; // Umschalter „Heute“ | „Woche“
let run = 0;
let shown = null; // { data, date } des zuletzt geladenen Tages, Tipps ändern ihn sofort
let queue = Promise.resolve(); // Buchungen der Reihe nach
let pending = 0;
let taps = 0;
let refresh;
const unfolded = new Set(); // Schritte aus Withings mit sichtbaren −/+
export let account = null;

export function setChips(data) {
  const { level, streak } = data;
  $('#chips').replaceChildren(
    h('span', { class: 'chip fire', title: 'Streak in Tagen' }, art(icon('flame'), 'ico'), String(streak)),
    h('span', { class: 'chip', title: `${level.xp} XP gesamt` }, `LVL ${level.level}`),
  );
  if (level.need) checkLevel(level, account.name); // die Bestenliste liefert nur Level und XP
}

export function xpBar(value, max, label, segments = 24) {
  const filled = Math.min(segments, Math.floor((value / max) * segments));
  return h('div', { class: 'segments', role: 'progressbar', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': Math.min(value, max) },
    Array.from({ length: segments }, (_, i) => h('i', { class: i < filled ? 'on' : '' })));
}

/** Ersetzt die Ansicht, außer der Nutzer ist inzwischen woanders. Der Tastaturfokus bleibt.
 *  quiet: Nachladen nach einem Tipp, ohne die Pläne neu zu holen. */
export async function render(quiet) {
  const mine = ++run;
  const route = location.hash.slice(1) || 'heute';
  if (route !== 'training') resetUnit();
  document.querySelectorAll('.tabs a').forEach((a) =>
    a.hash === `#${route}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const show = { heute: showToday, training: showTraining, fortschritt: showProgress, bestenliste: showBoard }[route] || showToday;
  const key = document.activeElement?.dataset?.key;
  const inView = view.contains(document.activeElement);
  const ok = await attempt(async () => {
    const nodes = await show(quiet === true);
    if (mine !== run || !nodes) return;
    view.replaceChildren(...nodes);
    if (key || inView) ((key && view.querySelector(`[data-key="${CSS.escape(key)}"]`)) || view).focus({ preventScroll: true });
  });
  if (!ok && mine === run && !view.childElementCount) {
    view.replaceChildren(h('div', { class: 'empty' }, h('h2', {}, 'Keine Verbindung'), h('button', { class: 'btn', onclick: render }, 'Erneut versuchen')));
  }
}

async function showToday(quiet) {
  await queue;
  const stamp = taps;
  const now = today();
  const date = day && day < now ? day : now;
  const [data] = await Promise.all([api(`/api/day?date=${date}&today=${now}`), quiet || loadPlans()]);
  if (stamp !== taps) return null; // inzwischen getippt: die Antwort ist veraltet, es wird gleich neu geladen
  shown = { data, date };
  setChips(data);
  const past = date < now;
  const { level } = data;

  return [
    past && h('div', { class: 'pastbar' }, h('p', {}, 'Du bearbeitest einen vergangenen Tag'),
      h('button', { class: 'btn', 'data-key': 'totoday', onclick: () => go(now) }, 'Zu heute')),
    dayHead(date, now),
    todayCard(data, date),
    !past && data.no_fitness && quizCard(),
    h('div', { class: 'standing' },
      streakCard(data, past),
      h('section', { class: 'levelline' },
        h('span', { class: 'mono' }, `Level ${level.level}`), xpBar(level.into, level.need, 'XP bis zum nächsten Level'),
        h('span', { class: 'mono' }, `${level.into}/${level.need} XP`))),
    h('div', { class: 'switcher' },
      h('div', { class: 'row', role: 'group', 'aria-label': 'Quests' }, ['day', 'week'].map((key) => h('button', {
        class: 'pill', 'data-key': `list-${key}`, 'aria-pressed': String(list === key), onclick: () => showList(key),
      }, listLabel(key, past), ' ', counter(key)))),
      h('button', { class: 'square', 'data-key': 'add', 'aria-label': 'Neue Quest', onclick: () => editQuest() }, '+')),
    column('day', past),
    column('week', past),
  ].filter(Boolean);
}

const go = (to) => { day = to >= today() ? null : to; render(); };

function dayHead(date, now) {
  const age = Math.round((toDate(now) - toDate(date)) / 86400000);
  const short = (options) => niceDay(date, options).replace('.', '');
  const title = age === 0 ? 'HEUTE' : age === 1 ? 'GESTERN'
    : `${short({ weekday: 'short' })} ${toDate(date).getDate()}. ${short({ month: 'short' })}`.toUpperCase();
  const weekday = niceDay(date, { weekday: 'long' });
  const below = age === 0 ? `${short({ weekday: 'short' })}, ${niceDay(date, { day: 'numeric', month: 'long' })}`
    : age === 1 ? `${weekday}, ${niceDay(date, { day: 'numeric', month: 'long' })}`
    : age < 31 ? `${weekday}, vor ${age} Tagen`
      : niceDay(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return h('section', { class: `dayhead${age ? ' past' : ''}` },
    h('button', { class: 'square', 'data-key': 'prev', 'aria-label': 'Vorheriger Tag', onclick: () => go(shiftDay(date, -1)) }, '‹'),
    h('div', {},
      h('h1', {}, h('button', { 'data-key': 'calendar', 'aria-label': `${title}: Kalender öffnen`, onclick: () => attempt(() => openCalendar(date, go)) },
        title, h('span', { 'aria-hidden': 'true' }, ' ▾'))),
      h('p', { class: 'mono' }, below)),
    h('button', { class: 'square', 'data-key': 'next', 'aria-label': 'Nächster Tag', disabled: !age, onclick: () => go(shiftDay(date, 1)) }, '›'));
}

const dayCount = (n) => `${n} ${n === 1 ? 'Tag' : 'Tage'}`;

/** „Es fehlt: Lesen.“, ab sechs nur die ersten vier. */
function missingText(missing) {
  if (!missing.length) return '';
  // Wie der Zähler: die gemeinsame Supplement-Karte ist eins.
  const supps = grouped().filter((q) => missing.includes(q));
  const names = supps.length > 1
    ? missing.filter((q) => q === supps[0] || !supps.includes(q)).map((q) => (q === supps[0] ? 'Supplements' : q.name))
    : missing.map((q) => q.name);
  const list = names.length >= 6 ? `${names.slice(0, 4).join(', ')} und ${names.length - 4} weitere` : names.join(', ');
  return ` Es ${names.length === 1 ? 'fehlt' : 'fehlen'}: ${list}.`;
}

function streakCard(data, past) {
  const missing = data.quests.filter((q) => !q.done);
  if (past) {
    const text = data.counts ? 'Der Tag zählt für die Streak.' : `Der Tag zählt noch nicht für die Streak.${missingText(missing)}`;
    return h('section', { class: 'card streak note-only' }, art(icon('flame'), 'ico'), h('p', {}, text));
  }
  let text = 'Heute zählt schon.';
  if (!data.counts) {
    text = !data.quests.length ? 'Heute zählt, sobald du trainierst.'
      : `Heute zählt mit einem Training oder allen Quests.${missingText(missing)}`;
  }
  const best = data.stats.consistency;
  if (!data.streak && best) text = `Dein Rekord: ${dayCount(best)}. ${text}`;
  const title = data.streak > 0 ? `${dayCount(data.streak)} Streak` : best ? 'Neue Streak starten' : 'Starte deine Streak';
  const counted = data.last7.filter((d) => d.counts).length;
  return h('section', { class: 'card streak' },
    h('div', { class: 'row spread' },
      h('strong', {}, art(icon('flame'), 'ico'), ` ${title}`),
      h('div', { class: 'week7', role: 'img', 'aria-label': `Letzte 7 Tage: ${counted} zählen, heute ${data.counts ? 'auch' : 'noch nicht'}` },
        data.last7.map((d, i) => h('span', { class: d.counts ? 'on' : i === 6 ? 'open' : '' }, 'SMDMDFS'[toDate(d.date).getDay()])))),
    h('p', {}, text));
}

const listLabel = (key, past) => (key === 'week' ? 'Woche' : past ? 'Tag' : 'Heute');
function countText(key) {
  let quests = key === 'day' ? shown.data.quests : shown.data.weekly;
  // Gezählt werden Karten: die Supplements sind eine.
  const supplements = key === 'day' ? grouped() : [];
  if (supplements.length) quests = [...quests.filter((q) => !supplements.includes(q)), { done: supplements.every((q) => q.done) }];
  const done = quests.filter((q) => (key === 'day' ? q.done : q.count >= q.target)).length;
  return `${done}/${quests.length}`;
}
const counter = (key) => h('span', { 'data-count': key }, countText(key));

function showList(key) {
  list = key;
  for (const el of view.querySelectorAll('.col')) el.classList.toggle('sel', el.dataset.col === key);
  for (const k of ['day', 'week']) view.querySelector(`[data-key="list-${k}"]`)?.setAttribute('aria-pressed', String(k === key));
}

/** Supplements ab zwei bekommen eine gemeinsame Karte. */
function grouped() {
  const found = shown.data.quests.filter((q) => q.kind === 'check' && q.supplement);
  return found.length > 1 ? found : [];
}

function column(key, past) {
  const { data, date } = shown;
  const week = key === 'week';
  const supplements = week ? [] : grouped();
  const cards = (week ? data.weekly : data.quests)
    .map((q) => (!supplements.includes(q) ? questCard(q) : q === supplements[0] && suppCard()))
    .filter(Boolean);
  const start = weekStart(date);
  const short = (d) => niceDay(d, { day: '2-digit', month: '2-digit' });
  return h('section', { class: `col${list === key ? ' sel' : ''}`, 'data-col': key, 'aria-label': week ? 'Wochen-Quests' : 'Tages-Quests' },
    h('div', { class: 'colhead' },
      h('h2', { class: 'label' }, week ? (start === weekStart(today()) ? 'Diese Woche' : 'Woche') : listLabel(key, past), ' ', counter(key)),
      !week && h('button', { class: 'addlink', 'data-key': 'add-wide', onclick: () => editQuest() }, '+ Neue Quest')),
    week && h('p', { class: 'hint range' }, h('span', {}, `Mo, ${short(start)} `), `bis So, ${short(shiftDay(start, 6))} · je 50 XP`),
    cards.length
      ? h('ul', { class: 'quests' }, cards)
      : h('div', { class: 'empty' }, h('h2', {}, week ? 'Keine Wochen-Quests' : 'Keine Tages-Quests'),
        h('p', {}, `Lege mit + eine ${week ? 'wöchentliche' : 'tägliche'} Quest an.`)));
}

/** Zeigt den Tipp sofort; XP, Level und Streak kommen beim Nachladen vom Server. */
function change(quest, value) {
  const was = quest.done;
  quest.value = value;
  quest.done = quest.period === 'week' ? value >= 1 : value >= quest.target - 1e-9;
  if (quest.period !== 'week') return;
  quest.count += quest.done - was;
  quest.days = [...(quest.days ?? []).filter((d) => d !== shown.date), ...(quest.done ? [shown.date] : [])].sort();
}

function paint(quest) {
  if (!shown.data.quests.includes(quest) && !shown.data.weekly.includes(quest)) return;
  const supp = grouped().includes(quest);
  const card = view.querySelector(`[data-card="${supp ? 'supp' : `q${quest.id}`}"]`);
  if (!card) return;
  const key = card.contains(document.activeElement) && document.activeElement.dataset.key;
  const next = supp ? suppCard() : questCard(quest);
  card.replaceWith(next);
  if (key) next.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  for (const el of view.querySelectorAll('[data-count]')) el.textContent = countText(el.dataset.count);
}

function book(quest, delta) {
  const { date } = shown;
  const before = quest.value;
  const top = quest.kind === 'check' ? 1 : 100000;
  change(quest, Math.round(Math.max(0, Math.min(top, before + delta)) * 1000) / 1000);
  const applied = quest.value - before;
  paint(quest);
  taps++;
  pending++;
  clearTimeout(refresh);
  queue = queue
    .then(() => api('/api/entries', 'POST', { quest_id: quest.id, date, today: today(), delta }))
    .catch((error) => {
      toast(error.message, true);
      change(quest, Math.round((quest.value - applied) * 1000) / 1000); // auch ohne Verbindung nichts Falsches zeigen
      paint(quest);
    })
    .finally(() => {
      if (--pending) return;
      refresh = setTimeout(() => { if (['', '#heute'].includes(location.hash)) render(true); }, 500);
    });
}

const thumb = (quest) => art(questArt(quest), 'art qimg');

const checkButton = (key, done, label, onclick) =>
  h('button', { class: 'check', 'data-key': key, 'aria-pressed': String(done), 'aria-label': label, onclick }, '✓');

/** Name samt Zeile darunter; mit Aktion ist die ganze Fläche antippbar. */
function qname(title, key, label, onclick, mark = true) {
  if (!onclick) return h('h2', {}, title);
  return h('h2', {}, h('button', { class: 'qname', 'data-key': key, 'aria-label': label, onclick },
    title, mark && h('span', { class: 'pen', 'aria-hidden': 'true' }, ' ✎')));
}

function questCard(quest) {
  const amount = quest.kind === 'amount';
  const weekly = quest.period === 'week';
  const reached = weekly ? quest.count >= quest.target : quest.done;
  const auto = shown.data.auto_steps && amount && quest.unit.trim().toLowerCase() === 'schritte';
  const pick = weekly && trainingOf(quest);
  const open = quest.deleted_on === null && (pick ? () => pickTraining(quest, () => editQuest(quest)) : () => editQuest(quest));

  const hint = quest.unit ? ` · ${quest.unit}` : '';
  let info = `Täglich${hint} · ${quest.xp} XP`;
  const current = weekStart(shown.date) === weekStart(today());
  const span = current ? ' diese Woche' : '';
  const tally = weekly && `${Math.min(quest.count, quest.target)} von ${quest.target}`;
  const last = weekly && quest.days?.at(-1);
  const on = last ? ` · am ${niceDay(last, { weekday: 'short' }).replace('.', '')}` : '';
  if (weekly) info = last ? `${tally}${on}` : `${tally}${span}${hint}`;
  if (weekly && reached) info = `${current ? 'Diese Woche' : 'Woche'} geschafft${on}`;
  if (amount) info = `${num(quest.value)} / ${num(quest.target)} ${auto ? '· Withings' : `${quest.unit} · ${quest.xp} XP`}`;

  const stepButton = (delta) => h('button', {
    class: 'pill', 'data-key': `q${quest.id}:${delta}`, disabled: delta < 0 && quest.value <= 0,
    'aria-label': `${quest.name}: ${num(Math.abs(delta))} ${quest.unit} ${delta < 0 ? 'abziehen' : 'hinzufügen'}`,
    onclick: () => book(quest, delta),
  }, `${delta < 0 ? '−' : '+'}${num(Math.abs(delta))}`);
  const folded = auto && !unfolded.has(quest.id);

  return h('li', { class: `quest${reached ? ' done' : ''}${weekly ? ' weekly' : ''}`, 'data-card': `q${quest.id}` },
    h('div', { class: 'qrow' },
      thumb(quest),
      h('div', { class: 'qtext' },
        qname(quest.name, `q${quest.id}:name`, pick ? `${quest.name}: Training wählen${quest.target > 1 ? `, ${tally}${span}` : ''}` : `${quest.name} bearbeiten`, open, !pick),
        pick && open && !reached
          ? h('p', { class: 'mono picktag', 'aria-hidden': 'true' }, quest.target > 1 && `${quest.count} von ${quest.target} · `, '▶ Training wählen')
          : h('p', { class: 'mono' }, info),
        amount && xpBar(quest.value, quest.target, `${quest.name}: Fortschritt`, 12)),
      auto && h('button', {
        class: 'square', 'data-key': `q${quest.id}:fold`, 'aria-expanded': String(!folded), 'aria-label': `${quest.name} von Hand ändern`,
        onclick: () => { if (!unfolded.delete(quest.id)) unfolded.add(quest.id); paint(quest); },
      }, '±'),
      // An einem anderen Tag geschafft: nur ein Haken, nichts zum Antippen.
      !amount && (weekly && reached && !quest.done
        ? h('span', { class: 'reached', role: 'img', 'aria-label': `${quest.name}: ${info}` }, '✓')
        : checkButton(`q${quest.id}:check`, quest.done, `${quest.name} erledigt`, () => book(quest, quest.done ? -1 : 1)))),
    amount && !folded && h('div', { class: 'row steps' }, stepButton(-quest.steps[0]), quest.steps.map(stepButton)));
}

function suppCard() {
  const all = grouped();
  const taken = all.filter((q) => q.done).length;
  const complete = taken === all.length;
  return h('li', { class: `quest${complete ? ' done' : ''}`, 'data-card': 'supp' },
    h('div', { class: 'qrow' },
      thumb({ art: 'creatine' }),
      h('div', { class: 'qtext' },
        qname('Supplements', 'supp:open', 'Supplements bearbeiten', () => suppSheet(all)),
        h('p', { class: 'mono' }, `${taken} von ${all.length} · je ${all[0].xp} XP`)),
      checkButton('supp:all', complete, 'Alle Supplements genommen',
        () => all.filter((q) => complete || !q.done).forEach((q) => book(q, complete ? -1 : 1)))),
    h('div', { class: 'supps' }, all.map((q) => h('button', {
      'data-key': `q${q.id}:check`, 'aria-pressed': String(q.done), onclick: () => book(q, q.done ? -1 : 1),
    }, h('span', {}, q.name, q.unit && h('small', {}, ` ${q.unit}`)), h('span', { class: 'tick', 'aria-hidden': 'true' }, '✓')))));
}

function suppSheet(all) {
  const dialog = modal('sheet',
    h('h2', {}, 'Supplements'),
    h('ul', { class: 'picklist' }, all.filter((q) => q.deleted_on === null).map((q) => h('li', {}, h('button', {
      class: 'card exrow', 'aria-label': `${q.name} bearbeiten`, onclick: () => { dialog.close(); editQuest(q); },
    }, h('span', {}, h('strong', {}, `${q.name} ✎`), q.unit && h('span', { class: 'mono' }, q.unit)))))),
    h('button', { class: 'btn ghost wide', onclick: () => dialog.close() }, 'Schließen'));
}

export const toNumber = (text) => (/^\s*\d+([.,]\d+)?\s*$/.test(text) ? Number(text.trim().replace(',', '.')) : NaN);

// Nur im Quest-Formular: „12.000“ ist zwölftausend. toNumber liest auch das Körpergewicht.
const questNumber = (text) => toNumber(/^[1-9]\d{0,2}(\.\d{3})+$/.test(text.trim()) ? text.replace(/\./g, '') : text);

const PICTURES = { '': 'Automatisch', water: 'Wasser', creatine: 'Supplement', read: 'Lesen', meditate: 'Meditieren', steps: 'Schritte' };

function editQuest(quest) {
  const field = (label, input) => h('label', {}, h('span', { class: 'mono' }, label), input);
  const chosen = { period: quest?.period ?? 'day', kind: quest?.kind ?? 'check', art: quest?.art ?? '' };
  const decimal = (n) => String(n ?? '').replace('.', ',');
  const name = h('input', { value: quest?.name ?? '', maxlength: 60, required: true, autofocus: true });
  const times = h('select', {}, [1, 2, 3, 4, 5, 6, 7].map((n) => h('option', { value: n }, `${n}× pro Woche`)));
  times.value = quest?.period === 'week' ? String(quest.target) : '1';
  const note = h('input', { value: quest?.kind === 'check' ? quest.unit : '', maxlength: 12, placeholder: 'z. B. 5 g' });
  const target = h('input', { value: quest?.kind === 'amount' ? decimal(quest.target) : '', inputmode: 'decimal', placeholder: '3' });
  const unit = h('input', { value: quest?.kind === 'amount' ? quest.unit : '', maxlength: 12, placeholder: 'l' });
  const first = h('input', { value: quest ? decimal(quest.steps[0]) : '1', inputmode: 'decimal' });
  const second = h('input', { value: decimal(quest?.steps[1]), inputmode: 'decimal', placeholder: 'leer lassen' });
  const supplement = h('input', { type: 'checkbox' });
  supplement.checked = !!quest?.supplement;
  const error = h('p', { class: 'error', role: 'alert' });

  const pills = (label, key, options) => {
    const buttons = Object.entries(options).map(([value, text]) => h('button', {
      type: 'button', class: 'pill', 'data-value': value, onclick: () => { chosen[key] = value; sync(); },
    }, text));
    return h('div', { class: 'choose', role: 'group', 'aria-label': label }, h('span', { class: 'mono' }, label), h('div', { class: 'row' }, buttons));
  };
  const periodPills = pills('Wie oft?', 'period', { day: 'Täglich', week: 'Wöchentlich' });
  const kindPills = pills('Wie hakst du ab?', 'kind', { check: 'Einmal abhaken', amount: 'Menge zählen' });
  const pictures = h('div', { class: 'row pictures', role: 'group', 'aria-label': 'Bild' }, Object.entries(PICTURES).map(([key, label]) => h('button', {
    type: 'button', 'data-value': key, 'aria-label': label, title: label, onclick: () => { chosen.art = key; sync(); },
  })));
  const checkFields = h('div', {}, field('Hinweis (optional)', note));
  const amountFields = h('div', {},
    h('div', { class: 'two' }, field('Tagesziel', target), field('Einheit', unit)),
    h('div', { class: 'two' }, field('Plus-Knopf 1', first), field('Plus-Knopf 2 (optional)', second)),
    quest && h('p', { class: 'hint' }, 'Ein neues Ziel gilt ab heute, frühere Tage bleiben wie sie waren.'));
  const weekFields = h('div', {}, field('Wochenziel', times),
    quest && h('p', { class: 'hint' }, 'Ein neues Ziel gilt für die ganze laufende Woche, frühere Wochen bleiben wie sie waren.'));
  const preview = h('ul', { class: 'quests', inert: true });

  const values = () => {
    const amount = chosen.kind === 'amount';
    const weekly = chosen.period === 'week';
    return {
      name: name.value, kind: chosen.kind, period: chosen.period, art: chosen.art, supplement: supplement.checked,
      target: amount ? questNumber(target.value) : weekly ? Number(times.value) : 1,
      unit: (amount ? unit : note).value.trim(),
      steps: amount ? [first, second].map((i) => i.value).filter((v) => v.trim()).map(questNumber) : [],
    };
  };
  const sync = () => {
    if (chosen.period === 'week') chosen.kind = 'check'; // Wochen-Quests sind immer Abhak-Quests
    kindPills.hidden = !!quest || chosen.period === 'week';
    weekFields.hidden = chosen.period !== 'week';
    checkFields.hidden = chosen.kind !== 'check';
    amountFields.hidden = chosen.kind !== 'amount';
    for (const [group, key] of [[periodPills, 'period'], [kindPills, 'kind'], [pictures, 'art']]) {
      for (const b of group.querySelectorAll('[data-value]')) b.setAttribute('aria-pressed', String(b.dataset.value === chosen[key]));
    }
    const body = values();
    const steps = body.steps.filter((s) => s > 0);
    // XP wie in logic.py; nur für die Vorschau, die Quest gibt es noch nicht.
    const example = {
      ...body, id: 0, name: body.name.trim() || 'Neue Quest', target: body.target > 0 ? body.target : 1, steps: steps.length ? steps : [1],
      xp: body.supplement ? 5 : body.period === 'week' ? 50 : 20, value: 0, count: 0, done: false, deleted_on: null,
    };
    preview.replaceChildren(questCard(example));
    for (const b of pictures.children) b.replaceChildren(thumb({ ...example, art: b.dataset.value }));
  };

  const save = once(async () => {
    const body = { ...values(), today: today() };
    if (!body.name.trim()) return (error.textContent = 'Gib der Quest einen Namen.');
    if (body.kind === 'amount' && !(body.target > 0 && body.steps.length && body.steps.every((s) => s > 0))) {
      return (error.textContent = 'Ziel und Plus-Knopf 1 müssen Zahlen größer 0 sein.');
    }
    let saved;
    try {
      saved = await api(quest ? `/api/quests/${quest.id}` : '/api/quests', quest ? 'PUT' : 'POST', body);
    } catch (e) {
      return (error.textContent = e.message);
    }
    dialog.close();
    if (quest) return render();
    day = null;
    list = body.period;
    await render();
    view.querySelector(`[data-key^="q${saved.id}:"]`)?.closest('li').scrollIntoView({ block: 'center' });
    toast(`„${body.name.trim()}“ angelegt.`);
  });

  const remove = async () => {
    if (!(await ask('Quest löschen?', `„${quest.name}“ verschwindet ab heute. Frühere Tage bleiben erhalten.`))) return;
    if (await attempt(() => api(`/api/quests/${quest.id}?today=${today()}`, 'DELETE'))) {
      dialog.close();
      render();
    }
  };

  periodPills.hidden = !!quest;
  const dialog = modal('sheet questform',
    h('form', { onsubmit: (e) => { e.preventDefault(); save(); }, oninput: () => sync(), novalidate: true },
      h('h2', {}, quest ? 'Quest bearbeiten' : 'Neue Quest'),
      field('Name', name), periodPills, kindPills, weekFields, checkFields, amountFields,
      h('span', { class: 'mono' }, 'Bild'), pictures,
      h('label', { class: 'checkline' }, supplement, h('span', {}, 'Supplement (5 XP)')),
      h('span', { class: 'mono' }, 'So sieht sie aus'), preview, error,
      h('div', { class: 'row end' },
        quest && h('button', { type: 'button', class: 'btn danger push-left', onclick: remove }, 'Löschen'),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => dialog.close() }, 'Abbrechen'),
        h('button', { class: 'btn' }, quest ? 'Speichern' : 'Anlegen'))));
  sync();
}

$('#hero').append(art('', 'art heroart'),
  h('p', { class: 'kanji' }, '鉄の章'),
  h('p', { class: 'headline' }, 'Mach dein Training zum ', h('em', {}, 'Game')));

/** Konten ohne Figur legen sie einmal fest. Der Dialog lässt sich nicht wegklicken. */
function choosePerson() {
  let chosen = null;
  let done = false;
  const pills = h('div', {});
  const error = h('p', { class: 'error', role: 'alert' });
  const pick = (p) => {
    chosen = p;
    error.textContent = '';
    pills.replaceChildren(personPills(chosen, pick));
    $(`[data-key="person-${p}"]`, pills).focus();
  };
  const save = once(async () => {
    if (!chosen) return (error.textContent = 'Bitte wähle „Er“ oder „Sie“ aus.');
    try {
      await api('/api/settings', 'PUT', { person: chosen });
    } catch (e) {
      if (e.status === 409) return location.reload(); // schon in einem anderen Tab festgelegt
      return (error.textContent = e.message);
    }
    done = true;
    dialog.close();
    P.person = account.person = chosen;
    drawHero();
    render();
  });
  pills.append(personPills(chosen, pick));
  const dialog = modal('ask must',
    h('h2', {}, 'Er oder Sie?'),
    h('p', { class: 'hint' }, 'Das setzt deine Figur in allen Bildern. Die Wahl ist endgültig und lässt sich später nicht ändern.'),
    pills, error,
    h('button', { class: 'btn wide', onclick: save }, 'Festlegen'));
  // Esc: der Browser darf beim zweiten Mal trotz preventDefault schließen, dann gleich wieder auf.
  dialog.addEventListener('cancel', (e) => e.preventDefault());
  dialog.addEventListener('close', () => {
    if (done) return;
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Rücksprung von Withings: erst die geladene Seite hat das Sitzungs-Cookie und löst den Code ein. */
async function finishWithings(query) {
  const code = query.get('code');
  if (!code) return toast('Verbindung mit Withings abgebrochen.', true);
  toast('Verbinde mit Withings …');
  if (!(await attempt(() => api('/api/withings', 'POST', { code, state: query.get('state') })))) return;
  toast('Withings verbunden.');
  await render();
}

async function start() {
  const query = new URLSearchParams(location.search);
  const fromWithings = query.has('state') && (query.has('code') || query.has('error'));
  if (fromWithings) history.replaceState(null, '', '/#fortschritt'); // Code weder in Verlauf noch Reload
  let session;
  const ok = await attempt(async () => { session = await api('/api/session'); });
  P.person = session?.user?.person;
  drawHero();
  if (!ok) return view.replaceChildren(h('div', { class: 'empty' }, h('h2', {}, 'Keine Verbindung'), h('button', { class: 'btn', onclick: () => location.reload() }, 'Erneut versuchen')));
  // Anderer Tab hat das Konto gewechselt: nichts vom alten weiter anzeigen.
  addEventListener('storage', (e) => { if (e.key === 'iron-arc-session') location.reload(); });
  if (!session.user) {
    if (fromWithings) toast('Melde dich an und verbinde Withings dann im Konto-Menü neu.', true);
    return showAuth(session.unclaimed);
  }
  account = session.user;
  loadDraft(account);
  document.body.classList.remove('guest');
  drawHero(); // angemeldet zeigt die Tafel die Stadtkarte
  $('#account').append(art(icon('user'), 'ico'));
  $('#account').addEventListener('click', openAccount);
  addEventListener('hashchange', () => { document.querySelectorAll('dialog:not(.must)').forEach((d) => d.close()); render(); scrollTo(0, 0); });
  // Editoren nicht neu zeichnen; die Trainingsübersicht schon, sie hängt an Tag und Uhrzeit.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (!location.hash.startsWith('#training') || (!draft && !onPlansPage()))) render(); });
  // „Heute“ und das Logo springen immer zu heute und zum Umschalter „Heute“.
  document.querySelectorAll('a[href="#heute"]').forEach((a) => a.addEventListener('click', () => {
    day = null;
    list = 'day';
    if (location.hash !== '#heute') return;
    render();
    scrollTo(0, 0);
  }));
  $('.tabs a[href="#training"]').addEventListener('click', () => {
    if (location.hash !== '#training' || !leavePlans()) return;
    render();
    scrollTo(0, 0);
  });
  render();
  if (!account.person) choosePerson();
  if (fromWithings) finishWithings(query);
}
start();
