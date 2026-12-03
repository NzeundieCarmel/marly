#!/usr/bin/env bash
# Sauvegarde nocturne de la base Marly : un fichier compressé par nuit, les 14 derniers sont gardés.
# Lancée par cron (voir installer-sauvegarde.sh). Ne modifie jamais la base.
set -euo pipefail
# Fichiers lisibles par marly seul : ils contiennent les données des clients
umask 077

DOSSIER="$HOME/sauvegardes/auto"
GARDER=14

cd "$HOME/marly"
mkdir -p "$DOSSIER"
NOM="marly-$(date +%Y-%m-%d_%H%M).sql.gz"
PARTIEL="$DOSSIER/.$NOM.partiel"

docker compose -f compose.prod.yaml exec -T db pg_dump -U marly marly | gzip -9 > "$PARTIEL"

# Le fichier doit être un gzip valide et se terminer par la marque de fin de pg_dump
gzip -t "$PARTIEL"
if [ "$(gunzip -c "$PARTIEL" | grep -c 'PostgreSQL database dump complete')" -eq 0 ]; then
  echo "$(date -Is) ECHEC : sauvegarde incomplète, fichier supprimé"
  rm -f "$PARTIEL"
  exit 1
fi

mv "$PARTIEL" "$DOSSIER/$NOM"
TAILLE=$(du -h "$DOSSIER/$NOM" | cut -f1)

# On garde les 14 plus récentes
ls -1t "$DOSSIER"/marly-*.sql.gz | tail -n +$((GARDER + 1)) | xargs -r rm -f
# Les sauvegardes manuelles d'avant mise à jour (avant-*.sql) : 14 jours aussi
find "$HOME/sauvegardes" -maxdepth 1 -name 'avant-*.sql' -mtime +"$GARDER" -delete

echo "$(date -Is) OK : $NOM ($TAILLE)"