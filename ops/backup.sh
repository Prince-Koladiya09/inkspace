#!/usr/bin/env bash
set -euo pipefail
umask 077
dir="${1:-backups/$(date -u +%Y%m%dT%H%M%SZ)}"
mkdir -p "$(dirname "$dir")"
mkdir "$dir"
for db in auth comments; do
  docker compose exec -T "postgres-$db" pg_dump -Fc -U postgres "inkspace_$db" > "$dir/$db.dump"
done
docker compose exec -T mongodb mongodump --db inkspace_posts --gzip --archive > "$dir/posts.gz"
# Media is a volume snapshot. Quiesce uploads for a consistent capture.
docker run --rm --volumes-from "$(docker compose ps -q minio):ro" alpine:3.21 tar -C /bitnami/minio/data -cf - . > "$dir/media.tar"
(cd "$dir" && sha256sum auth.dump comments.dump posts.gz media.tar > SHA256SUMS)
echo "Backup complete in $dir"
