#!/usr/bin/env bash
# Consistent online backup of both SQLite databases (runs daily from cron as root).
# Restore: stop the service, copy the backup over the volume file, start it again.
set -euo pipefail
DEST=/opt/liwa/backups
STAMP=$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$DEST"

backup() {
  local volume="$1" file="$2" label="$3"
  local src
  src="$(docker volume inspect -f '{{ .Mountpoint }}' "$volume")/$file"
  if [ -f "$src" ]; then
    sqlite3 "$src" ".backup '$DEST/$label-$STAMP.db'"
    gzip "$DEST/$label-$STAMP.db"
    echo "$(date -u) backed up $label"
  fi
}

backup liwa_roots-data liwaroots.db liwaroots
backup liwa_flow-data liwaflow.db liwaflow
find "$DEST" -name '*.db.gz' -mtime +14 -delete
