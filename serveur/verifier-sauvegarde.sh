#!/usr/bin/env bash
# Vérifie qu'une sauvegarde se restaure : chargée dans une base temporaire, comptée, puis supprimée.
# Ne touche jamais la base « marly ». Usage : bash serveur/verifier-sauvegarde.sh [fichier.sql.gz]
set -euo pipefail

cd "$HOME/marly"
BASE=marly_verification
FICHIER="${1:-$(ls -1t "$HOME"/sauvegardes/auto/marly-*.sql.gz | head -n 1)}"

psql_db() {
  docker compose -f compose.prod.yaml exec -T db psql -U marly -v ON_ERROR_STOP=1 "$@"
}

echo "Fichier vérifié : $FICHIER"
psql_db -d postgres -q -c "DROP DATABASE IF EXISTS $BASE" -c "CREATE DATABASE $BASE"
gunzip -c "$FICHIER" | psql_db -d "$BASE" -q > /dev/null
psql_db -d "$BASE" -t -A -F ' : ' -c "
  SELECT 'Dossiers', count(*) FROM \"Dossier\"
  UNION ALL SELECT 'Utilisateurs', count(*) FROM \"Utilisateur\"
  UNION ALL SELECT 'Ecritures', count(*) FROM \"EcritureComptable\"
  UNION ALL SELECT 'Migrations', count(*) FROM _prisma_migrations"
psql_db -d postgres -q -c "DROP DATABASE $BASE"
echo "Restauration vérifiée : la sauvegarde est utilisable."