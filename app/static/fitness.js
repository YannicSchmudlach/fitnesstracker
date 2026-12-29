// Fitnessprofil: Fünfeck (Start und jetzt) und das Quiz für die Startwerte.
import { render, xpBar } from './app.js';
import { api, ask, attempt, h, modal, niceDay, once, SHORT_DATE, today } from './ui.js';

// Mitte und Radius im SVG; die Mitte steht auch in style.css (.radar.grow).
const [CX, CY, R] = [170, 160, 90];
// Ecken im Uhrzeigersinn ab oben. Je Beschriftung: Textanker, Versatz x, erste Zeile y.
const LABELS = [['middle', 0, -56], ['start', 9, -8], ['middle', 0, 18], ['middle', 0, 18], ['end', -9, -8]];

const el = (tag, attrs = {}, ...children) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  node.append(...children);
  return node;
};
const corner = (i, share) => {
  const angle = ((i * 72 - 90) * Math.PI) / 180;
  return [CX + R * share * Math.cos(angle), CY + R * share * Math.sin(angle)];
};
const points = (values) => values.map((v, i) => corner(i, v / 100).join(',')).join(' ');

function radar(axes, grow = false) {
  const spoken = axes.map((a) => `${a.name}: jetzt ${a.now}, Start ${a.start}`).join('; ');
  const svg = el('svg', { viewBox: '0 0 340 292', class: `radar${grow ? ' grow' : ''}`, role: 'img', 'aria-label': `Fitnessprofil von 0 bis 100. ${spoken}` });
  for (const share of [25, 50, 75, 100]) svg.append(el('polygon', { class: 'grid', points: points(axes.map(() => share)) }));
  axes.forEach((_, i) => {
    const [x, y] = corner(i, 1);
    svg.append(el('line', { class: 'grid', x1: CX, y1: CY, x2: x, y2: y }));
  });
  const dots = axes.map((a, i) => {
    const [cx, cy] = corner(i, a.now / 100);
    return el('circle', { cx, cy, r: 4 });
  });
  // Der Start liegt gestrichelt obenauf: so bleiben am ersten Tag beide erkennbar.
  svg.append(
    el('g', { class: 'current' }, el('polygon', { class: 'area', points: points(axes.map((a) => a.now)) }), el('g', {}, ...dots)),
    el('polygon', { class: 'base', points: points(axes.map((a) => a.start)) }),
  );
  axes.forEach((a, i) => {
    const [anchor, dx, dy] = LABELS[i];
    const [x, y] = corner(i, 1);
    const line = (cls, down, ...content) => el('text', { class: cls, x: x + dx, y: y + dy + down, 'text-anchor': anchor }, ...content);
    // An den Seiten ist zu wenig Platz für beides nebeneinander, dort steht der Zuwachs darunter.
    const below = anchor === 'middle' ? {} : { x: x + dx, dy: 16 };
    const gain = a.now > a.start ? [el('tspan', { class: 'up', ...below }, ` ▲ ${a.now - a.start}`)] : [];
    svg.append(line('name', 0, a.name), line('value', 21, String(a.now)), line('from', 36, `Start ${a.start}`, ...gain));
  });
  return svg;
}

const summary = (fitness) => h('p', { class: 'now' },
  h('strong', {}, String(fitness.now)), h('span', { class: 'mono' }, `Start ${fitness.start}`));

export function fitnessSection(fitness, quiz, months) {
  const title = h('h2', { class: 'label' }, 'Dein Fitnessprofil');
  if (!fitness) {
    return [title, h('section', { class: 'card fitness' },
      h('p', {}, 'Fünf Werte zeigen, wo du startest und wie du dich entwickelst. Deinen Startwert schätzt du selbst ein.'),
      h('button', { class: 'btn wide', 'data-key': 'quiz', onclick: () => openQuiz(quiz) }, 'Quiz starten'))];
  }
  const redo = async () => {
    if (await ask('Quiz neu machen?', 'Dein Startwert wird ersetzt und der Fortschritt zählt ab heute neu.', 'Neu machen')) openQuiz(quiz);
  };
  return [title, h('section', { class: 'card fitness' },
    summary(fitness),
    radar(fitness.axes),
    h('p', { class: 'row legend mono' }, h('span', {}, h('i'), `Start · ${niceDay(fitness.date, SHORT_DATE)}`), h('span', {}, h('i'), 'Jetzt')),
    months || null,
    h('details', {},
      h('summary', { 'data-key': 'fithow' }, 'So steigen deine Werte'),
      h('ul', {}, [
        ['Körper', 'Krafttraining, Schritte und dein Wasserziel'],
        ['Cardio', 'dein Schritteziel und Ausdauer-Quests'],
        ['Ausdauer', 'abgehakte Ausdauer-Quests (Joggen, Radfahren …)'],
        ['Beweglichkeit', 'Mobility, Yoga, Faszienrolle, Füße, Balance, Haltung und Dehn-Quests'],
        ['Kraft', 'Sätze im Krafttraining'],
      ].map(([name, how]) => h('li', {}, h('strong', {}, `${name}: `), how)))),
    h('p', { class: 'hint' }, 'Spielwertung aus deiner Einschätzung und deinen Einträgen, keine medizinische Messung.'),
    h('button', { class: 'pill', 'data-key': 'quizagain', onclick: redo }, 'Quiz neu machen'))];
}

/** Schmale Karte auf „Heute“, solange das Profil fehlt. */
export const quizCard = () => h('button', {
  class: 'card fitcard', 'data-key': 'quiz',
  onclick: () => attempt(async () => openQuiz((await api(`/api/progress?today=${today()}`)).quiz)),
}, h('strong', {}, 'Finde deinen Startwert'), h('span', { class: 'mono' }, '10 kurze Fragen ›'));

function openQuiz(quiz) {
  const answers = [];
  let step = 0;
  let saved = false;
  const body = h('div', {});
  const close = () => dialog.close();
  const cancel = () => h('button', { type: 'button', class: 'btn ghost', onclick: close }, 'Abbrechen');
  const back = () => h('button', { type: 'button', class: 'btn ghost', disabled: step === 0, onclick: () => { step--; show(); } }, 'Zurück');
  /** Die Überschrift bekommt den Fokus, damit jede Frage vorgelesen wird. */
  const fill = (title, ...content) => {
    const heading = h('h2', { tabindex: -1 }, title);
    body.replaceChildren(heading, ...content.flat().filter(Boolean));
    dialog.setAttribute('aria-label', title);
    heading.focus();
  };

  const save = once(async () => {
    fill('Wird gespeichert …', h('div', { class: 'row end' }, cancel()));
    let fitness;
    try {
      fitness = await api('/api/fitness', 'PUT', { answers, today: today() });
    } catch (e) {
      return fill('Nicht gespeichert',
        h('p', { class: 'error', role: 'alert' }, e.message),
        h('p', { class: 'hint' }, 'Deine Antworten sind noch da.'),
        h('button', { type: 'button', class: 'btn wide', onclick: save }, 'Erneut versuchen'),
        h('div', { class: 'row end' }, h('button', { type: 'button', class: 'btn ghost', onclick: () => { step = quiz.length - 1; show(); } }, 'Zurück'), cancel()));
    }
    saved = true;
    if (!dialog.isConnected) return render(); // währenddessen abgebrochen, gespeichert ist trotzdem
    fill('Dein Startwert', summary(fitness), radar(fitness.axes, true),
      h('button', { type: 'button', class: 'btn wide', onclick: close }, 'Los geht’s'));
  });

  function show() {
    const { question, answers: options } = quiz[step];
    fill(question,
      step === 0 && h('p', { class: 'hint' }, `${quiz.length} kurze Fragen. Schätz dich einfach ein, du musst nichts vorher testen.`),
      h('p', { class: 'mono' }, `Frage ${step + 1} von ${quiz.length}`),
      xpBar(step + 1, quiz.length, 'Fortschritt im Quiz', quiz.length),
      options.map((text, value) => h('button', {
        type: 'button', class: 'answer', 'aria-pressed': String(answers[step] === value),
        onclick: (e) => {
          if (e.detail > 1) return; // zweiter Klick eines Doppelklicks träfe schon die nächste Frage
          answers[step] = value;
          if (step === quiz.length - 1) return save();
          step++;
          show();
        },
      }, text)),
      h('div', { class: 'row end' }, back(), cancel()));
  }

  const dialog = modal('sheet quiz', body);
  dialog.addEventListener('close', () => { if (saved) render(); });
  show();
}
