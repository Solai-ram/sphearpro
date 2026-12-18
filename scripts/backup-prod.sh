#!/usr/bin/env bash
set -euo pipefail

# Production PostgreSQL + MinIO backup script for SPHEAR HIS-Lite.
# Usage: ./scripts/backup-prod.sh [backup_dir]

BACKUP_DIR="${1:-/opt/his-lite/backups}"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUT_DIR="${BACKUP_DIR}/${STAMP}"

mkdir -p "${OUT_DIR}"

echo "[1/2] Backing up PostgreSQL database..."
docker exec hislite-prod-postgres-1 pg_dump -U "${POSTGRES_USER:-hislite}" -d "${POSTGRES_DB:-hislite}" -Fc > "${OUT_DIR}/postgres.dump"

echo "[2/2] Backing up MinIO object storage volume..."
docker run --rm \
  -v his-lite_minio_data:/data:ro \
  -v "${OUT_DIR}:/backup" \
  alpine tar czf /backup/minio-data.tar.gz -C /data .

echo "Backup completed: ${OUT_DIR}"
ls -lh "${OUT_DIR}"

