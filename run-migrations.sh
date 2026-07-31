#!/bin/bash
# run-migrations.sh — Run all database migrations after Docker stack is up

set -e

echo ""
echo "════════════════════════════════════════════"
echo "  InkSpace — Running Database Migrations"
echo "════════════════════════════════════════════"
echo ""

# Auth Service — PostgreSQL migration
echo "▶  Auth Service: running PostgreSQL migration..."
cd auth-service
cp .env.example .env 2>/dev/null || true
npm install --silent
node src/config/migrate.js
node src/config/seed.js
cd ..
echo "✓  Auth Service migration complete"
echo ""

# Comment Service — PostgreSQL migration
echo "▶  Comment Service: running PostgreSQL migration..."
cd comment-service
cp .env.example .env 2>/dev/null || true
npm install --silent
node src/config/migrate.js
cd ..
echo "✓  Comment Service migration complete"
echo ""

echo "════════════════════════════════════════════"
echo "  All migrations complete!"
echo ""
echo "  Default credentials:"
echo "  Admin:  admin@inkspace.com  / Admin@123456"
echo "  Editor: editor@inkspace.com / Editor@123456"
echo "════════════════════════════════════════════"
echo ""
