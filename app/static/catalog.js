// Übungskatalog und Pläne, wie die API sie liefert, plus die Anzeige dazu.
import { bannerArt, heroArt } from './art.js';
import { exerciseFigure } from './figures.js';
import { $, api, h, num, today } from './ui.js';

export let P = { exercises: {}, plans: [], state: {} };
let exercises; // der Katalog ist groß und ändert sich nicht: einmal je Seitenaufruf
export const loadPlans = async () => {
  const [plans, catalog] = await Promise.all([api(`/api/plans?today=${today()}`), exercises ?? api('/api/exercises')]);
  P = { ...plans, exercises: exercises = catalog };
};

// Namen aus den Vorlagen von Version 1: nur das Bild wird zugeordnet, der Name bleibt.
const ALIASES = { schrägbankdrücken: 'schraegbank', kniebeugen: 'squats', 'rumänisches kreuzheben': 'rumaenisches-kreuzheben-kurzhanteln' };
export function keyByName(name) {
  const n = name.trim().toLowerCase();
  return ALIASES[n] ?? Object.keys(P.exercises).find((k) => P.exercises[k].name.toLowerCase() === n) ?? null;
}
export const infoByName = (name) => P.exercises[keyByName(name)];
export const unitByName = (name) => infoByName(name)?.unit ?? 'reps';

// Wie casefold() auf dem Server, soweit es deutsche Namen betrifft.
const fold = (name) => name.trim().toLowerCase().replaceAll('ß', 'ss');
/** Letzte Werte ohne Ziel (keine Steigerung). */
export const tipByName = (name, unit) => P.tips?.[`${fold(name)}|${unit}`];
/** Vorschlag für eine Planübung: Ziel und Ort entscheiden über die Steigerung. */
export const tipOf = (name, unit, reps, place, sets) => P.tips?.[`${fold(name)}|${unit}|${reps?.[0]}-${reps?.[1]}|${place === 'home' ? 'home' : ''}|${sets}`];

/** Die Figur des Kontos. */
export const person = () => P.person ?? 'm';
export const PERSON = { m: 'Er', f: 'Sie' };
export const fig = (key, who, size = 'thumb', label = '') =>
  h('div', { class: `fig ${size}` }, exerciseFigure(key ?? '', { person: who, animate: size === 'big', label }));

/** Ausführung einer Übung: Schritte und häufigster Fehler. */
export const howTo = (e) => [h('ol', {}, e.steps.map((s) => h('li', {}, s))), h('p', {}, h('strong', {}, 'Häufigster Fehler: '), e.mistake)];

/** Bereiche ohne Bewertung. */
export const GENTLE = ['mobility', 'yoga', 'roller', 'feet', 'balance', 'posture', 'lordosis'];
const groupsOf = (plan) => plan?.days.flatMap((d) => d.exercises.flatMap((x) => (x.m ? [x.m, x.f] : [x])))
  .map((x) => P.exercises[x.exercise]?.group) ?? [];

/** Fertige Pläne am Typ, kopierte und eigene (ohne `type`) am Inhalt. */
export function isGentle(plan) {
  if (plan?.type) return GENTLE.includes(plan.type);
  const groups = groupsOf(plan);
  return groups.length > 0 && groups.every((g) => GENTLE.includes(g));
}

/** Aufklappbarer Kasten über dem Training; sanfte Pläne haben den Text ihres Typs, eigene den ihres häufigsten Bereichs. */
export function careInfo(plan) {
  const groups = groupsOf(plan);
  const count = (group) => groups.filter((g) => g === group).length;
  const care = isGentle(plan) && P.care[P.care[plan.type] ? plan.type : [...GENTLE].sort((a, b) => count(b) - count(a))[0]];
  const text = (label, body) => h('p', {}, h('strong', {}, label), body);
  return h('details', { class: 'card info' },
    h('summary', { 'data-key': 'warmup' }, care ? care.title : 'Aufwärmen & Steigerung'),
    h('div', {}, care ? h('p', {}, care.text) : [text('Aufwärmen: ', P.warmup), text('Steigerung: ', P.progression)]));
}

/** Das große Bild neben jeder Ansicht; angemeldet dieselbe Stadtkarte wie auf „Heute“. */
export const drawHero = (who) => {
  $('#hero .heroart').innerHTML = (document.body.classList.contains('guest') ? heroArt : bannerArt)(who ?? person());
};

/** Zwei Knöpfe Er/Sie. */
export const personPills = (value, onpick, label = 'Figur') =>
  h('div', { class: 'row', role: 'group', 'aria-label': label }, h('span', { class: 'mono' }, label),
    ['m', 'f'].map((p) => h('button', { type: 'button', class: 'pill', 'data-key': `person-${p}`, 'aria-pressed': String(value === p), onclick: () => onpick(p) }, PERSON[p])));

export const span = ([lo, hi]) => (lo === hi ? String(lo) : `${lo}–${hi}`);
export function targetText(sets, reps, unit, perSide) {
  if (!reps) return `${sets} ${sets === 1 ? 'Satz' : 'Sätze'}`;
  return `${sets} × ${span(reps)}${unit === 'seconds' ? ' s' : ''}${perSide ? ' je Seite' : ''}`;
}

/** Name des Satzes j; bei Übungen auf Zeit je Seite (t.sides) abwechselnd „1 links“, „1 rechts“. */
export const setName = (exercise, j) => (exercise.t?.sides ? `${Math.floor(j / 2) + 1} ${j % 2 ? 'rechts' : 'links'}` : String(j + 1));

/** „40 kg × 8“, ohne Gewicht „12 Wdh.“, auf Zeit „30 s“. */
export function setText({ weight, reps }, unit = 'reps') {
  const count = unit === 'seconds' ? `${reps} s` : weight > 0 ? String(reps) : `${reps} Wdh.`;
  return weight > 0 ? `${num(weight)} kg × ${count}` : count;
}
/** Bewegte Kilos; Sekunden zählen nicht. */
export const volume = (w) => w.exercises.reduce(
  (sum, e) => sum + (e.unit === 'seconds' ? 0 : e.sets.reduce((s, x) => s + x.weight * x.reps, 0)), 0);
