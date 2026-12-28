import { icon, questArt, questIcon, trainingOf } from './art.js';
import { showAuth } from './auth.js';
import { showBoard } from './board.js';
import { drawHero, P, personPills } from './catalog.js';
import { quizCard } from './fitness.js';
import { pickTraining } from './guided.js';
import { showProgress } from './progress.js';
import { checkLevel } from './levelup.js';
import { leavePlans, onPlansPage } from './plans.js';
import { draft, loadDraft, showTraining } from './training.js';
import { $, api, art, ask, attempt, h, modal, niceDay, num, once, shiftDay, toast, today, weekStart } from './ui.js';

const view = $('#view');
let day = null; // null = heute, damit ein offener Tab nach Mitternacht richtig bleibt
let filter = 'open';
let run = 0;
let busy = false; // sperrt die Quest-Liste, solange eine Buchung läuft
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

/** Ersetzt die Ansicht, außer der Nutzer ist inzwischen woanders. Der Tastaturfokus bleibt. */
export async function render() {
  const mine = ++run;
  const route = location.hash.slice(1) || 'heute';
  document.querySelectorAll('.tabs a').forEach((a) =>
    a.hash === `#${route}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  const show = { heute: showToday, training: showTraining, fortschritt: showProgress, bestenliste: showBoard }[route] || showToday;
  const key = document.activeElement?.dataset?.key;
  const inView = view.contains(document.activeElement);
  const ok = await attempt(async () => {
    const nodes = await show();
    if (mine !== run) return;
    view.replaceChildren(...nodes);
    if (key || inView) ((key && view.querySelector(`[data-key="${CSS.escape(key)}"]`)) || view).focus({ preventScroll: true });
  });
  if (!ok && mine === run && !view.childElementCount) {
    view.replaceChildren(h('div', { class: 'empty' }, h('h2', {}, 'Keine Verbindung'), h('button', { class: 'btn', onclick: render }, 'Erneut versuchen')));
  }
}

async function showToday() {
  const now = today();
  const date = day && day < now ? day : now;
  const data = await api(`/api/day?date=${date}&today=${now}`);
  setChips(data);
  const open = data.quests.filter((q) => !q.done);
  const done = data.quests.filter((q) => q.done);
  const shown = filter === 'open' ? open : done;
  const { level } = data;

  const go = (to) => { day = to >= now ? null : to; render(); };
  const tab = (name, label, count) =>
    h('button', { class: 'pill', 'data-key': name, 'aria-pressed': String(filter === name), onclick: () => { filter = name; render(); } }, `${label} ${count}`);

  let slogan = 'Keine Ausreden. Hol dir die XP.';
  if (data.quests.length && !open.length) slogan = 'Alles erledigt. Stark.';
  else if (done.length) slogan = 'Läuft bei dir. Bleib dran!';

  const empty = !data.quests.length
    ? ['Keine Tages-Quests', 'Lege mit + eine tägliche Quest an.']
    : filter === 'open' ? ['Quest-Log leer', 'Alle Quests für diesen Tag sind erledigt.'] : ['Noch nichts erledigt', 'Hak deine erste Quest ab.'];

  return [
    h('section', { class: 'dayhead' },
      h('div', {},
        h('h1', {}, date === now ? 'HEUTE' : date === shiftDay(now, -1) ? 'GESTERN' : niceDay(date, { weekday: 'long' }).toUpperCase()),
        h('p', { class: 'mono' }, niceDay(date, { day: '2-digit', month: 'long', year: 'numeric' }))),
      h('div', { class: 'row' },
        h('button', { class: 'square', 'data-key': 'prev', 'aria-label': 'Vorheriger Tag', onclick: () => go(shiftDay(date, -1)) }, '‹'),
        h('button', { class: 'square', 'data-key': 'next', 'aria-label': 'Nächster Tag', disabled: date === now, onclick: () => go(shiftDay(date, 1)) }, '›'))),
    h('p', { class: 'slogan' }, slogan),
    ...(data.no_fitness ? [quizCard()] : []),
    h('section', { class: 'levelline' },
      h('span', { class: 'mono' }, `Level ${level.level}`), xpBar(level.into, level.need, 'XP bis zum nächsten Level'),
      h('span', { class: 'mono' }, `${level.into}/${level.need} XP`)),
    h('div', { class: 'row filters' },
      tab('open', 'Offen', open.length), tab('done', 'Erledigt', done.length),
      h('button', { class: 'square push', 'data-key': 'add', 'aria-label': 'Neue Quest', onclick: () => editQuest() }, '+')),
    shown.length
      ? h('ul', { class: 'quests' }, shown.map((q) => questCard(q, date)))
      : h('div', { class: 'empty' }, h('h2', {}, empty[0]), h('p', {}, empty[1])),
    ...(data.weekly.length ? [
      h('h2', { class: 'label' }, `Wochen-Quests · ${niceDay(weekStart(date))} – ${niceDay(shiftDay(weekStart(date), 6))}`),
      h('ul', { class: 'quests' }, data.weekly.map((q) => questCard(q, date))),
    ] : []),
  ];
}

function questCard(quest, date) {
  const amount = quest.kind === 'amount';
  const weekly = quest.period === 'week';
  const reached = weekly ? quest.count >= quest.target : quest.done;
  const xp = `+${quest.xp} XP`;
  const step = async (delta, button) => {
    if (busy) return;
    busy = true;
    const card = button.closest('li');
    const saved = await attempt(() => api('/api/entries', 'POST', { quest_id: quest.id, date, today: today(), delta }));
    if (saved && filter === 'open' && !weekly) await celebrate(card, quest.id, date, button.dataset.key);
    await render();
    busy = false;
  };
  const stepButton = (delta) =>
    h('button', {
      class: 'pill', 'data-key': `q${quest.id}:${delta}`, disabled: delta < 0 && quest.value <= 0,
      'aria-label': `${quest.name}: ${num(Math.abs(delta))} ${quest.unit} ${delta < 0 ? 'abziehen' : 'hinzufügen'}`,
      onclick: (e) => step(delta, e.currentTarget),
    }, `${delta < 0 ? '−' : '+'}${num(Math.abs(delta))}`);

  const hint = quest.unit ? ` · ${quest.unit}` : '';
  let info = `Täglich${hint}`;
  const span = weekStart(date) === weekStart(today()) ? 'diese Woche' : 'Mal';
  if (weekly) info = `${Math.min(quest.count, quest.target)} / ${quest.target} ${span}${hint}`;
  if (amount) info = `${num(quest.value)} / ${num(quest.target)} ${quest.unit}`;

  const pick = quest.deleted_on === null && weekly && trainingOf(quest);

  return h('li', { class: `quest${reached ? ' done' : ''}` },
    art(questArt(quest)),
    pick && h('button', { class: 'pick', 'data-key': `q${quest.id}:pick`, 'aria-label': `${quest.name}: Training wählen`, onclick: () => busy || pickTraining(quest) }),
    h('div', { class: 'qhead' },
      h('span', { class: 'badge' }, reached ? `✓ ${xp}` : xp),
      quest.deleted_on === null && h('button', { class: 'badge', 'data-key': `q${quest.id}:edit`, 'aria-label': `${quest.name} bearbeiten`, onclick: () => busy || editQuest(quest) }, '✎')),
    h('div', { class: 'qbody' },
      h('div', { class: 'qtext' },
        h('h2', {}, art(icon(questIcon(quest)), 'ico'), ' ', quest.name),
        h('p', { class: 'mono' }, info),
        pick && h('span', { class: 'badge picktag', 'aria-hidden': 'true' }, '▶ Training wählen')),
      !amount && h('button', {
        class: 'check', 'data-key': `q${quest.id}:check`, 'aria-pressed': String(quest.done), 'aria-label': `${quest.name} erledigt`,
        onclick: (e) => step(quest.done ? -1 : 1, e.currentTarget),
      }, '✓')),
    amount && xpBar(quest.value, quest.target, `${quest.name}: Fortschritt`, 12),
    weekly && xpBar(quest.count, quest.target, `${quest.name}: Wochenfortschritt`, quest.target),
    amount && h('div', { class: 'row steps' }, stepButton(-quest.steps[0]), quest.steps.map(stepButton)));
}

/** Im Filter „Offen“ bleibt eine gerade erledigte Karte kurz grün stehen. */
async function celebrate(card, id, date, key) {
  const data = await api(`/api/day?date=${date}&today=${today()}`).catch(() => null);
  const quest = data?.quests.find((q) => q.id === id);
  if (!quest?.done || !card.isConnected) return;
  const next = questCard(quest, date);
  card.replaceWith(next);
  next.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
  await new Promise((resolve) => setTimeout(resolve, 600));
}

export const toNumber = (text) => (/^\s*\d+([.,]\d+)?\s*$/.test(text) ? Number(text.trim().replace(',', '.')) : NaN);

// Nur im Quest-Formular: „12.000“ ist zwölftausend. toNumber liest auch das Körpergewicht.
const questNumber = (text) => toNumber(/^[1-9]\d{0,2}(\.\d{3})+$/.test(text.trim()) ? text.replace(/\./g, '') : text);

function editQuest(quest) {
  const field = (label, input) => h('label', {}, h('span', { class: 'mono' }, label), input);
  const name = h('input', { value: quest?.name ?? '', maxlength: 60, required: true, autofocus: true });
  const kind = h('select', { disabled: !!quest },
    h('option', { value: 'check' }, 'Ja / Nein (abhaken)'), h('option', { value: 'amount' }, 'Menge (z. B. Liter)'));
  kind.value = quest?.kind ?? 'check';
  const period = h('select', { disabled: !!quest }, h('option', { value: 'day' }, 'Täglich'), h('option', { value: 'week' }, 'Wöchentlich'));
  period.value = quest?.period ?? 'day';
  const times = h('select', {}, [1, 2, 3, 4, 5, 6, 7].map((n) => h('option', { value: n }, `${n}× pro Woche`)));
  times.value = quest?.period === 'week' ? String(quest.target) : '1';
  const note = h('input', { value: quest?.kind === 'check' ? quest.unit : '', maxlength: 12, placeholder: 'z. B. 5 g' });
  const target = h('input', { value: quest?.kind === 'amount' ? num(quest.target).replace(/\./g, '') : '', inputmode: 'decimal', placeholder: '3' });
  const unit = h('input', { value: quest?.kind === 'amount' ? quest.unit : '', maxlength: 12, placeholder: 'l' });
  const steps = h('input', { value: quest?.steps.map((s) => String(s).replace('.', ',')).join(' ') ?? '', placeholder: '0,25 0,5' });
  const checkFields = h('div', {}, field('Hinweis (optional)', note));
  const amountFields = h('div', {}, field('Tagesziel', target), field('Einheit', unit), field('Schrittweite (1 oder 2 Werte, mit Leerzeichen)', steps),
    quest && h('p', { class: 'hint' }, 'Ein neues Ziel gilt ab heute, frühere Tage bleiben wie sie waren.'));
  const weekFields = h('div', {}, field('Wochenziel', times),
    quest && h('p', { class: 'hint' }, 'Ein neues Ziel gilt für die ganze laufende Woche, frühere Wochen bleiben wie sie waren.'));
  const kindField = field('Art', kind);
  const sync = () => {
    const weekly = period.value === 'week';
    if (weekly) kind.value = 'check'; // Wochen-Quests sind immer Abhak-Quests
    kindField.hidden = weekly;
    weekFields.hidden = !weekly;
    checkFields.hidden = kind.value !== 'check';
    amountFields.hidden = kind.value !== 'amount';
  };
  kind.onchange = period.onchange = sync;
  sync();
  const supplement = h('input', { type: 'checkbox' });
  supplement.checked = !!quest?.supplement;
  const error = h('p', { class: 'error', role: 'alert' });

  const save = once(async () => {
    const amount = kind.value === 'amount';
    const weekly = period.value === 'week';
    const body = {
      name: name.value, kind: kind.value, period: period.value, today: today(), supplement: supplement.checked,
      target: amount ? questNumber(target.value) : weekly ? Number(times.value) : 1,
      unit: (amount ? unit : note).value.trim(),
      steps: amount ? steps.value.trim().split(/\s+/).map(questNumber) : [],
    };
    if (!body.name.trim()) return (error.textContent = 'Gib der Quest einen Namen.');
    if (amount && !(body.target > 0 && body.steps.length <= 2 && body.steps.every((s) => s > 0))) {
      return (error.textContent = 'Ziel und Schrittweite müssen Zahlen größer 0 sein (höchstens 2 Werte).');
    }
    try {
      await api(quest ? `/api/quests/${quest.id}` : '/api/quests', quest ? 'PUT' : 'POST', body);
    } catch (e) {
      return (error.textContent = e.message);
    }
    if (!quest) { day = null; filter = 'open'; }
    dialog.close();
    render();
  });

  const remove = async () => {
    if (!(await ask('Quest löschen?', `„${quest.name}“ verschwindet ab heute. Frühere Tage bleiben erhalten.`))) return;
    if (await attempt(() => api(`/api/quests/${quest.id}?today=${today()}`, 'DELETE'))) {
      dialog.close();
      render();
    }
  };

  const dialog = modal('sheet',
    h('form', { onsubmit: (e) => { e.preventDefault(); save(); }, novalidate: true },
      h('h2', {}, quest ? 'Quest bearbeiten' : 'Neue Quest'),
      field('Name', name), field('Häufigkeit', period), kindField, weekFields, checkFields, amountFields,
      h('label', { class: 'checkline' }, supplement, h('span', {}, 'Supplement (5 XP)')), error,
      h('div', { class: 'row end' },
        quest && h('button', { type: 'button', class: 'btn danger push-left', onclick: remove }, 'Löschen'),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => dialog.close() }, 'Abbrechen'),
        h('button', { class: 'btn' }, 'Speichern'))));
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
    if (fromWithings) toast('Melde dich an und verbinde Withings dann unter Fortschritt neu.', true);
    return showAuth(session.unclaimed);
  }
  account = session.user;
  loadDraft(account);
  document.body.classList.remove('guest');
  addEventListener('hashchange', () => { document.querySelectorAll('dialog:not(.must)').forEach((d) => d.close()); render(); scrollTo(0, 0); });
  // Editoren nicht neu zeichnen; die Trainingsübersicht schon, sie hängt an Tag und Uhrzeit.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && (!location.hash.startsWith('#training') || (!draft && !onPlansPage()))) render(); });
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
