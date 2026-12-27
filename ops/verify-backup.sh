#!/usr/bin/env bash
set -euo pipefail
cd "${1:?Pass the backup directory}"
sha256sum -c SHA256SUMS
pg=$(docker run -d --rm --network none -e POSTGRES_HOST_AUTH_METHOD=trust postgres:16-alpine)
mongo=''
cleanup() {
  docker stop "$pg" >/dev/null
  if [[ -n "$mongo" ]]; then docker stop "$mongo" >/dev/null; fi
}
trap cleanup EXIT
mongo=$(docker run -d --rm --network none mongo:7)
for i in {1..60}; do
  if docker exec "$pg" pg_isready -h 127.0.0.1 -U postgres &&
    docker exec "$mongo" mongosh --quiet --eval 'db.adminCommand("ping")'; then break; fi
  sleep 1
done
for db in auth comments; do
  docker exec "$pg" createdb -U postgres "$db"
  docker exec -i "$pg" pg_restore --exit-on-error -U postgres -d "$db" < "$db.dump"
done
docker exec "$pg" psql -U postgres -d auth -c 'SELECT count(*) FROM users'
docker exec "$pg" psql -U postgres -d comments -c 'SELECT count(*) FROM comments'
docker exec -i "$mongo" mongorestore --stopOnError --archive --gzip < posts.gz
docker exec "$mongo" mongosh inkspace_posts --quiet --eval 'db.posts.countDocuments()'
tar -tf media.tar >/dev/null
