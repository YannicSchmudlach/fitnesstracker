// Pläne im Tab Training: ansehen, nutzen, eigene bauen.
import { render } from './app.js';
import { careInfo, fig, howTo, P, PERSON, person, personPills, setPerson, targetText } from './catalog.js';
import { duoStart, startDay } from './guided.js';
import { $, api, ask, attempt, h, modal, once, toast } from './ui.js';

let page = null; // null | {name: 'list'} | {name: 'detail', key} | {name: 'edit', key, plan, original}
const filter = { type: '', place: '', who: '' };
let storageKey; // Editor-Entwurf, je Konto wie beim Trainingsentwurf

const keep = () => (page?.name === 'edit' ? localStorage.setItem(storageKey, JSON.stringify(page)) : localStorage.removeItem(storageKey));

export function loadPlanDraft(account) {
  storageKey = `iron-arc-plan:${account.name.toLowerCase()}`;
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(storageKey));
  } catch { /* kaputter Entwurf: ohne weitermachen */ }
  page = saved?.name === 'edit' && typeof saved.plan?.name === 'string' && Array.isArray(saved.plan.days)
    && saved.plan.days.every((d) => Array.isArray(d?.exercises)) ? saved : null;
}

/** Nach einem Import gehört der Schlüssel nicht mehr zu diesem Plan: als neuen Plan weiterbearbeiten. */
export function detachPlanDraft() {
  if (page?.name !== 'edit') return;
  page.key = null;
  keep();
}

/** Tab „Training“ erneut angetippt: zurück zur Übersicht, außer der Editor hat Ungespeichertes. */
export function leavePlans() {
  if (!page || (page.name === 'edit' && JSON.stringify(page.plan) !== page.original)) return false;
  showPlansPage(null);
  return true;
}

export const showPlansPage = (next) => { page = next; keep(); };
const go = async (next) => { showPlansPage(next); await render(); scrollTo(0, 0); };

const PLACES = { gym: 'Gym', home: 'Zuhause', office: 'Büro', any: 'Überall' };
const WHO = { all: 'Für alle', m: 'Für ihn', f: 'Für sie', duo: 'Duo' };
const TYPES = { fullbody: 'Ganzkörper', push: 'Push', pull: 'Pull', legs: 'Beine', split: 'Split', core: 'Bauch', mobility: 'Mobility' };
const planOf = (key) => P.plans.find((p) => p.key === key);
const badges = (plan) => h('span', { class: 'row tags' },
  [plan.own ? 'Dein Plan' : TYPES[plan.type], PLACES[plan.place], WHO[plan.for], plan.days_per_week && `${plan.days_per_week}× pro Woche`, P.active === plan.key && '✓ Aktiv']
    .filter(Boolean).map((t) => h('span', { class: 'badge' }, t)));
const dayButtons = (plan, key) => plan.days.length > 1 && h('div', { class: 'row' }, plan.days.filter((d) => d.key !== key).map((d) =>
  h('button', { class: 'pill', 'data-key': `start-${d.key}`, onclick: () => startDay(plan, d.key) }, d.name)));

/** Allein und zu zweit; bei Duo-Plänen steht „zu zweit“ vorn. */
function startButtons(plan, day, label, size, key) {
  const duo = plan.for === 'duo';
  const buttons = [
    h('button', { class: `btn${duo ? ' ghost' : ''}${size}`, 'data-key': key, onclick: () => startDay(plan, day) }, duo ? 'Allein' : label),
    h('button', { class: `btn${duo ? '' : ' ghost'}${size}`, onclick: () => duoStart(plan, (partner) => startDay(plan, day, partner)) }, duo ? '▶ Zu zweit' : 'Zu zweit'),
  ];
  return duo ? buttons.reverse() : buttons;
}

/** Oben auf der Trainingsseite: der nächste Tag des aktiven Plans. */
export function activeCard() {
  const plan = planOf(P.active);
  if (!plan) {
    return h('section', { class: 'card plancard' }, h('h2', {}, 'Trainingspläne'), h('p', { class: 'hint' }, 'Wähle einen fertigen Plan oder baue deinen eigenen.'),
      h('button', { class: 'btn wide', 'data-key': 'plans', onclick: () => go({ name: 'list' }) }, 'Pläne ansehen'));
  }
  const next = plan.days.find((d) => d.key === P.state[plan.key].next);
  return h('section', { class: 'card plancard' },
    h('p', { class: 'mono accent' }, `Dein Plan · ${plan.name}`),
    h('h2', {}, plan.days.length > 1 ? `Als Nächstes: ${next.name}` : next.name),
    startButtons(plan, next.key, `▶ ${next.name} starten`, ' wide', 'nextday'),
    dayButtons(plan, next.key),
    h('div', { class: 'row spread' },
      h('button', { class: 'pill', 'data-key': 'plandetail', onclick: () => go({ name: 'detail', key: plan.key }) }, 'Plan ansehen'),
      h('button', { class: 'pill', 'data-key': 'plans', onclick: () => go({ name: 'list' }) }, 'Alle Pläne')));
}

const back = (to, label, after) => h('button', { class: 'pill', 'data-key': 'back', onclick: async () => { await go(to); after?.(); } }, `‹ ${label}`);

/** Zurück aus der Detailseite: wieder beim Plan landen, falls der Filter ihn zeigt. */
function showPlan(key) {
  const el = $(`[data-key="${CSS.escape(key)}"]`);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: 'center' });
}

function list() {
  const pills = (field, label, options) => h('div', { class: 'row planfilter', role: 'group', 'aria-label': label }, Object.entries({ '': 'Alle', ...options }).map(([value, label]) =>
    h('button', { class: 'pill', 'data-key': `${field}-${value}`, 'aria-pressed': String(filter[field] === value), onclick: () => { filter[field] = value; render(); } }, label)));
  // Pläne für alle gehören auch zu „ihn“ und „sie“; „Duo“ meint nur Pläne mit zwei Varianten.
  const fits = (p) => (!filter.type || p.type === filter.type)
    && (!filter.place || p.place === filter.place || p.place === 'any')
    && (!filter.who || p.for === filter.who || (p.for === 'all' && filter.who !== 'duo'));
  // Pläne für alle zuerst, sonst Reihenfolge wie in der Datei.
  const first = (p) => p.for === 'all' && p.type !== 'core';
  const ready = P.plans.filter((p) => !p.own && fits(p)).sort((a, b) => first(b) - first(a));
  const item = (p) => h('li', {}, h('button', { class: 'card planitem', 'data-key': p.key, onclick: () => go({ name: 'detail', key: p.key }) },
    h('strong', {}, p.name), badges(p), h('span', { class: 'hint' }, p.days.map((d) => d.name).join(' · '))));
  const own = P.plans.filter((p) => p.own);
  return [
    back(null, 'Training'),
    h('h1', {}, 'PLÄNE'),
    h('h2', { class: 'label planlabel' }, 'Training'), pills('type', 'Training', TYPES),
    h('h2', { class: 'label planlabel' }, 'Ort'), pills('place', 'Ort', { gym: 'Gym', home: 'Zuhause', office: 'Büro' }),
    h('h2', { class: 'label planlabel' }, 'Person'), pills('who', 'Person', WHO),
    h('button', { class: 'btn ghost wide', 'data-key': 'newplan', onclick: () => edit(null, { name: 'Mein Plan', person: null, days: [newDay(1)] }) }, '+ Eigenen Plan anlegen'),
    own.length ? [h('h2', { class: 'label' }, 'Deine Pläne'), h('ul', { class: 'planlist' }, own.map(item))] : null,
    h('h2', { class: 'label' }, `Fertige Pläne · ${ready.length}`),
    h('ul', { class: 'planlist' }, ready.map(item)),
    !ready.length && h('p', { class: 'hint' }, `Kein fertiger Plan für diese Auswahl.${filter.who === 'duo' ? ' Jeder Plan geht auch zu zweit.' : ''}`),
    h('p', { class: 'hint note' }, P.note),
  ];
}

function exerciseRow(x, rest, who, tag) {
  const e = P.exercises[x.exercise];
  const name = e?.name ?? x.name;
  const alt = P.exercises[x.alternative]?.name;
  return h('div', { class: 'exrow' },
    fig(x.exercise ?? x.figure, who, 'thumb', name),
    h('div', {},
      tag && h('span', { class: 'mono accent' }, tag),
      h('strong', {}, name),
      h('span', { class: 'mono' }, `${targetText(x.sets, x.reps, e?.unit, e?.per_side)} · Pause ${rest} s`),
      x.optional && h('span', { class: 'badge' }, 'Optional'),
      alt && h('span', { class: 'hint' }, `Alternative: ${alt}`),
      x.hint && h('span', { class: 'hint' }, x.hint)));
}

function detail(plan) {
  const duo = plan.for === 'duo';
  const who = person(plan.for);
  const state = P.state[plan.key];
  const use = async () => {
    if (await attempt(() => api('/api/settings', 'PUT', { plan: plan.key }))) {
      toast(`„${plan.name}“ ist jetzt dein Plan.`);
      await go(null);
    }
  };
  return [
    back({ name: 'list' }, 'Alle Pläne', () => showPlan(plan.key)),
    h('h1', {}, plan.name),
    badges(plan),
    plan.summary && h('p', {}, plan.summary),
    h('div', { class: 'planactions' },
    h('button', { class: 'btn wide', 'data-key': 'use', onclick: use }, 'Diesen Plan nutzen'),
    h('button', { class: 'btn ghost wide', 'data-key': 'copy', onclick: () => edit(null, copyOf(plan)) }, 'Kopieren & anpassen'),
    plan.own && h('div', { class: 'row spread' },
      h('button', { class: 'btn ghost', 'data-key': 'edit', onclick: () => edit(plan.key, copyOf(plan, plan.name)) }, 'Bearbeiten'),
      h('button', {
        class: 'btn danger', 'data-key': 'delplan',
        onclick: async () => {
          if (!(await ask('Plan löschen?', `„${plan.name}“ wird gelöscht. Gespeicherte Trainings bleiben.`))) return;
          if (await attempt(() => api(`/api/plans/${plan.id}`, 'DELETE'))) await go({ name: 'list' });
        },
      }, 'Löschen'))),
    (duo || !plan.for || plan.for === 'all') && personPills(who, async (p) => { await attempt(() => setPerson(p)); render(); }, duo ? 'Allein trainiere ich als' : 'Figur'),
    plan.start_phase && h('p', { class: 'notice' }, h('strong', {}, state.starter ? 'Einstiegsphase läuft. ' : 'Einstieg: '), plan.start_phase),
    careInfo(plan),
    plan.days.map((d) => h('section', { class: 'planday' },
      h('h2', {}, d.name),
      h('p', { class: 'mono' }, [d.minutes && `ca. ${d.minutes} Min.`, `${d.exercises.length} ${d.exercises.length === 1 ? 'Übung' : 'Übungen'}`, plan.days.length > 1 && state.next === d.key && 'Als Nächstes dran'].filter(Boolean).join(' · ')),
      h('ul', { class: 'card' }, d.exercises.map((x) => h('li', {}, x.m
        ? ['m', 'f'].map((p) => exerciseRow(x[p], x.rest, p, PERSON[p]))
        : exerciseRow(x, x.rest, who)))),
      h('div', { class: 'row' },
        startButtons(plan, d.key, '▶ Starten', '', `go-${d.key}`)))),
    h('p', { class: 'hint note' }, P.note),
  ];
}

// --- Editor ---

const newKey = () => crypto.randomUUID().slice(0, 8);
const newDay = (n) => ({ key: newKey(), name: `Tag ${n}`, exercises: [] });
const blank = (exercise, name = '') => ({ exercise, name, figure: null, sets: P.exercises[exercise]?.group === 'mobility' ? 2 : 3, reps: P.exercises[exercise]?.unit === 'seconds' ? [20, 45] : [8, 12], rest: P.exercises[exercise]?.group === 'mobility' ? 30 : 90, hint: '', optional: false, alternative: null });

/** Ein fertiger Plan als eigener; aus Duo-Plänen wird die Seite der Person. */
function copyOf(plan, name = `${plan.name} (Kopie)`.slice(0, 60)) {
  const who = person(plan.for);
  return {
    name,
    person: plan.for === 'm' || plan.for === 'f' ? plan.for : plan.for === 'duo' ? who : null,
    days: plan.days.map((d) => ({
      key: d.key,
      name: d.name,
      exercises: d.exercises.map((x) => {
        const side = x.m ? { ...x[who], rest: x.rest } : x;
        return { ...blank(side.exercise, side.name ?? ''), ...side };
      }),
    })),
  };
}

const addRange = (x) => { x.range ??= { lo: String(x.reps[0]), hi: String(x.reps[1]) }; };
function edit(key, plan) {
  plan.days.forEach((d) => d.exercises.forEach(addRange));
  return go({ name: 'edit', key, plan, original: JSON.stringify(plan) });
}

const GROUPS = { '': 'Alle', mobility: 'Mobility', push: 'Push', pull: 'Pull', legs: 'Beine', core: 'Rumpf', full: 'Ganzkörper' };
const chosen = { group: '', cali: false, home: false, muscle: '' }; // Filter bleiben bis zum Neuladen, der Suchtext nicht
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss');
/** Beide Schreibweisen, damit „Hüfte“, „Huefte“ und „hufte“ gleich viel finden. */
const index = (s) => `${fold(s)} ${fold(s.replace(/[äöü]/gi, '$&e'))}`;

/** Übung ansehen, bevor man sie nimmt. Liegt über der Auswahl, die so unverändert bleibt. */
function preview(key, who, take) {
  const e = P.exercises[key];
  const dialog = modal('sheet howto info',
    h('h2', {}, e.name),
    fig(key, who, 'big', e.name),
    h('p', { class: 'mono' }, [e.muscles.join(', '), e.per_side && 'je Seite', e.unit === 'seconds' && 'auf Zeit'].filter(Boolean).join(' · ')),
    e.load_hint && h('p', { class: 'hint' }, `kg: ${e.load_hint}`),
    h('div', {}, howTo(e)),
    h('div', { class: 'row end' },
      h('button', { type: 'button', class: 'btn ghost', autofocus: true, onclick: () => dialog.close() }, 'Zurück'),
      h('button', { type: 'button', class: 'btn', onclick: () => { dialog.close(); take(); } }, 'Übernehmen')));
  dialog.scrollTop = 0;
}

/** Übung aus dem Katalog wählen. custom: auch frei benennen. Liefert {exercise, name} oder null. */
export function pickExercise(who, custom) {
  return new Promise((resolve) => {
    let picked = null;
    const choose = (value) => { picked = value; dialog.close(); };
    const all = Object.entries(P.exercises);
    const items = all.map(([key, e]) => {
      const take = () => choose({ exercise: key, name: '' });
      return h('li', {},
        h('button', { type: 'button', class: 'exrow', onclick: take },
          h('div', { class: 'fig thumb', 'data-ex': key }), h('span', {}, h('strong', {}, e.name), h('span', { class: 'mono' }, e.muscles.join(', ')))),
        h('button', { type: 'button', class: 'square', 'aria-label': `${e.name} ansehen`, onclick: () => preview(key, who, take) }, 'i'));
    });
    const texts = all.map(([, e]) => index(`${e.name} ${e.muscles.join(' ')}`));
    const list = h('ul', {}, items);
    const count = h('p', { class: 'mono', 'aria-live': 'polite' });
    const muscle = h('select', { 'aria-label': 'Muskel oder Region', onchange: () => { chosen.muscle = muscle.value; apply(); } });
    const empty = h('div', { class: 'center' }, h('p', { class: 'hint' }, 'Keine Übung passt zu Suche und Filtern.'),
      h('button', {
        type: 'button', class: 'pill',
        onclick: () => { Object.assign(chosen, { group: '', cali: false, home: false, muscle: '' }); search.value = ''; apply(); search.focus(); },
      }, 'Filter zurücksetzen'));
    const pill = (label, pressed, toggle) => {
      const el = h('button', { type: 'button', class: 'pill', onclick: () => { toggle(); apply(); } }, label);
      el.sync = () => el.setAttribute('aria-pressed', String(pressed()));
      return el;
    };
    const groups = Object.entries(GROUPS).map(([value, label]) => pill(label, () => chosen.group === value, () => { chosen.group = value; }));
    const flags = [['cali', 'Calisthenics'], ['home', 'Zuhause']].map(([f, label]) => pill(label, () => chosen[f], () => { chosen[f] = !chosen[f]; }));
    const apply = () => {
      for (const el of [...groups, ...flags]) el.sync();
      const base = all.map(([, e]) => (!chosen.group || e.group === chosen.group)
        && (!chosen.cali || !!e.calisthenics)
        && (!chosen.home || e.places.includes('home')));
      const muscles = [...new Set(all.flatMap(([, e], i) => (base[i] ? e.muscles : [])))].sort((a, b) => a.localeCompare(b, 'de'));
      if (!muscles.includes(chosen.muscle)) chosen.muscle = '';
      muscle.replaceChildren(new Option('Alle Regionen', ''), ...muscles.map((m) => new Option(m)));
      muscle.value = chosen.muscle;
      const words = fold(search.value).split(/\s+/);
      let hits = 0;
      all.forEach(([, e], i) => {
        const show = base[i] && (!chosen.muscle || e.muscles.includes(chosen.muscle)) && words.every((word) => texts[i].includes(word));
        items[i].hidden = !show;
        hits += show;
      });
      count.textContent = `${hits} ${hits === 1 ? 'Übung' : 'Übungen'}`;
      empty.hidden = hits > 0;
      list.scrollTop = 0;
    };
    const search = h('input', {
      type: 'search', placeholder: 'Übung oder Muskel suchen', 'aria-label': 'Übung suchen', autofocus: true,
      oninput: () => apply(),
    });
    const name = h('input', { maxlength: 60, placeholder: 'Eigener Name', 'aria-label': 'Name einer eigenen Übung' });
    const add = () => name.value.trim() && choose({ exercise: null, name: name.value.trim() });
    // preventDefault: sonst drückt dasselbe Enter nach dem Schließen wieder „+ Übung“.
    name.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } };
    const dialog = modal('sheet picker',
      h('h2', {}, custom ? 'Übung hinzufügen' : 'Bild wählen'),
      search,
      h('div', { class: 'row groups', role: 'group', 'aria-label': 'Bereich' }, groups),
      h('div', { class: 'row', role: 'group', 'aria-label': 'Weitere Filter' }, flags),
      h('div', { class: 'row muscles' }, muscle, count),
      empty,
      list,
      custom && h('div', { class: 'row custom' }, name, h('button', { type: 'button', class: 'btn ghost', onclick: add }, 'Eigene anlegen')),
      h('button', { type: 'button', class: 'btn ghost wide', onclick: () => dialog.close() }, 'Abbrechen'));
    // Bilder erst zeichnen, wenn die Zeile in die Nähe kommt: hunderte SVGs auf einmal stocken am Handy.
    const near = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        near.unobserve(target);
        target.replaceWith(fig(target.dataset.ex, who));
      }
    }, { root: list, rootMargin: '200px' });
    apply();
    groups[Object.keys(GROUPS).indexOf(chosen.group)].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    for (const box of list.querySelectorAll('[data-ex]')) near.observe(box);
    dialog.addEventListener('close', () => { near.disconnect(); resolve(picked); });
  });
}

function editor() {
  const { plan, key } = page;
  keep();
  const who = person(plan.person);
  const bind = (target, field, props) => h('input', { ...props, value: target[field], autocomplete: 'off', oninput: (e) => { target[field] = e.target.value; keep(); } });
  const number = (target, field, label, dataKey) => h('label', {}, h('span', { class: 'mono' }, label),
    bind(target, field, { inputmode: 'numeric', maxlength: 4, 'data-key': dataKey }));
  const move = (items, i, by, di) => h('button', {
    class: 'square', 'data-key': `d${di}x${i}m${by}`, 'aria-label': by < 0 ? 'Nach oben' : 'Nach unten', disabled: !items[i + by],
    onclick: async () => {
      const to = i + by;
      [items[i], items[to]] = [items[to], items[i]];
      await render();
      // Der Fokus wandert mit der Übung; am Rand ist nur die Gegenrichtung bedienbar.
      $(`[data-key="d${di}x${to}m${items[to + by] ? by : -by}"]`)?.focus();
    },
  }, by < 0 ? '↑' : '↓');
  const remove = (items, i, label, filled) => h('button', {
    class: 'square', 'aria-label': `${label} entfernen`,
    onclick: async () => {
      if (filled && !(await ask('Entfernen?', `„${label}“ wird aus dem Plan genommen.`, 'Entfernen'))) return;
      items.splice(i, 1);
      render();
    },
  }, '×');

  const row = (d, di) => (x, i) => {
    addRange(x);
    const e = P.exercises[x.exercise];
    const name = e?.name ?? x.name;
    const id = `d${di}x${i}`;
    return h('li', { class: 'exercise' },
      h('div', { class: 'exrow' }, fig(x.exercise ?? x.figure, who, 'thumb', name),
        h('div', {},
          e ? h('strong', {}, name) : bind(x, 'name', { maxlength: 60, 'aria-label': 'Name der Übung', 'data-key': `${id}name` }),
          e?.per_side && h('span', { class: 'mono' }, 'Werte je Seite'),
          !e && h('button', {
            class: 'pill', 'data-key': `${id}fig`,
            onclick: async () => {
              const pick = await pickExercise(who, false);
              if (pick) { x.figure = pick.exercise; render(); }
            },
          }, 'Bild wählen'))),
      h('div', { class: 'numbers' }, number(x, 'sets', 'Sätze', `${id}sets`), number(x.range, 'lo', e?.unit === 'seconds' ? 'Sek. von' : 'Wdh. von', `${id}lo`),
        number(x.range, 'hi', 'bis', `${id}hi`), number(x, 'rest', 'Pause s', `${id}rest`)),
      h('div', { class: 'row end2' }, move(d.exercises, i, -1, di), move(d.exercises, i, 1, di), remove(d.exercises, i, name, true)));
  };

  const save = once(async () => {
    const int = (v) => (/^\s*\d+\s*$/.test(v) ? Number(v) : -1);
    const body = {
      name: plan.name.trim(), person: plan.person,
      days: plan.days.map((d) => ({
        key: d.key, name: d.name.trim(),
        exercises: d.exercises.map(({ range, ...x }) => ({ ...x, name: x.name.trim(), sets: int(x.sets), rest: int(x.rest), reps: range ? [int(range.lo), int(range.hi)] : x.reps })),
      })),
    };
    const problem = !body.name ? 'Gib dem Plan einen Namen.'
      : body.days.some((d) => !d.name || !d.exercises.length) ? 'Jeder Tag braucht einen Namen und mindestens eine Übung.'
        : body.days.flatMap((d) => d.exercises).some((x) => !(x.exercise || x.name) || x.sets < 1 || x.sets > 20 || x.rest < 0 || x.rest > 900 || x.reps[0] < 1 || x.reps[1] > 1000 || x.reps[0] > x.reps[1])
          ? 'Prüfe die Übungen: Name, 1–20 Sätze, Bereich von–bis (1–1000), Pause bis 900 s.' : '';
    if (problem) return toast(problem, true);
    await attempt(async () => {
      const result = await api(key ? `/api/plans/${key.slice(4)}` : '/api/plans', key ? 'PUT' : 'POST', body);
      toast('Plan gespeichert.');
      await go({ name: 'detail', key: result.key });
    });
  });

  return [
    h('h1', {}, key ? 'PLAN ÄNDERN' : 'NEUER PLAN'),
    h('label', { class: 'stack' }, h('span', { class: 'mono' }, 'Name des Plans'), bind(plan, 'name', { maxlength: 60, 'data-key': 'planname' })),
    personPills(plan.person, (p) => { plan.person = plan.person === p ? null : p; render(); }),
    plan.days.map((d, di) => h('section', { class: 'planday' },
      h('div', { class: 'row dayname' }, bind(d, 'name', { maxlength: 60, 'aria-label': `Name von Tag ${di + 1}`, 'data-key': `day${di}` }),
        plan.days.length > 1 && remove(plan.days, di, d.name, d.exercises.length > 0)),
      h('ul', { class: 'exercises' }, d.exercises.map(row(d, di))),
      h('button', {
        class: 'btn ghost wide', 'data-key': `add${di}`, disabled: d.exercises.length >= 40,
        onclick: async () => {
          const pick = await pickExercise(who, true);
          if (pick) { d.exercises.push(blank(pick.exercise, pick.name)); render(); }
        },
      }, '+ Übung'))),
    h('button', { class: 'btn ghost wide', 'data-key': 'addday', disabled: plan.days.length >= 7, onclick: () => { plan.days.push(newDay(plan.days.length + 1)); render(); } }, '+ Tag'),
    h('button', { class: 'btn wide', 'data-key': 'saveplan', onclick: save }, 'Plan speichern'),
    h('button', {
      class: 'btn danger wide',
      onclick: async () => { if (await ask('Änderungen verwerfen?', 'Der Plan wird nicht gespeichert.', 'Verwerfen')) go(key ? { name: 'detail', key } : { name: 'list' }); },
    }, 'Abbrechen'),
  ];
}

export function plansPage() {
  if (!page) return null;
  if (page.name === 'detail' && !planOf(page.key)) page = { name: 'list' };
  const nodes = page.name === 'list' ? list() : page.name === 'detail' ? detail(planOf(page.key)) : editor();
  return nodes.flat().filter(Boolean);
}
