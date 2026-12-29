#!/bin/sh
# Neue Version einspielen: holen, bauen, Datenbank sichern, erst dann umschalten. Aufruf: sh update.sh
# Schlägt ein Schritt davor fehl, läuft die alte Version einfach weiter.
set -eu
main() {
  cd "$(dirname "$0")"
  old=$(git rev-parse --short HEAD)
  git pull --ff-only
  trap 'git reset -q --keep "$old"; echo "Abgebrochen, die bisherige Version läuft weiter." >&2' EXIT
  docker compose build
  umask 077  # erst jetzt: die Rechte der Quelldateien landen im Image
  mkdir -p backups
  file=backups/$(date +%Y-%m-%d_%H%M%S).db
  # Nicht über "docker compose run": das schreibt sein Bau-Protokoll mit in die Datei.
  docker run --rm -v fitnesstracker_data:/data fitnesstracker-web python -m app.backup > "$file.part"
  [ "$(head -c 15 "$file.part")" = "SQLite format 3" ]
  mv "$file.part" "$file"
  echo "Gesichert: $file"
  trap - EXIT
  docker compose up -d
  for _ in $(seq 20); do
    if curl -fs -m 5 http://127.0.0.1:5173/api/session > /dev/null; then
      echo "Fertig, die neue Version läuft."
      exit 0
    fi
    sleep 2
  done
  echo "Die neue Version antwortet nicht. Protokoll: docker compose logs --tail 50" >&2
  echo "Zurück zum alten Stand (vorher $old):" >&2
  echo "  docker compose stop" >&2
  echo "  docker run --rm -i -v fitnesstracker_data:/data fitnesstracker-web python -m app.backup restore < $file" >&2
  echo "  git reset --keep $old && docker compose up --build -d" >&2
  exit 1
}
main "$@"  # als Funktion, weil "git pull" diese Datei während des Laufs ersetzen kann
