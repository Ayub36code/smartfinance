#!/usr/bin/env bash
# scripts/setup.sh — First-time project setup
set -e

BOLD="\033[1m"
GREEN="\033[0;32m"
YELLOW="\033[1;33m"
RED="\033[0;31m"
NC="\033[0m"

echo -e "${BOLD}╔═══════════════════════════════════════╗${NC}"
echo -e "${BOLD}║   SmartFinance USSD — Project Setup   ║${NC}"
echo -e "${BOLD}╚═══════════════════════════════════════╝${NC}"
echo ""

# Check Node.js
echo -e "${YELLOW}→ Checking Node.js...${NC}"
if ! command -v node &>/dev/null; then
  echo -e "${RED}✗ Node.js not found. Install Node.js 18+ from nodejs.org${NC}"
  exit 1
fi
NODE_VER=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VER" -lt 18 ]; then
  echo -e "${RED}✗ Node.js 18+ required (found $(node -v))${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Node.js $(node -v)${NC}"

# Check npm
echo -e "${YELLOW}→ Checking npm...${NC}"
echo -e "${GREEN}✓ npm $(npm -v)${NC}"

# Install dependencies
echo -e "${YELLOW}→ Installing dependencies...${NC}"
npm install
echo -e "${GREEN}✓ Dependencies installed${NC}"

# Setup .env
echo -e "${YELLOW}→ Setting up .env...${NC}"
if [ ! -f .env ]; then
  cp .env.example .env
  echo -e "${GREEN}✓ .env created from .env.example${NC}"
  echo -e "${YELLOW}  ⚠ Edit .env with your DATABASE_URL, AT_API_KEY, JWT_SECRET etc.${NC}"
else
  echo -e "${GREEN}✓ .env already exists${NC}"
fi

# Generate Prisma client
echo -e "${YELLOW}→ Generating Prisma client...${NC}"
npx prisma generate
echo -e "${GREEN}✓ Prisma client generated${NC}"

# Check DB connection
echo -e "${YELLOW}→ Checking database connection...${NC}"
if npx prisma db execute --stdin <<< "SELECT 1;" 2>/dev/null; then
  echo -e "${GREEN}✓ Database connected${NC}"
  echo -e "${YELLOW}→ Running migrations...${NC}"
  npx prisma migrate deploy
  echo -e "${GREEN}✓ Migrations applied${NC}"
  echo -e "${YELLOW}→ Seeding demo data...${NC}"
  node prisma/seed.js
  echo -e "${GREEN}✓ Database seeded${NC}"
else
  echo -e "${YELLOW}  ⚠ Could not connect to database. Check DATABASE_URL in .env${NC}"
  echo -e "${YELLOW}  Run manually: npx prisma migrate dev && npm run prisma:seed${NC}"
fi

echo ""
echo -e "${BOLD}${GREEN}════════════════════════════════════════${NC}"
echo -e "${BOLD}${GREEN}  Setup complete! Start with:${NC}"
echo -e "${BOLD}${GREEN}    npm run dev${NC}"
echo -e "${BOLD}${GREEN}════════════════════════════════════════${NC}"
echo ""
echo -e "  USSD endpoint:     POST http://localhost:3000/ussd"
echo -e "  Health check:      GET  http://localhost:3000/health"
echo -e "  Browser simulator: docs/ussd-simulator.html"
echo -e "  Prisma studio:     npm run prisma:studio"
echo -e ""
echo -e "  Demo: Phone +256700000000 / PIN 1234"
echo ""
