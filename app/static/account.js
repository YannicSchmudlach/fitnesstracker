// Konto-Sheet hinter dem Symbol in der Kopfzeile: Figur, Withings, Backup, Hilfe, Abmelden.
import { account, render } from './app.js';
import { P, PERSON } from './catalog.js';
import { detachDraft } from './training.js';
import { api, ask, attempt, h, modal, once, signalSession, today, toast } from './ui.js';

const HELP = [
  ['Streak', 'Ein Tag zählt, wenn du ein Training speicherst oder alle Tages-Quests abhakst. Die Flamme zeigt, wie viele Tage in Folge gezählt haben. Ein noch offener heutiger Tag bricht sie nicht.'],
  ['Push, Pull, Beine', 'Push heißt drücken: Brust, Schultern, Trizeps. Pull heißt ziehen: Rücken und Bizeps. Beine meint Beine und Po.'],
  ['Core', 'Die Körpermitte: Bauch und unterer Rücken. Core-Übungen kannst du beim Beenden an ein Training anhängen.'],
  ['Einstiegsphase', 'In den ersten 14 Tagen eines fertigen Plans ist jede Übung einen Satz kürzer. Nach 28 Tagen Pause beginnt sie neu. Eigene und sanfte Pläne haben keine.'],
  ['Wochen-Quest', 'Sie zählt von Montag bis Sonntag, höchstens ein Haken pro Tag, bis das Wochenziel erreicht ist. Für die Tages-Streak ist sie egal.'],
  ['XP', 'Quest 20 XP, Supplements 5 XP, erreichte Wochen-Quest 50 XP. Training 50 XP und 5 je Satz, höchstens 200 XP am Tag. Von Level n zum nächsten brauchst du 100 × n XP.'],
];

function withingsBlock(link, disconnect) {
  const connect = (text, key) => h('a', { class: 'btn ghost', href: link.url, 'data-key': key }, text);
  const about = h('p', { class: 'hint' }, 'Gewicht und Schritte kommen von selbst, die Schritte landen in Quests mit der Einheit „Schritte“. Die Waage zählt keine Schritte. Dafür brauchst du eine Withings-Uhr oder du verknüpfst in der Withings-App die Schrittzählung deines Handys (Apple Health, Health Connect oder Samsung Health).');
  if (!link.connected) return h('div', { class: 'withings' }, h('strong', {}, 'Withings'), about, connect('Mit Withings verbinden', 'withings'));
  const last = link.synced
    ? `letzter Abruf ${new Date(link.synced * 1000).toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
    : 'noch kein Abruf';
  return h('div', { class: 'withings' },
    h('strong', {}, 'Withings'),
    h('p', { class: 'hint' }, `Verbunden, ${last}`),
    link.failed && h('p', { class: 'error' }, 'Der letzte Abruf hat nicht geklappt, wir versuchen es weiter. Bleibt es dabei, verbinde neu.'),
    about,
    !link.activity && h('p', { class: 'notice' }, 'Für die Schritte braucht Withings einmal deine neue Erlaubnis.'),
    h('div', { class: 'row' },
      (link.failed || !link.activity) && connect('Neu verbinden', 'wreconnect'),
      h('button', { class: 'btn ghost', 'data-key': 'withings', onclick: disconnect }, 'Trennen')));
}

async function importFile(event, done) {
  const input = event.target;
  const [file] = input.files;
  input.value = '';
  if (!file) return;
  await attempt(async () => {
    let backup;
    try {
      if (file.size > 10_000_000) throw new Error();
      backup = JSON.parse(await file.text());
    } catch {
      throw new Error('Das ist keine gültige Iron-Arc-Backup-Datei.');
    }
    if (!(await ask('Backup importieren?', `„${file.name}“ ersetzt ALLE Daten deines Kontos.${backup?.weights ? '' : ' Dein Körpergewicht bleibt erhalten, die Datei enthält keins.'}`, 'Ersetzen'))) return;
    await api(`/api/import?today=${today()}`, 'POST', backup);
    detachDraft();
    done();
    toast('Backup importiert.');
    await render();
  });
}

async function logout() {
  if (!(await attempt(() => api('/api/logout', 'POST')))) return;
  signalSession();
  history.replaceState(null, '', location.pathname);
  location.reload();
}

export const openAccount = once(() => attempt(async () => {
  const load = () => api(`/api/progress?today=${today()}`);
  const data = await load();
  const body = h('div', {});
  const close = () => dialog.close();
  const setting = (title, text, action) => h('div', { class: 'setting' },
    h('div', {}, h('strong', {}, title), h('p', { class: 'hint' }, text)), action);

  const disconnect = async () => {
    if (!(await ask('Withings trennen?', 'Deine Gewichte und Schritte bleiben erhalten. Den Zugriff kannst du zusätzlich in deinem Withings-Konto entziehen.', 'Trennen'))) return;
    if (!(await attempt(() => api('/api/withings', 'DELETE')))) return;
    await attempt(async () => draw(await load()));
    body.querySelector('[data-key="withings"]')?.focus();
  };

  const draw = ({ level, withings }) => body.replaceChildren(...[
    h('div', { class: 'pickhead' },
      h('span', { class: 'avatar', 'aria-hidden': 'true' }, [...account.name][0].toUpperCase()),
      h('div', {}, h('h2', {}, account.name), h('p', { class: 'hint' }, `Figur: ${PERSON[P.person] ?? 'noch nicht festgelegt'} · Level ${level.level}`)),
      h('button', { class: 'square', autofocus: true, 'aria-label': 'Schließen', onclick: close }, '×')),
    withings && withingsBlock(withings, disconnect),
    setting('Backup sichern', 'Alle Daten als Datei',
      h('a', { class: 'btn ghost', href: '/api/export', download: `iron-arc-${today()}.json` }, 'Exportieren')),
    setting('Backup einspielen', 'Ersetzt alle Daten deines Kontos',
      h('label', { class: 'btn ghost file' }, 'Importieren',
        h('input', { type: 'file', accept: '.json,application/json', onchange: (e) => importFile(e, close) }))),
    h('details', { class: 'help' },
      h('summary', {}, h('span', {}, h('strong', {}, 'Hilfe'), h('span', { class: 'hint' }, 'Was bedeuten Streak, Push, Pull und Core?'))),
      h('dl', {}, HELP.map(([term, text]) => [h('dt', {}, term), h('dd', {}, text)]))),
    h('button', { class: 'btn ghost wide', 'data-key': 'logout', onclick: logout }, 'Abmelden'),
  ].filter(Boolean));

  const dialog = modal('sheet account', body);
  draw(data);
  dialog.setAttribute('aria-label', 'Konto');
  body.querySelector('[autofocus]').focus();
}));
