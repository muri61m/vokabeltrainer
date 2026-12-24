#!/usr/bin/env bash
# Nur für GitHub: installiert einen Prüfbrowser und versucht es bis zu dreimal.
# Grund: Am 24.12.2026 hing die Installation von Firefox 25 Minuten und hielt alle weiteren Prüfungen auf.
# Aufruf: bash tools/browser_installieren.sh <chromium|firefox|webkit>
set -u
grenze="${GRENZE:-240}"
for versuch in 1 2 3; do
  timeout -k 10 "$grenze" npx playwright install --with-deps "$1" && exit 0
  echo "::notice::Browser „$1“: Installation im Versuch $versuch nicht fertig geworden."
  # Ein hängendes apt-get läuft mit Systemrechten weiter und sperrt sonst den nächsten Versuch
  sudo pkill -x apt-get; sudo pkill -x dpkg; sudo dpkg --configure -a
  sleep "${PAUSE:-5}"
done
echo "::error::Browser „$1“ ließ sich nicht installieren (GitHub-Rechner, nicht die App)."
exit 1
