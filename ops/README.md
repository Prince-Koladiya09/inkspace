# InkSpace operations

Use Node 22 or newer, Docker with Compose v2.24.4 or newer, and Bash for the backup scripts. Run commands from the repository root. Backend builds use the repository root as their Docker context so they can include shared modules.

## Local development

Run `docker compose up -d --build --wait`. PostgreSQL migrations run before auth and comment services start. On a new local stack, run `docker compose exec auth-service node src/config/seed.js` once for sample users. Never seed production. Open http://localhost:3000 and check http://localhost:8080/health/all for five healthy services. Local verification and reset mail goes to Mailpit at http://localhost:8025. If a host port is occupied, adjust the host side of its mapping before starting the stack.

The editor autosaves locally after 600 ms of inactivity, scoped by account and post. Save explicitly for server persistence. Draft scheduling uses the editor's local time and a 15-second worker. Previous text versions are available in the editor. Raw HTML is ignored by Markdown rendering. The library shows the most recent 100 entries per category. Notifications list articles from followed authors and flag new unread posts. Role changes take effect on the next access token.

## Configuration

Local defaults are for development. Supply the following through a deployment secret store or a private environment file outside Git.

| Settings | Purpose |
| --- | --- |
| JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, INTERNAL_TOKEN | Independent random values for sessions and internal requests |
| DB_PASSWORD, BROKER_PASSWORD | Database and RabbitMQ credentials. Use URL-safe characters for the broker password |
| MINIO_KEY, MINIO_PASSWORD | Storage credentials |
| SITE_URL, NEXT_PUBLIC_API_URL, MEDIA_URL | Frontend origin, browser gateway origin and public bucket base URL including /inkspace-media. Omit trailing slashes |
| SMTP_URL, MAIL_FROM | SMTP transport and sender for account emails |
| GRAFANA_PASSWORD | Required for monitoring |

Use `docker compose -f docker-compose.yml -f compose.production.yml -f compose.monitoring.yml config --quiet` to check configuration. Use the same file order with `up -d --build` for the target environment. Rebuild the frontend after changing its public gateway URL. For administration and backups, set COMPOSE_FILE to these files in the same order using the platform path separator.

The production overlay removes host bindings for internal services. Terminate TLS at a reverse proxy and route the frontend, API and media bucket to loopback ports 3000, 8080 and 9000 respectively. Keep browser origins on the same site for refresh cookies. Keep diagnostic routes private. Review storage access and provision a maintained S3 service for production. The pinned legacy MinIO image is a local compatibility option. This single-host configuration assumes trusted private networking. It does not provide high availability, automatic TLS or credential rotation. Keep existing volume credentials consistent when migrating.

## Monitoring and recovery

The monitoring overlay enables OpenTelemetry in the six backend processes. Grafana runs on port 3030. The InkSpace gateway dashboard displays request volume, latency and open circuits. Use Explore with the Loki and Jaeger data sources for logs and traces. Prometheus runs on 9090 and Jaeger on 16686. Keep these interfaces on loopback. Check /metrics and /metrics/circuits at the gateway.

The MongoDB outbox stores the latest desired search state on each article. Deletions retain tombstones. The consumer retries indexing three times with five-second delays, then moves failures to search_service_queue.dead. Inspect dead letters before replay. After correcting the cause, run `docker compose exec post-service node src/reindex.js` to queue a full sync. Monitor pendingSync in MongoDB and comment_sync.pending in the comments database. Rerunning the comments migration queues a count rebuild. Redis holds rate limits and a 30-second public tag cache.

## Backups

Pause writes for a consistent snapshot, then run `bash ops/backup.sh`. The script creates a new timestamped directory under backups. Schedule it on the host with the same Compose project and configuration. Encrypt the archives before moving them off-host and set a retention policy. They contain account and session data.

Run `bash ops/verify-backup.sh backups/TIMESTAMP` to verify hashes, restore both PostgreSQL databases and MongoDB into temporary containers, and check the media archive directory. For full recovery, use clean volumes on a separate host, restore the dumps with pg_restore and mongorestore, unpack media.tar into the empty storage volume with original ownership, start the applications, reindex and verify sample articles and media before switching traffic.

## Verification

Install locked dependencies with npm ci in each service, shared, api-gateway and frontend. Run `npm --prefix tests test` and `npm --prefix frontend run build`. The GitHub Actions workflow contains the complete Linux integration sequence. It uses the isolated inkspace-check project and loopback ports 13000 and 18080. The load check issues 80 reads at concurrency eight. Recovery testing interrupts only the check broker. Never target an existing data volume with this workflow.
