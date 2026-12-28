export const $ = (selector, root = document) => root.querySelector(selector);

/** Kleiner DOM-Bauer: Texte landen immer als Text, nie als HTML. */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else if (key === 'class') el.className = value;
    else if (key === 'value') el.value = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}

/** Nur für die festen SVG-Zeichnungen aus art.js, nie für Eingaben. */
export function art(svg, className = 'art') {
  const el = h('div', { class: className, 'aria-hidden': 'true' });
  el.innerHTML = svg;
  return el;
}

const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd(new Date());
export const toDate = (day) => new Date(...day.split('-').map((n, i) => n - (i === 1)));
export function shiftDay(day, by) {
  const d = toDate(day);
  d.setDate(d.getDate() + by);
  return ymd(d);
}
export const weekStart = (day) => shiftDay(day, -((toDate(day).getDay() + 6) % 7));
export const niceDay = (day, options = { weekday: 'short', day: '2-digit', month: '2-digit' }) =>
  toDate(day).toLocaleDateString('de-DE', options);
/** Trennstellen selbst setzen: nicht jeder Browser trennt Deutsch. */
export const soft = (name) => name.replace(/(?<=\p{L}{3})(?=körper|wirbel|säule)/gu, '\u00ad');
export const SHORT_DATE = { day: '2-digit', month: '2-digit', year: '2-digit' };
export const num = (n) => n.toLocaleString('de-DE', { maximumFractionDigits: 3, useGrouping: true });

// Als Popover liegt die Meldung in der obersten Ebene, auch über Dialogen.
$('#toast')?.showPopover();
/** Eine Fehlermeldung ist mit der nächsten Eingabe oder Auswahl erledigt. */
for (const type of ['input', 'change', 'click']) {
  addEventListener(type, () => { const el = $('#toast'); if (el?.classList.contains('bad')) el.className = 'toast'; }, true);
}

export function toast(message, bad = false) {
  const el = $('#toast');
  // Ein später geöffneter Dialog läge darüber: neu nach oben holen.
  if ($('dialog[open]')) { el.hidePopover(); el.showPopover(); }
  el.textContent = message;
  el.className = `toast show${bad ? ' bad' : ''}`;
  clearTimeout(el.timer);
  el.timer = setTimeout(() => (el.className = 'toast'), bad ? 7000 : 2800);
}

function offline(message) {
  const el = $('#offline');
  el.hidden = !message;
  el.replaceChildren(message || '', message ? h('button', { onclick: () => location.reload() }, 'Neu laden') : '');
}

/** Sagt anderen Tabs, dass sich jemand an- oder abgemeldet hat. */
export const signalSession = () => localStorage.setItem('iron-arc-session', String(Date.now()));

const NO_ANSWER = 'Keine Antwort vom Server. Bitte erneut versuchen.';

export async function api(path, method = 'GET', body) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    offline('Server nicht erreichbar. Läuft Docker? Deine Eingabe bleibt erhalten.');
    throw new Error(NO_ANSWER);
  }
  offline('');
  if (response.status === 401 && path !== '/api/login') {
    // Sitzung abgelaufen: neu laden zeigt die Anmeldung und nichts vom alten Konto. Der Entwurf liegt im localStorage.
    sessionStorage.setItem('iron-arc-expired', '1');
    location.reload();
    return new Promise(() => {});
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.detail || `Serverfehler (${response.status}), nichts gespeichert.`);
    throw Object.assign(error, { status: response.status, field: data?.field });
  }
  if (response.status !== 204 && data === null) throw new Error(NO_ANSWER);
  return data;
}

/** Solange die Aktion läuft, sind weitere Aufrufe (Doppelklick, Enter) wirkungslos. */
export function once(action) {
  let busy = false;
  return async (...args) => {
    if (busy) return;
    busy = true;
    try {
      await action(...args);
    } finally {
      busy = false;
    }
  };
}

/** Führt eine Aktion aus und zeigt Fehler an. */
export async function attempt(action) {
  try {
    await action();
    return true;
  } catch (error) {
    toast(error.message, true);
    return false;
  }
}

export function modal(className, ...children) {
  const dialog = h('dialog', { class: className, onclose: () => dialog.remove() }, ...children);
  const title = dialog.querySelector('h2');
  if (title) dialog.setAttribute('aria-label', title.textContent);
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

export function ask(title, text, yes = 'Löschen') {
  return new Promise((resolve) => {
    let answer = false;
    const dialog = modal(
      'ask',
      h('h2', {}, title),
      h('p', {}, text),
      h('div', { class: 'row end' },
        h('button', { class: 'btn ghost', autofocus: true, onclick: () => dialog.close() }, 'Abbrechen'),
        h('button', {
          class: `btn${['Löschen', 'Verwerfen', 'Entfernen', 'Ersetzen'].includes(yes) ? ' red' : ''}`,
          onclick: () => { answer = true; dialog.close(); },
        }, yes)),
    );
    dialog.addEventListener('close', () => resolve(answer));
  });
}
