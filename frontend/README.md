# InkSpace Frontend

A clean, minimal blog frontend built with **Next.js** — connects entirely through the API Gateway microservice.

## Pages

| Route | Page | Auth required |
|-------|------|---------------|
| `/` | Home — latest articles + tags sidebar | No |
| `/post/[slug]` | Article detail + comments | No |
| `/search?q=text` | Search results with highlights | No |
| `/tag/[tag]` | Posts filtered by tag | No |
| `/u/[username]` | User profile + their articles | No |
| `/login` | Sign in | No |
| `/register` | Create account | No |
| `/write` | Write / edit article | Yes (writer+) |
| `/my-posts` | Manage your articles | Yes |

## Setup

```bash
cd inkspace/frontend
npm install
cp .env.local.example .env.local
# Edit .env.local — set NEXT_PUBLIC_API_URL to your gateway URL
npm run dev
```

Frontend runs on http://localhost:3000

## How it connects to microservices

```
Frontend (Next.js :3000)
        ↓
NEXT_PUBLIC_API_URL (API Gateway :8080)
        ↓
Routes to correct microservice internally:
  /api/auth/*    → Auth Service :3001
  /api/posts/*   → Post Service :3002
  /api/comments/* → Comment Service :3003
  /api/media/*   → Media Service :3004
  /api/search/*  → Search Service :3005
```

The frontend only ever talks to ONE URL — the gateway.

## Environment variables

```env
NEXT_PUBLIC_API_URL=http://localhost:8080       # local dev
NEXT_PUBLIC_API_URL=https://api.inkspace.com    # production AWS
```

## Build for production

```bash
npm run build
npm start
```
