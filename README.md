# InkSpace — Blog / CMS Microservices Platform

A blog and content management platform built entirely on **microservices architecture** using Node.js, Next.js, MongoDB, PostgreSQL, Elasticsearch, RabbitMQ, and MinIO.

---

See [Operations and deployment](ops/README.md) for the current Compose setup, environment variables, service recovery, monitoring and CI checks.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                              INTERNET                                    │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
              ┌─────────────────▼──────────────────┐
              │         Next.js Frontend             │
              │         localhost:3000               │
              │  Home · Post · Search · Write · Auth │
              └─────────────────┬──────────────────-─┘
                                │  NEXT_PUBLIC_API_URL
                                │  (all requests go here)
              ┌─────────────────▼───────────────────┐
              │           API Gateway                 │
              │           localhost:8080              │
              │  JWT verify · rate limit · proxy      │
              └──┬──────┬──────┬────────┬────────────┘
                 │      │      │        │         │
         ┌───────▼┐ ┌───▼──┐ ┌▼──────┐ ┌▼─────┐ ┌▼────────┐
         │  Auth  │ │ Post │ │Comment│ │Media │ │ Search  │
         │  :3001 │ │ :3002│ │ :3003 │ │ :3004│ │  :3005  │
         └───┬────┘ └──┬───┘ └───┬───┘ └──┬───┘ └────┬────┘
             │         │         │         │           │
         ┌───▼───┐ ┌───▼───┐ ┌──▼────┐ ┌──▼────┐ ┌───▼──────┐
         │  PG   │ │ Mongo │ │  PG   │ │ MinIO │ │Elastic   │
         │ :5432 │ │:27017 │ │ :5434 │ │ :9000 │ │  :9200   │
         └───────┘ └───────┘ └───────┘ └───────┘ └──────────┘
                        │                               │
              ┌─────────▼───────────────────────────────▼──┐
              │                 RabbitMQ :5673               │
              │   post.published · post.unpublished          │
              │   post.deleted                               │
              └─────────────────────────────────────────────┘
```

---

## Services

| Service | Port | Database | Role |
|---------|------|----------|------|
| **Frontend** | 3000 | — | Next.js blog UI |
| **API Gateway** | 8080 | — | Single entry point, JWT verify, rate limiting |
| **Auth Service** | 3001 | PostgreSQL :5432 | Register, login, JWT tokens, roles |
| **Post Service** | 3002 | MongoDB :27017 | Article CRUD, publish, tags, revisions |
| **Comment Service** | 3003 | PostgreSQL :5434 | Nested comments, likes |
| **Media Service** | 3004 | MinIO :9000 | Image upload, WebP conversion, sharp |
| **Search Service** | 3005 | Elasticsearch :9200 | Full-text search, RabbitMQ consumer |
| **RabbitMQ** | 5673 | — | Async event bus between services |

---

## Project Structure

```
inkspace/
│
├── frontend/                        ← Next.js 14 frontend
│   ├── src/
│   │   ├── pages/
│   │   │   ├── index.js             Home — articles + tag sidebar
│   │   │   ├── post/[slug].js       Article detail + comments
│   │   │   ├── search.js            Full-text search results
│   │   │   ├── tag/[tag].js         Posts filtered by tag
│   │   │   ├── u/[username].js      User profile page
│   │   │   ├── write.js             Article editor + image upload
│   │   │   ├── my-posts.js          Writer dashboard
│   │   │   ├── login.js             Sign in
│   │   │   ├── register.js          Sign up
│   │   │   └── 404.js               Not found
│   │   ├── components/
│   │   │   ├── Navbar.js            Nav + search bar + dark mode toggle
│   │   │   ├── PostCard.js          Article preview card
│   │   │   └── Comments.js          Comment thread + replies + likes
│   │   ├── utils/
│   │   │   ├── api.js               All API calls → gateway only
│   │   │   ├── AuthContext.js       Global user state + auto token refresh
│   │   │   └── ThemeContext.js      Dark / light / system theme
│   │   └── styles/
│   │       └── globals.css          Design tokens — white, dark, gray theme
│   ├── public/                      Static assets (favicon, logo, images)
│   ├── next.config.js
│   ├── Dockerfile
│   └── package.json
│
├── api-gateway/                     ← Express proxy + auth middleware
│   └── src/
│       ├── app.js                   Active route → service mappings
│       ├── middleware/
│       │   ├── auth.middleware.js   JWT verify + role check
│       │   └── rateLimiter.js       Per-route rate limits
│       └── index.js
│
├── auth-service/                    ← JWT auth + user management
│   └── src/
│       ├── controllers/auth.controller.js
│       ├── controllers/user.controller.js
│       ├── models/user.model.js
│       ├── models/token.model.js
│       ├── config/migrate.js        Creates users + refresh_tokens tables
│       ├── config/seed.js           Creates default admin + editor users
│       └── config/db.js             PostgreSQL pool
│
├── post-service/                    ← Article CRUD + RabbitMQ publisher
│   └── src/
│       ├── controllers/post.controller.js
│       ├── controllers/tag.controller.js
│       ├── models/post.model.js     Mongoose schema with revisions
│       ├── config/db.js             MongoDB connection
│       └── config/rabbitmq.js       Event publisher
│
├── comment-service/                 ← Nested comments + likes
│   └── src/
│       ├── controllers/comment.controller.js
│       ├── models/comment.model.js
│       ├── config/migrate.js        Creates comments + comment_likes tables
│       └── config/db.js             PostgreSQL pool
│
├── media-service/                   ← Image upload + MinIO / S3
│   └── src/
│       ├── controllers/media.controller.js
│       ├── middleware/upload.middleware.js   Multer + file validation
│       └── config/s3.js             MinIO / S3 client + bucket setup
│
├── search-service/                  ← Elasticsearch + RabbitMQ consumer
│   └── src/
│       ├── controllers/search.controller.js
│       ├── config/elasticsearch.js  Index setup + search queries
│       └── config/rabbitmq.js       Event consumer
│
├── docker-compose.yml               ← Full stack in one command
├── .github/workflows/deploy.yml     ← CI/CD auto deploy to EC2
└── README.md
```

---

## Prerequisites

Install these before starting:

| Tool | Version | Download |
|------|---------|---------|
| Node.js | 22+ | https://nodejs.org |
| Docker Desktop | Latest | https://docker.com/products/docker-desktop |
| Git | Latest | https://git-scm.com |

---

## Quick Start — Full Stack with Docker

### Step 1 — Clone

```bash
git clone https://github.com/Prince-Koladiya09/inkspace.git
cd inkspace
```

### Step 2 — Start all infrastructure + services

```bash
docker compose up --build -d --wait
```

This starts everything:
- 2× PostgreSQL, MongoDB, MinIO, RabbitMQ, Elasticsearch
- 5 microservices + API Gateway + Next.js Frontend

### Step 3 - Optional local sample accounts

The auth and comment containers migrate automatically. To create demo accounts for local testing, run:

```bash
docker compose exec auth-service node src/config/seed.js
```

### Step 4 — Open the app

| URL | What |
|-----|------|
| http://localhost:3000 | Frontend |
| http://localhost:8080/health/all | All services health |
| http://localhost:15672 | RabbitMQ UI (inkspace / inkspace_secret) |
| http://localhost:9001 | MinIO UI (minioadmin / minioadmin) |
| http://localhost:9200 | Elasticsearch |
| http://localhost:8025 | Mailpit development inbox |

**Default login credentials (after seed):**
```
Admin:  admin@inkspace.com  / Admin@123456
Editor: editor@inkspace.com / Editor@123456
```

---

## Local Development (Manual — recommended for coding)

Run infrastructure in Docker, services manually for hot reload.

### Step 1 — Start only databases

```bash
docker-compose up postgres-auth postgres-comments mongodb minio rabbitmq elasticsearch -d
```

### Step 2 — Create .env files for each service

Use PowerShell to create them without BOM encoding issues:

**Auth Service:**
```powershell
node -e "require('fs').writeFileSync('auth-service/.env', 'PORT=3001\nDB_HOST=localhost\nDB_PORT=5432\nDB_NAME=inkspace_auth\nDB_USER=postgres\nDB_PASSWORD=inkspace_secret\nJWT_ACCESS_SECRET=inkspace_jwt_access_secret_change_me\nJWT_REFRESH_SECRET=inkspace_jwt_refresh_secret_change_me\nJWT_ACCESS_EXPIRES_IN=15m\nJWT_REFRESH_EXPIRES_IN=7d\nALLOWED_ORIGINS=http://localhost:3000\nNODE_ENV=development')"
```

**Post Service:**
```powershell
node -e "require('fs').writeFileSync('post-service/.env', 'PORT=3002\nMONGO_URI=mongodb://localhost:27017/inkspace_posts\nJWT_ACCESS_SECRET=inkspace_jwt_access_secret_change_me\nRABBITMQ_URL=amqp://inkspace:inkspace_secret@localhost:5673\nRABBITMQ_EXCHANGE=inkspace_events\nAUTH_SERVICE_URL=http://localhost:3001\nNODE_ENV=development')"
```

**Comment Service:**
```powershell
node -e "require('fs').writeFileSync('comment-service/.env', 'PORT=3003\nDB_HOST=localhost\nDB_PORT=5434\nDB_NAME=inkspace_comments\nDB_USER=postgres\nDB_PASSWORD=inkspace_secret\nJWT_ACCESS_SECRET=inkspace_jwt_access_secret_change_me\nPOST_SERVICE_URL=http://localhost:3002\nNODE_ENV=development')"
```

**Media Service:**
```powershell
node -e "require('fs').writeFileSync('media-service/.env', 'PORT=3004\nS3_ENDPOINT=http://localhost:9000\nS3_ACCESS_KEY=minioadmin\nS3_SECRET_KEY=minioadmin\nS3_BUCKET=inkspace-media\nS3_REGION=us-east-1\nS3_PUBLIC_URL=http://localhost:9000/inkspace-media\nJWT_ACCESS_SECRET=inkspace_jwt_access_secret_change_me\nMAX_FILE_SIZE=5242880\nNODE_ENV=development')"
```

**Search Service:**
```powershell
node -e "require('fs').writeFileSync('search-service/.env', 'PORT=3005\nELASTICSEARCH_URL=http://localhost:9200\nELASTICSEARCH_INDEX=inkspace_posts\nRABBITMQ_URL=amqp://inkspace:inkspace_secret@localhost:5673\nRABBITMQ_EXCHANGE=inkspace_events\nRABBITMQ_QUEUE=search_service_queue\nJWT_ACCESS_SECRET=inkspace_jwt_access_secret_change_me\nNODE_ENV=development')"
```

**API Gateway:**
```powershell
node -e "require('fs').writeFileSync('api-gateway/.env', 'PORT=8080\nAUTH_SERVICE_URL=http://localhost:3001\nPOST_SERVICE_URL=http://localhost:3002\nCOMMENT_SERVICE_URL=http://localhost:3003\nMEDIA_SERVICE_URL=http://localhost:3004\nSEARCH_SERVICE_URL=http://localhost:3005\nJWT_ACCESS_SECRET=inkspace_jwt_access_secret_change_me\nALLOWED_ORIGINS=http://localhost:3000\nNODE_ENV=development')"
```

**Frontend:**
```powershell
node -e "require('fs').writeFileSync('frontend/.env.local', 'NEXT_PUBLIC_API_URL=http://localhost:8080')"
```

### Step 3 — Run migrations

```bash
cd auth-service    && node src/config/migrate.js && node src/config/seed.js && cd ..
cd comment-service && node src/config/migrate.js && cd ..
```

### Step 4 — Install dependencies for all services

```bash
cd auth-service    && npm install && cd ..
cd post-service    && npm install && cd ..
cd comment-service && npm install && cd ..
cd media-service   && npm install && cd ..
cd search-service  && npm install && cd ..
cd api-gateway     && npm install && cd ..
cd frontend        && npm install && cd ..
```

### Step 5 — Start all services (7 terminals)

| Terminal | Command | Port |
|----------|---------|------|
| 1 | `cd auth-service    && npm run dev` | 3001 |
| 2 | `cd post-service    && npm run dev` | 3002 |
| 3 | `cd comment-service && npm run dev` | 3003 |
| 4 | `cd media-service   && npm run dev` | 3004 |
| 5 | `cd search-service  && npm run dev` | 3005 |
| 6 | `cd api-gateway     && npm run dev` | 8080 |
| 7 | `cd frontend        && npm run dev` | 3000 |

---

## Database Setup Details

### PostgreSQL — Auth Service (:5432)

Migration creates:
- `users` table — id, email, username, password (bcrypt), role, full_name
- `refresh_tokens` table — for JWT refresh token rotation
- Auto `updated_at` trigger
- Indexes on email and username

```bash
node src/config/migrate.js   # create tables
node src/config/seed.js      # create admin + editor users
```

### PostgreSQL — Comment Service (:5434)

Migration creates:
- `comments` table — supports nested replies via `parent_id`
- `comment_likes` table — unique per user per comment
- Soft delete — body set to `[deleted]`, row kept

```bash
node src/config/migrate.js
```

### MongoDB — Post Service (:27017)

No migration needed — Mongoose creates collections automatically. Index on `status + publishedAt` for efficient feed queries.

### MinIO — Media Service (:9000)

Bucket `inkspace-media` is auto-created on service startup with public-read policy. Console at http://localhost:9001.

### Elasticsearch — Search Service (:9200)

Index `inkspace_posts` with custom analyzer is auto-created on startup. Posts are indexed automatically via RabbitMQ when published.

### RabbitMQ (:5673)

Exchange `inkspace_events` (topic type) with queue `search_service_queue`. Management UI at http://localhost:15672.

---

## API Reference

All requests go through the gateway at `http://localhost:8080`

### Auth

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/auth/register` | Public | Register new user |
| POST | `/api/auth/login` | Public | Login — returns JWT |
| POST | `/api/auth/refresh` | Cookie | Refresh access token |
| POST | `/api/auth/logout` | Public | Clear refresh token |
| GET | `/api/auth/me` | Bearer | Get current user |
| PATCH | `/api/auth/change-password` | Bearer | Change password |

### Posts

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/posts` | Public | List published posts |
| GET | `/api/posts/:slug` | Public | Get single post |
| GET | `/api/posts/my` | Bearer | Get my posts (all statuses) |
| POST | `/api/posts` | writer+ | Create post |
| PATCH | `/api/posts/:id` | Bearer | Update post |
| PATCH | `/api/posts/:id/publish` | Bearer | Publish a draft |
| DELETE | `/api/posts/:id` | Bearer | Delete post |

### Comments

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/comments/:postId` | Public | Get comments for post |
| POST | `/api/comments` | Bearer | Add comment or reply |
| PATCH | `/api/comments/:id` | Bearer | Edit comment |
| DELETE | `/api/comments/:id` | Bearer | Delete comment |
| POST | `/api/comments/:id/like` | Bearer | Like / unlike toggle |

### Media

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/media/upload` | writer+ | Upload single image |
| POST | `/api/media/upload-multiple` | writer+ | Upload up to 5 images |
| GET | `/api/media/presign` | writer+ | Get presigned upload URL |
| DELETE | `/api/media` | writer+ | Delete file by key |

### Search

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/search` | Public | Search — `?q=text&tags=nodejs&page=1` |

### Tags

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/tags` | Public | All tags with post counts |
| GET | `/api/tags/:tag/posts` | Public | Posts by tag |

### Health

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/health` | Public | Gateway health |
| GET | `/health/all` | Public | All services health |

---

## User Roles

| Role | Can do |
|------|--------|
| `reader` | Read posts, comment, like |
| `contributor` | + create / edit own posts, upload media |
| `editor` | + edit any post, publish / unpublish any |
| `admin` | Full access — user management, manual search index |

---

## Frontend Pages

| Route | Description | Auth |
|-------|-------------|------|
| `/` | Home — latest articles + popular tags sidebar | No |
| `/post/[slug]` | Full article + comment thread | No |
| `/search?q=text` | Search results with keyword highlights | No |
| `/tag/[tag]` | All posts with a specific tag | No |
| `/u/[username]` | User profile + their articles | No |
| `/login` | Sign in | No |
| `/register` | Create account | No |
| `/write` | Create or edit article + image upload | Yes |
| `/my-posts` | Manage drafts and published posts | Yes |

---

## Communication Between Services

### Synchronous — REST HTTP

```
Client → Gateway → Auth Service       (login, register, me)
Client → Gateway → Post Service       (list, get, create, update)
Client → Gateway → Comment Service    (comments, likes)
Client → Gateway → Media Service      (upload, delete)
Client → Gateway → Search Service     (search)
Comment Service  → Post Service       (update comment count)
```

### Asynchronous — RabbitMQ Events

```
Post Service publishes:
  post.published   → Search Service indexes into Elasticsearch
  post.unpublished → Search Service removes from index
  post.deleted     → Search Service removes from index
```

The writer gets a `201 Created` response immediately. Elasticsearch indexing happens in the background — typically within 100-300ms. If Search Service is down, events queue up in RabbitMQ and are delivered when it recovers. No data loss.

---

## Environment Variables

### Shared across ALL services

| Variable | Value | Note |
|----------|-------|------|
| `JWT_ACCESS_SECRET` | long random string | **Must be identical in all 6 services** |
| `NODE_ENV` | `development` / `production` | Controls logging and cookie security |

### Auth Service

| Variable | Local value |
|----------|------------|
| `PORT` | `3001` |
| `DB_HOST` | `localhost` |
| `DB_PORT` | `5432` |
| `DB_NAME` | `inkspace_auth` |
| `DB_USER` | `postgres` |
| `DB_PASSWORD` | `inkspace_secret` |
| `JWT_REFRESH_SECRET` | different random string |
| `JWT_ACCESS_EXPIRES_IN` | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | `7d` |
| `ALLOWED_ORIGINS` | `http://localhost:3000` |

### Post Service

| Variable | Local value |
|----------|------------|
| `PORT` | `3002` |
| `MONGO_URI` | `mongodb://localhost:27017/inkspace_posts` |
| `RABBITMQ_URL` | `amqp://inkspace:inkspace_secret@localhost:5673` |
| `RABBITMQ_EXCHANGE` | `inkspace_events` |

### Comment Service

| Variable | Local value |
|----------|------------|
| `PORT` | `3003` |
| `DB_HOST` | `localhost` |
| `DB_PORT` | `5434` |
| `DB_NAME` | `inkspace_comments` |
| `DB_PASSWORD` | `inkspace_secret` |
| `POST_SERVICE_URL` | `http://localhost:3002` |

### Media Service

| Variable | Local value |
|----------|------------|
| `PORT` | `3004` |
| `S3_ENDPOINT` | `http://localhost:9000` |
| `S3_ACCESS_KEY` | `minioadmin` |
| `S3_SECRET_KEY` | `minioadmin` |
| `S3_BUCKET` | `inkspace-media` |
| `S3_PUBLIC_URL` | `http://localhost:9000/inkspace-media` |

### Search Service

| Variable | Local value |
|----------|------------|
| `PORT` | `3005` |
| `ELASTICSEARCH_URL` | `http://localhost:9200` |
| `ELASTICSEARCH_INDEX` | `inkspace_posts` |
| `RABBITMQ_URL` | `amqp://inkspace:inkspace_secret@localhost:5673` |
| `RABBITMQ_QUEUE` | `search_service_queue` |

### API Gateway

| Variable | Local value |
|----------|------------|
| `PORT` | `8080` |
| `AUTH_SERVICE_URL` | `http://localhost:3001` |
| `POST_SERVICE_URL` | `http://localhost:3002` |
| `COMMENT_SERVICE_URL` | `http://localhost:3003` |
| `MEDIA_SERVICE_URL` | `http://localhost:3004` |
| `SEARCH_SERVICE_URL` | `http://localhost:3005` |

### Frontend

| Variable | Local value |
|----------|------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8080` |

---

## AWS Deployment Overview

See `InkSpace-Architecture-AWS-Guide.docx` for the full step-by-step guide. Summary:

| Local | AWS replacement | Free tier |
|-------|----------------|-----------|
| PostgreSQL Docker | RDS PostgreSQL t2.micro | ✅ 750 hrs/month |
| MongoDB Docker | MongoDB Atlas M0 | ✅ 512MB free |
| MinIO | S3 Bucket | ✅ 5GB free |
| RabbitMQ Docker | Amazon MQ | ✅ 750 hrs/month |
| Elasticsearch Docker | Keep in Docker on EC2 | ✅ |
| Node.js services | EC2 t2.micro | ✅ 750 hrs/month |
| Frontend | AWS Amplify | ✅ 5GB + 15GB/month |
| SSL Certificate | AWS ACM | ✅ Free forever |
| DNS | Route 53 | $0.50/month |

---

## Useful Commands

```bash
# ── Docker ───────────────────────────────────────────────
# Start everything
docker-compose up --build -d

# Start only infrastructure (for local dev)
docker-compose up postgres-auth postgres-comments mongodb minio rabbitmq elasticsearch -d

# View logs for a service
docker-compose logs -f auth-service
docker-compose logs -f post-service
docker-compose logs -f search-service

# Restart one service after code change
docker-compose restart auth-service

# Stop all (keep data)
docker-compose down

# Stop all and delete all data (fresh start)
docker-compose down -v

# ── Database ─────────────────────────────────────────────
# Connect to auth PostgreSQL
docker exec -it inkspace_postgres_auth psql -U postgres -d inkspace_auth

# Connect to comments PostgreSQL
docker exec -it inkspace_postgres_comments psql -U postgres -d inkspace_comments

# Connect to MongoDB
docker exec -it inkspace_mongodb mongosh inkspace_posts

# ── Health checks ────────────────────────────────────────
curl http://localhost:8080/health/all
curl http://localhost:9200/_cluster/health
curl http://localhost:9200/inkspace_posts/_count

# ── Elasticsearch ────────────────────────────────────────
# Count indexed posts
curl http://localhost:9200/inkspace_posts/_count

# Search directly
curl "http://localhost:9200/inkspace_posts/_search?q=nodejs&pretty"

# Delete and recreate index (reset search)
curl -X DELETE http://localhost:9200/inkspace_posts
# then restart search-service to recreate it
```

---

## Port Reference

| Service | Port | Notes |
|---------|------|-------|
| Frontend | 3000 | Next.js |
| Auth Service | 3001 | Express |
| Post Service | 3002 | Express |
| Comment Service | 3003 | Express |
| Media Service | 3004 | Express |
| Search Service | 3005 | Express |
| API Gateway | 8080 | Express proxy |
| PostgreSQL Auth | 5432 | |
| PostgreSQL Comments | 5434 | 5433 was taken by Windows |
| MongoDB | 27017 | |
| RabbitMQ AMQP | 5673 | 5672 was taken by Windows |
| RabbitMQ UI | 15672 | inkspace / inkspace_secret |
| MinIO API | 9000 | |
| MinIO Console | 9001 | minioadmin / minioadmin |
| Elasticsearch | 9200 | |

---

## Production Checklist

- [ ] Change all JWT secrets to 64+ character random strings
- [ ] Change all database passwords
- [ ] Set `NODE_ENV=production` in all services
- [ ] Set `ALLOWED_ORIGINS` to your real frontend domain
- [ ] Enable HTTPS — use AWS ACM certificate + ALB
- [ ] Move secrets to AWS Secrets Manager or Parameter Store
- [ ] Replace MinIO with real AWS S3 — remove `S3_ENDPOINT` variable
- [ ] Replace local RabbitMQ with Amazon MQ — update `RABBITMQ_URL` to `amqps://`
- [ ] Replace local PostgreSQL with RDS — update `DB_HOST`
- [ ] Replace local MongoDB with MongoDB Atlas — update `MONGO_URI`
- [ ] Set Elasticsearch replicas to 1 in production mapping
- [ ] Configure RabbitMQ dead-letter queues for failed events
- [ ] Set up CloudWatch logs on EC2
- [ ] Set up uptime monitoring — ping `/health/all` every 5 minutes
- [ ] Enable RDS automated backups with 7-day retention
- [ ] Configure EC2 security group — only allow port 8080 and 22 from your IP

---

*InkSpace — Built on microservices architecture. Each service is independently deployable, scalable, and replaceable.*

---

## Production Patterns Implemented

### 1. Circuit Breaker Pattern

Every downstream service call from the API Gateway is wrapped in a circuit breaker using the `opossum` library. The circuit has three states:

```
CLOSED    → normal operation, requests flow through
OPEN      → service is failing, requests are rejected immediately with fallback
HALF-OPEN → after 10s, one test request is sent to check if service recovered
```

**View circuit breaker metrics:**
```
GET http://localhost:8080/metrics/circuits
```

Response shows state and rates for all 5 services:
```json
{
  "circuits": {
    "auth-service": {
      "state": "CLOSED",
      "requests": 150,
      "successes": 148,
      "failures": 2,
      "successRate": "98.7%"
    }
  }
}
```

---

### 2. Distributed Tracing

Every request gets a `x-correlation-id` header that follows it through ALL services. When you make a request to the gateway, that same ID appears in logs of Auth Service, Post Service, and Search Service — making it easy to trace exactly what happened.

**Response headers on every request:**
```
x-correlation-id: 550e8400-e29b-41d4-a716-446655440000
x-request-id:     7f3c1b2a-...
x-api-version:    v1
```

**View recent traces:**
```
GET http://localhost:8080/traces
GET http://localhost:8080/traces/550e8400-e29b-41d4-a716-446655440000
```

**Find correlated logs across services:**
Search all terminal logs for the correlation ID to see the full journey of one request across 5 services.

---

### 3. Health Check Endpoints

Every service now exposes 3 health endpoints:

| Endpoint | Purpose | Use case |
|----------|---------|---------|
| `GET /health` | Full detailed status + dependency checks | Monitoring dashboards |
| `GET /live` | Is the process alive? | Kubernetes liveness probe |
| `GET /ready` | Are all dependencies ready? | Kubernetes readiness probe |

**Example `/health` response (Auth Service):**
```json
{
  "service": "auth-service",
  "status": "ok",
  "timestamp": "2026-...",
  "environment": "development",
  "system": {
    "uptime": "3600s",
    "memory": { "heapUsed": "45MB", "heapTotal": "67MB" },
    "cpu": "0.12 (1m avg)",
    "node": "v22.0.0"
  },
  "checks": {
    "postgresql": {
      "status": "ok",
      "latency": "3ms",
      "type": "postgresql",
      "connected": true
    }
  }
}
```

**Check all services at once:**
```
GET http://localhost:8080/health/all
```

---

### 4. Graceful Shutdown

All services handle `SIGTERM` (Docker stop) and `SIGINT` (Ctrl+C) gracefully:

```
1. Stop accepting new HTTP connections
2. Wait for in-flight requests to complete
3. Close database connections cleanly
4. Close RabbitMQ channels
5. Exit with code 0
```

If shutdown takes longer than 10 seconds, the process is force-killed with exit code 1.

**Verify graceful shutdown:**
```bash
# Docker will send SIGTERM and wait for clean exit
docker-compose stop auth-service

# You will see in logs:
# info: auth-service: received SIGTERM — starting graceful shutdown
# info: auth-service: closing HTTP server...
# info: auth-service: HTTP server closed
# info: auth-service: closing PostgreSQL pool...
# info: auth-service: PostgreSQL pool closed
# info: auth-service: graceful shutdown complete ✓
```

---

### 5. Centralized Error Handling

All services use the same error types with consistent response format:

```json
{
  "success": false,
  "errorCode": "VALIDATION_ERROR",
  "message": "Validation failed",
  "details": [
    { "field": "email", "message": "Valid email required" }
  ],
  "correlationId": "550e8400-...",
  "timestamp": "2026-..."
}
```

**Error codes used across all services:**

| Code | HTTP | When |
|------|------|------|
| `VALIDATION_ERROR` | 400 | Invalid request data |
| `UNAUTHORIZED` | 401 | Missing or invalid token |
| `FORBIDDEN` | 403 | Valid token but insufficient role |
| `NOT_FOUND` | 404 | Resource does not exist |
| `CONFLICT` | 409 | Duplicate email, username etc |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests |
| `SERVICE_UNAVAILABLE` | 503 | Circuit breaker open |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

---

### 6. Structured JSON Logging

All services log in structured JSON with correlation ID:

```json
{
  "timestamp": "2026-07-24 10:30:45.123",
  "level": "info",
  "service": "auth-service",
  "correlationId": "550e8400-...",
  "message": "Request",
  "method": "POST",
  "path": "/api/auth/login",
  "status": 200,
  "duration": "45ms",
  "userId": "anonymous",
  "ip": "::1"
}
```

In development you see colorful human-readable logs. In production (`NODE_ENV=production`) you get pure JSON for log aggregation tools.

**Log levels:**
- `error` — 5xx responses, uncaught exceptions
- `warn`  — 4xx responses, circuit breaker events, RabbitMQ disconnects
- `info`  — service startup, successful requests
- `debug` — RabbitMQ events, DB queries (development only)

---

### 7. Rate Limiting with User Tiers

Rate limits are applied per-user (by `x-user-id` header) when authenticated, and per-IP when anonymous:

| Route group | Limit | Window |
|-------------|-------|--------|
| Auth (login/register) | 20 req | 15 min |
| General API | 200 req | 15 min |
| File upload | 50 req | 1 hour |
| Search | 60 req | 1 min |
| Sensitive ops | 5 req | 15 min |

**Rate limit response headers on every request:**
```
X-RateLimit-Limit:     200
X-RateLimit-Remaining: 195
X-RateLimit-Reset:     1706089845
```

**Rate limit exceeded response:**
```json
{
  "success": false,
  "errorCode": "RATE_LIMIT_EXCEEDED",
  "message": "Too many API requests. Please slow down.",
  "retryAfter": 840,
  "limit": 200,
  "windowSeconds": 900
}
```

---

### 8. API Versioning

All routes support versioning via URL path or header:

```bash
# URL path versioning
GET /api/v1/posts

# Header versioning
GET /api/posts
Accept-Version: v1
```

No version = defaults to `v1` (current). Response includes version headers:
```
X-API-Version:         v1
X-API-Current-Version: v1
```

When a version is deprecated, response includes:
```
Deprecation: true
Sunset: Sat, 1 Jan 2026 00:00:00 GMT
Link: </api/v2>; rel="successor-version"
```

---

## New Endpoints Added

| Endpoint | Service | Description |
|----------|---------|-------------|
| `GET /health` | All services | Detailed health + system info |
| `GET /live` | All services | Liveness probe |
| `GET /ready` | All services | Readiness probe |
| `GET /health/all` | Gateway | Aggregate all 5 services |
| `GET /metrics/circuits` | Gateway | Circuit breaker states + rates |
| `GET /traces` | Gateway | Recent request traces |
| `GET /traces/:correlationId` | Gateway | Trace a specific request |

---

## New npm Packages Added

| Package | Service | Purpose |
|---------|---------|---------|
| `opossum` | api-gateway | Circuit breaker pattern |
| `uuid` | api-gateway | Correlation ID generation |

Run `npm install` in `api-gateway/` after pulling changes.
