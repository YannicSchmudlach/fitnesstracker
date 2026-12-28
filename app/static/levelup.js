// Level-up: Vollbild-Animation, sobald ein Konto ein neues höchstes Level erreicht.
import { figure } from './art.js';
import { person } from './catalog.js';
import { $, art, h, modal } from './ui.js';

let shown = Promise.resolve();
/** Löst sich auf, sobald keine Animation mehr offen ist. */
export const levelUpShown = () => shown;

export function checkLevel({ level, into, need }, name) {
  // Erst nach der Pflichtfrage „Er oder Sie?“: die lädt danach neu und kommt wieder hier an.
  if ($('dialog.must')) return;
  const key = `iron-arc-level:${name.toLowerCase()}`;
  const seen = Number(localStorage.getItem(key));
  if (level <= seen) return; // sinkt es durch Abhaken, bleibt das gesehene Level stehen
  localStorage.setItem(key, String(level));
  if (seen) shown = celebrate(seen, level, need - into);
}

const many = (n, style) => Array.from({ length: n }, (_, i) => h('i', { style: style(i) }));

function celebrate(from, to, missing) {
  const deco = (className, ...children) => h('div', { class: className, 'aria-hidden': 'true' }, ...children);
  const dialog = modal('levelup',
    h('h2', { class: 'sr' }, `Level ${to} erreicht`),
    deco('lv-lines'),
    deco('lv-sun'),
    art(figure(person()), 'lv-hero'),
    deco('lv-sparks', many(28, (i) => `--a:${i * 137.5}deg;--d:${30 + ((i * 17) % 34)}vmin;--t:${(i % 7) * 0.07}s`)),
    deco('lv-kana', 'レベルアップ'),
    deco('lv-head',
      h('p', { class: 'lv-title' }, h('span', {}, 'LEVEL'), h('em', {}, 'UP')),
      h('div', { class: 'lv-plaque' }, h('span', { class: 'mono' }, 'Level'), h('b', {}, h('s', {}, String(from)), h('strong', {}, String(to))))),
    h('div', { class: 'lv-foot' },
      h('p', { class: 'mono' }, `Noch ${missing} XP bis Level ${to + 1}`),
      h('button', { class: 'btn wide', autofocus: true }, 'Weiter')),
    deco('lv-flash'));
  // Tippen irgendwo schließt, auch der Knopf; der zweite Klick eines Doppeltipps nicht.
  dialog.addEventListener('click', (e) => { if (e.detail < 2) dialog.close(); });
  return new Promise((resolve) => dialog.addEventListener('close', () => {
    if (document.activeElement === document.body) $('#view').focus({ preventScroll: true });
    resolve();
  }));
}
