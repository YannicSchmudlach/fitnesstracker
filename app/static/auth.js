import { drawHero, personPills } from './catalog.js';
import { $, api, h, once, signalSession } from './ui.js';

/** Anmelden und Registrieren. unclaimed: es liegen noch Daten aus Version 1 ohne Konto da. */
export function showAuth(unclaimed) {
  let register = unclaimed;
  let person = null; // überlebt das Umschalten zwischen Anmelden und Registrieren
  const expired = sessionStorage.getItem('iron-arc-expired');
  sessionStorage.removeItem('iron-arc-expired');

  const draw = () => {
    const input = (name, props) => h('input', { name, required: true, autocapitalize: 'none', spellcheck: 'false', ...props,
      oninput: (e) => e.target.removeAttribute('aria-invalid') });
    const field = (label, control) => h('label', {}, h('span', { class: 'mono' }, label), control);
    const name = input('username', { autocomplete: 'username', maxlength: 20 });
    const password = input('password', { type: 'password', autocomplete: register ? 'new-password' : 'current-password', maxlength: 128 });
    const repeat = register && input('repeat', { type: 'password', autocomplete: 'new-password', maxlength: 128 });
    const error = h('p', { class: 'error', role: 'alert' });
    const reveal = h('button', {
      type: 'button', class: 'pill', 'aria-pressed': 'false',
      onclick: () => {
        const show = password.type === 'password';
        for (const el of [password, repeat]) if (el) el.type = show ? 'text' : 'password';
        reveal.setAttribute('aria-pressed', String(show));
        reveal.textContent = show ? 'Passwort verbergen' : 'Passwort anzeigen';
      },
    }, 'Passwort anzeigen');

    const figure = register && h('div');
    const drawFigure = () => figure.replaceChildren(personPills(person, (p) => {
      person = p;
      error.textContent = '';
      drawFigure();
      drawHero(person);
      $(`[data-key="person-${p}"]`, figure).focus();
    }));
    if (figure) drawFigure();

    // Markiert die falschen Felder und springt ins letzte davon.
    const fail = (message, ...wrong) => {
      for (const el of [name, password, repeat]) if (el) el.removeAttribute('aria-invalid');
      error.textContent = message;
      wrong = wrong.filter(Boolean);
      for (const el of wrong) el.setAttribute('aria-invalid', 'true');
      wrong.at(-1)?.focus();
    };

    const send = once(async () => {
      fail('');
      if (!name.value.trim() || !password.value) return fail('Bitte Name und Passwort eintragen.', name.value.trim() ? password : name);
      if (register && password.value.length < 8) return fail('Das Passwort braucht mindestens 8 Zeichen.', password);
      if (register && password.value !== repeat.value) return fail('Die Passwörter stimmen nicht überein.', repeat);
      if (register && !person) {
        fail('Bitte wähle „Er“ oder „Sie“ aus.');
        $('[data-key="person-m"]', figure).focus({ preventScroll: true });
        return error.scrollIntoView({ block: 'center' });
      }
      const body = { name: name.value, password: password.value, ...(register && { repeat: repeat.value, person }) };
      try {
        await api(register ? '/api/register' : '/api/login', 'POST', body);
      } catch (e) {
        if (e.status === 401) return fail(e.message, name, password); // welches von beiden falsch ist, verrät der Server nicht
        return fail(e.message, e.status === 409 ? name : { name, password, repeat }[e.field]);
      }
      signalSession();
      location.reload();
    });

    $('#view').replaceChildren(...[
      h('h1', {}, register ? 'NEUES KONTO' : 'ANMELDEN'),
      h('p', { class: 'hint auth-slogan' }, register ? 'Deine Story beginnt jetzt.' : 'Zurück ins Training.'),
      expired && h('p', { class: 'notice', role: 'status' }, 'Deine Sitzung ist abgelaufen. Melde dich wieder an, ein angefangenes Workout bleibt gemerkt.'),
      register && unclaimed && h('p', { class: 'notice' }, 'Das erste Konto übernimmt die bisherigen Einträge.'),
      h('form', { class: 'card auth', method: 'post', novalidate: true, onsubmit: (e) => { e.preventDefault(); send(); } },
        field('Nutzername', name),
        register && h('p', { class: 'hint' }, '3–20 Zeichen: Buchstaben, Ziffern, _ und -'),
        field('Passwort', password),
        register && h('p', { class: 'hint' }, 'Mindestens 8 Zeichen'),
        register && field('Passwort wiederholen', repeat),
        reveal,
        figure,
        register && h('p', { class: 'hint' }, 'Setzt deine Figur in allen Bildern. Bei „Sie“ kommt Eisen als Quest dazu (Eisen am besten nur nach ärztlicher Rücksprache nehmen). Er oder Sie lässt sich später nicht ändern.'),
        error,
        h('button', { class: 'btn wide' }, register ? 'Konto erstellen' : 'Anmelden')),
      h('button', { class: 'btn ghost wide', onclick: () => { register = !register; draw(); $('input').focus(); } },
        register ? 'Schon ein Konto? Anmelden' : 'Neu hier? Konto erstellen'),
    ].filter(Boolean));
  };
  draw();
}
