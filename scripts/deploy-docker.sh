#!/usr/bin/env bash
# scripts/deploy-docker.sh — Docker deployment helper
set -e

GREEN="\033[0;32m"
YELLOW="\033[1;33m"
NC="\033[0m"

echo -e "${YELLOW}→ Building and starting SmartFinance...${NC}"
docker-compose down --remove-orphans
docker-compose build --no-cache app
docker-compose up -d

echo -e "${YELLOW}→ Waiting for services to be healthy...${NC}"
sleep 8

echo -e "${YELLOW}→ Running database migrations...${NC}"
docker-compose exec -T app npx prisma migrate deploy

echo -e "${YELLOW}→ Generating Prisma client...${NC}"
docker-compose exec -T app npx prisma generate

echo -e "${YELLOW}→ Seeding database...${NC}"
docker-compose exec -T app node prisma/seed.js

echo -e "${GREEN}✓ SmartFinance deployed!${NC}"
echo -e "  App:     http://localhost:3000"
echo -e "  Health:  http://localhost:3000/health"
docker-compose ps
