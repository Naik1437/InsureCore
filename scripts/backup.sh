#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
: "${BACKUP_RECIPIENT:?Set BACKUP_RECIPIENT to an age public recipient}"
mkdir -p backups
umask 077
stamp=$(date -u +%Y%m%dT%H%M%SZ)
docker compose exec -T db pg_dump -U insurecore -Fc insurecore > "backups/$stamp.database.tmp"
age -r "$BACKUP_RECIPIENT" -o "backups/$stamp.database.age" "backups/$stamp.database.tmp"
rm "backups/$stamp.database.tmp"
docker compose exec -T storage tar -czf - -C /data . > "backups/$stamp.evidence.tmp"
age -r "$BACKUP_RECIPIENT" -o "backups/$stamp.evidence.age" "backups/$stamp.evidence.tmp"
rm "backups/$stamp.evidence.tmp"
