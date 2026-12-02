#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${BACKUP_IDENTITY:?Set BACKUP_IDENTITY to the age identity file}"
backup=${1:?Supply the encrypted database backup path}
case "$backup" in backups/*.database.age) ;; *) exit 2;; esac
umask 077
archive=$(mktemp ./backups/restore.XXXXXX)
trap 'rm -f "$archive"' EXIT
age -d -i "$BACKUP_IDENTITY" -o "$archive" "$backup"
target="insurecore_drill_$(date -u +%s)"
docker compose exec -T db createdb -U insurecore "$target"
docker compose exec -T db pg_restore --exit-on-error --no-owner -U insurecore -d "$target" < "$archive"
docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U insurecore -d "$target" -c 'SELECT count(*) AS policies FROM policies; SELECT count(*) AS payments FROM payments; SELECT count(*) AS audit_events FROM audit;'
printf 'Restored database: %s\n' "$target"
