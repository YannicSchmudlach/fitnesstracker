import { heroArt, icon, questArt, questIcon } from './art.js';
import { showProgress } from './progress.js';
import { showTraining } from './training.js';
import { $, api, art, ask, attempt, h, modal, niceDay, num, once, shiftDay, today } from './ui.js';

const view = $('#view');
let day = null; // null = heute, damit ein offener Tab nach Mitternacht richtig bleibt
let filter = 'open';
let run = 0;
let busy = false; // sperrt die Quest-Liste, solange eine Buchung läuft

export function setChips(data) {
  const { level, streak } = data;
  $('#chips').replaceChildren(
    h('span', { class: 'chip fire', title: 'Streak in Tagen' }, art(icon('flame'), 'ico'), String(streak)),
    h('span', { class: 'chip', title: `${level.xp} XP gesamt` }, `LVL ${level.level}`),
  );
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
  const show = { heute: showToday, training: showTraining, fortschritt: showProgress }[route] || showToday;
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
    ? ['Noch keine Quests', 'Lege mit + deine erste tägliche Quest an.']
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
    h('section', { class: 'levelline' },
      h('span', { class: 'mono' }, `Level ${level.level}`), xpBar(level.into, level.need, 'XP bis zum nächsten Level'),
      h('span', { class: 'mono' }, `${level.into}/${level.need} XP`)),
    h('div', { class: 'row filters' },
      tab('open', 'Offen', open.length), tab('done', 'Erledigt', done.length),
      h('button', { class: 'square push', 'data-key': 'add', 'aria-label': 'Neue Quest', onclick: () => editQuest() }, '+')),
    shown.length
      ? h('ul', { class: 'quests' }, shown.map((q) => questCard(q, date)))
      : h('div', { class: 'empty' }, h('h2', {}, empty[0]), h('p', {}, empty[1])),
  ];
}

function questCard(quest, date) {
  const amount = quest.kind === 'amount';
  const step = async (delta, button) => {
    if (busy) return;
    busy = true;
    const card = button.closest('li');
    const saved = await attempt(() => api('/api/entries', 'POST', { quest_id: quest.id, date, today: today(), delta }));
    if (saved && filter === 'open') await celebrate(card, quest.id, date, button.dataset.key);
    await render();
    busy = false;
  };
  const stepButton = (delta) =>
    h('button', {
      class: 'pill', 'data-key': `q${quest.id}:${delta}`, disabled: delta < 0 && quest.value <= 0,
      'aria-label': `${quest.name}: ${num(Math.abs(delta))} ${quest.unit} ${delta < 0 ? 'abziehen' : 'hinzufügen'}`,
      onclick: (e) => step(delta, e.currentTarget),
    }, `${delta < 0 ? '−' : '+'}${num(Math.abs(delta))}`);

  return h('li', { class: `quest${quest.done ? ' done' : ''}` },
    art(questArt(quest)),
    h('div', { class: 'qhead' },
      h('span', { class: 'badge' }, quest.done ? '✓ +20 XP' : '+20 XP'),
      quest.deleted_on === null && h('button', { class: 'badge', 'data-key': `q${quest.id}:edit`, 'aria-label': `${quest.name} bearbeiten`, onclick: () => busy || editQuest(quest) }, '✎')),
    h('div', { class: 'qbody' },
      h('div', { class: 'qtext' },
        h('h2', {}, art(icon(questIcon(quest)), 'ico'), ' ', quest.name),
        h('p', { class: 'mono' }, amount ? `${num(quest.value)} / ${num(quest.target)} ${quest.unit}` : `Täglich${quest.unit ? ` · ${quest.unit}` : ''}`)),
      !amount && h('button', {
        class: 'check', 'data-key': `q${quest.id}:check`, 'aria-pressed': String(quest.done), 'aria-label': `${quest.name} erledigt`,
        onclick: (e) => step(quest.done ? -1 : 1, e.currentTarget),
      }, '✓')),
    amount && xpBar(quest.value, quest.target, `${quest.name}: Fortschritt`, 12),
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

const toNumber = (text) => (/^\s*\d+([.,]\d+)?\s*$/.test(text) ? Number(text.trim().replace(',', '.')) : NaN);

function editQuest(quest) {
  const field = (label, input) => h('label', {}, h('span', { class: 'mono' }, label), input);
  const name = h('input', { value: quest?.name ?? '', maxlength: 60, required: true, autofocus: true });
  const kind = h('select', { disabled: !!quest },
    h('option', { value: 'check' }, 'Ja / Nein (abhaken)'), h('option', { value: 'amount' }, 'Menge (z. B. Liter)'));
  kind.value = quest?.kind ?? 'check';
  const note = h('input', { value: quest?.kind === 'check' ? quest.unit : '', maxlength: 12, placeholder: 'z. B. 5 g' });
  const target = h('input', { value: quest?.kind === 'amount' ? num(quest.target).replace(/\./g, '') : '', inputmode: 'decimal', placeholder: '3' });
  const unit = h('input', { value: quest?.kind === 'amount' ? quest.unit : '', maxlength: 12, placeholder: 'l' });
  const steps = h('input', { value: quest?.steps.map((s) => String(s).replace('.', ',')).join(' ') ?? '', placeholder: '0,25 0,5' });
  const checkFields = h('div', {}, field('Hinweis (optional)', note));
  const amountFields = h('div', {}, field('Tagesziel', target), field('Einheit', unit), field('Schritte (1 oder 2, mit Leerzeichen)', steps),
    quest && h('p', { class: 'hint' }, 'Ein neues Ziel gilt ab heute, frühere Tage bleiben wie sie waren.'));
  const sync = () => { checkFields.hidden = kind.value !== 'check'; amountFields.hidden = kind.value !== 'amount'; };
  kind.onchange = sync;
  sync();
  const error = h('p', { class: 'error', role: 'alert' });

  const save = once(async () => {
    const amount = kind.value === 'amount';
    const body = {
      name: name.value, kind: kind.value, today: today(),
      target: amount ? toNumber(target.value) : 1,
      unit: (amount ? unit : note).value.trim(),
      steps: amount ? steps.value.trim().split(/\s+/).map(toNumber) : [],
    };
    if (!body.name.trim()) return (error.textContent = 'Gib der Quest einen Namen.');
    if (amount && !(body.target > 0 && body.steps.length <= 2 && body.steps.every((s) => s > 0))) {
      return (error.textContent = 'Ziel und Schritte müssen Zahlen größer 0 sein (höchstens 2 Schritte).');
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
      field('Name', name), field('Art', kind), checkFields, amountFields, error,
      h('div', { class: 'row end' },
        quest && h('button', { type: 'button', class: 'btn danger push-left', onclick: remove }, 'Löschen'),
        h('button', { type: 'button', class: 'btn ghost', onclick: () => dialog.close() }, 'Abbrechen'),
        h('button', { class: 'btn' }, 'Speichern'))));
}

$('#hero').append(art(heroArt(), 'art heroart'),
  h('p', { class: 'kanji' }, '鉄の章'),
  h('p', { class: 'headline' }, 'Mach dein Training zum ', h('em', {}, 'Game')));

addEventListener('hashchange', () => { document.querySelectorAll('dialog').forEach((d) => d.close()); render(); scrollTo(0, 0); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !location.hash.startsWith('#training')) render(); });
render();
