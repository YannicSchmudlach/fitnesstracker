// Übungskatalog und Pläne, wie die API sie liefert, plus die Anzeige dazu.
import { heroArt } from './art.js';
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

export const person = (preferred) => (preferred === 'm' || preferred === 'f' ? preferred : P.person ?? 'm');
export const PERSON = { m: 'Er', f: 'Sie' };
export const fig = (key, who, size = 'thumb', label = '') =>
  h('div', { class: `fig ${size}` }, exerciseFigure(key ?? '', { person: who, animate: size === 'big', label }));

/** Ausführung einer Übung: Schritte und häufigster Fehler. */
export const howTo = (e) => [h('ol', {}, e.steps.map((s) => h('li', {}, s))), h('p', {}, h('strong', {}, 'Häufigster Fehler: '), e.mistake)];

/** Am Inhalt erkannt, denn kopierte und eigene Pläne haben keinen `type`. */
export function isMobility(plan) {
  const all = plan?.days.flatMap((d) => d.exercises.flatMap((x) => (x.m ? [x.m, x.f] : [x]))) ?? [];
  return all.length > 0 && all.every((x) => P.exercises[x.exercise]?.group === 'mobility');
}

/** Aufklappbarer Kasten über dem Training; Mobility hat einen eigenen Text. */
export function careInfo(plan) {
  const mobility = isMobility(plan);
  const text = (label, body) => h('p', {}, h('strong', {}, label), body);
  return h('details', { class: 'card info' },
    h('summary', { 'data-key': 'warmup' }, mobility ? 'So geht Mobility' : 'Aufwärmen & Steigerung'),
    h('div', {}, mobility ? h('p', {}, P.mobility) : [text('Aufwärmen: ', P.warmup), text('Steigerung: ', P.progression)]));
}

export async function setPerson(value) {
  await api('/api/settings', 'PUT', { person: value });
  P.person = value;
  drawHero();
}

/** Das große Bild neben jeder Ansicht. */
export const drawHero = (who) => { $('#hero .heroart').innerHTML = heroArt(person(who)); };

/** Zwei Knöpfe Er/Sie. */
export const personPills = (value, onpick, label = 'Figur') =>
  h('div', { class: 'row', role: 'group', 'aria-label': label }, h('span', { class: 'mono' }, label),
    ['m', 'f'].map((p) => h('button', { type: 'button', class: 'pill', 'data-key': `person-${p}`, 'aria-pressed': String(value === p), onclick: () => onpick(p) }, PERSON[p])));

export const span = ([lo, hi]) => (lo === hi ? String(lo) : `${lo}–${hi}`);
export function targetText(sets, reps, unit, perSide) {
  if (!reps) return `${sets} ${sets === 1 ? 'Satz' : 'Sätze'}`;
  return `${sets} × ${span(reps)}${unit === 'seconds' ? ' s' : ''}${perSide ? ' je Seite' : ''}`;
}

/** „40 kg × 8“, ohne Gewicht „12 Wdh.“, auf Zeit „30 s“. */
export function setText({ weight, reps }, unit = 'reps') {
  const count = unit === 'seconds' ? `${reps} s` : weight > 0 ? String(reps) : `${reps} Wdh.`;
  return weight > 0 ? `${num(weight)} kg × ${count}` : count;
}
export const bestText = (r) => (r.weight > 0 ? `${num(r.weight)} kg` : setText(r, r.unit));
/** Bewegte Kilos; Sekunden zählen nicht. */
export const volume = (w) => w.exercises.reduce(
  (sum, e) => sum + (e.unit === 'seconds' ? 0 : e.sets.reduce((s, x) => s + x.weight * x.reps, 0)), 0);
