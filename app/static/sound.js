// Signaltöne und Bildschirm an, beides von der Plattform: keine Audiodatei.
let audio;

/** Nur direkt in einem Tipp aufrufen, sonst bleibt das iPhone stumm. */
export function unlockSound() {
  try {
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // Ton trotz Stummschalter
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    audio ??= new Context();
    audio.resume().catch(() => {});
  } catch { /* ohne Ton weiter */ }
}

function tone(frequency, delay, length) {
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.frequency.value = frequency;
  // Weich an- und abschwellen, sonst knackt es.
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(0.5, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(gain).connect(audio.destination);
  osc.start(start);
  osc.stop(start + length);
}

/** 'hold': Haltezeit vorbei (zwei absteigende Töne), 'rest': Pause vorbei (kurz und hoch). */
export function beep(kind) {
  if (!audio) return;
  // Nach einem Anruf o. Ä. ist der Context unterbrochen: ein verspäteter Ton wäre falsch.
  if (audio.state !== 'running') return void audio.resume().catch(() => {});
  if (kind === 'rest') return tone(1320, 0, 0.2);
  tone(880, 0, 0.5);
  tone(587, 0.4, 1);
}

let lock; // gehaltene Sperre
let asking = false;
let wanted = false;
let failed = 0;

/** Bildschirm an halten (Screen Wake Lock). Wird alle 250 ms aufgerufen. */
export function awake(on) {
  wanted = on;
  if (!on) {
    lock?.release().catch(() => {});
    lock = null;
    return;
  }
  if (lock || asking || !navigator.wakeLock || document.visibilityState !== 'visible' || Date.now() - failed < 10000) return;
  asking = true;
  navigator.wakeLock.request('screen').then((got) => {
    if (!wanted) return got.release(); // inzwischen abgemeldet
    lock = got;
    // Das System gibt die Sperre beim Verlassen der Seite frei.
    got.addEventListener('release', () => { if (lock === got) lock = null; });
  }).catch(() => { failed = Date.now(); }).finally(() => { asking = false; });
}
