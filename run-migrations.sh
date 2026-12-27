#!/usr/bin/env bash
set -euo pipefail
for service in auth-service comment-service; do
  docker compose exec -T "$service" node src/config/migrate.js
done
