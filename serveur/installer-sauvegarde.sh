#!/usr/bin/env bash
# Programme la sauvegarde chaque nuit à 3 h 15 (heure du serveur). Peut être relancé sans risque.
set -euo pipefail

if ! command -v crontab > /dev/null; then
  echo "PROBLEME : cron n'est pas installé sur le serveur."
  exit 1
fi

mkdir -p "$HOME/sauvegardes/auto"
LIGNE="15 3 * * * /bin/bash $HOME/marly/serveur/sauvegarde.sh >> $HOME/sauvegardes/auto/journal.log 2>&1"
( crontab -l 2> /dev/null | grep -v 'serveur/sauvegarde.sh' || true; echo "$LIGNE" ) | crontab -

echo "Tâche programmée :"
crontab -l | grep 'serveur/sauvegarde.sh'
echo "Heure du serveur : $(date)"