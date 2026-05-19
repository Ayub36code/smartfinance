# 🏦 SmartFinance USSD Platform

> Production-ready Airtel-style USSD Mobile Money platform — Node.js + Express + PostgreSQL + Africa's Talking

---

## Quick Start

```bash
npm install
# fill in your values
npx prisma migrate dev --name init
npx prisma generate
npm run prisma:seed
npm run dev
```

Server: `http://localhost:3000` | Simulator: open `docs/ussd-simulator.html`

---

## Docker (recommended)

```bash

docker-compose up -d
docker-compose exec app npx prisma migrate deploy
docker-compose exec app npm run prisma:seed
```

---

## Project Structure

```
smartfinance/
├── src/
│   ├── server.js              # Entry point
│   ├── app.js                 # Express setup + middleware
│   ├── config/
│   │   ├── database.js        # Prisma client
│   │   ├── redis.js           # Redis + memory fallback
│   │   ├── logger.js          # Winston logger
│   │   └── africastalking.js  # AT SDK
│   ├── controllers/
│   │   ├── ussdController.js  # USSD webhook
│   │   ├── authController.js
│   │   ├── walletController.js
│   │   └── adminController.js
│   ├── services/
│   │   ├── ussdEngine.js      # Menu router (core)
│   │   ├── sessionService.js
│   │   ├── userService.js
│   │   ├── walletService.js
│   │   ├── savingsService.js
│   │   ├── loanService.js
│   │   ├── investmentService.js
│   │   ├── paymentService.js
│   │   ├── airtimeService.js
│   │   ├── transactionService.js
│   │   └── notificationService.js
│   ├── routes/                # Express routers
│   ├── middleware/            # Auth, error handling
│   ├── jobs/                  # Cron jobs
│   └── utils/                 # Formatters, generators, validators
├── prisma/
│   ├── schema.prisma          # Full DB schema (10 models)
│   └── seed.js                # Demo data
├── tests/                     # Jest test suites
├── docs/
│   ├── ussd-simulator.html    # Interactive browser simulator ✨
│   ├── SmartFinance.postman_collection.json
│   └── DEPLOYMENT.md
├── docker/Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## USSD Menu Tree

```
*123#
├── 1. Register (name → PIN → confirm)
├── 2. Login (PIN) → Dashboard
│   ├── 1. My Account (profile, balance, statement, withdraw)
│   ├── 2. Send Money (phone → amount → confirm → PIN)
│   ├── 3. Buy Airtime
│   ├── 4. Buy Data Bundles
│   ├── 5. Payments (bills, merchant, school, utilities)
│   ├── 6. Savings (deposit, view, withdraw, goals)
│   ├── 7. Loans (request, status, repay, history)
│   ├── 8. Investments (fixed, growth, returns, withdraw)
│   ├── 9. More (history, notifications, settings, FX rates)
│   └── 0. Logout
└── 3. Financial Services (public info)
```

---

## API Endpoints

| Group | Endpoint | Auth |
|-------|----------|------|
| USSD | `POST /ussd` | None (AT webhook) |
| Auth | `POST /api/auth/register` | None |
| Auth | `POST /api/auth/login` | None |
| Auth | `GET /api/auth/profile` | JWT |
| Wallet | `GET /api/wallet/balance` | JWT |
| Wallet | `POST /api/wallet/send` | JWT |
| Wallet | `GET /api/wallet/transactions` | JWT |
| Savings | `GET/POST /api/savings` | JWT |
| Loans | `GET/POST /api/loans` | JWT |
| Investments | `GET/POST /api/investments` | JWT |
| Payments | `POST /api/payments/bill` | JWT |
| Admin | `GET /api/admin/stats` | Admin Secret |

---

## Demo Credentials

| Phone | PIN | Balance |
|-------|-----|---------|
| +256700000000 | 1234 | UGX 500,000 |

---

## Features Implemented

- ✅ USSD session management (Redis + DB)
- ✅ CON/END protocol compliance
- ✅ PIN auth with lockout (bcrypt)
- ✅ Wallet (send, receive, withdraw)
- ✅ Airtime + Data bundles
- ✅ Bill payments + Merchant payments
- ✅ Savings with daily interest (cron)
- ✅ Loans with credit scoring
- ✅ Investments with maturity tracking
- ✅ Transaction history
- ✅ Change PIN flow
- ✅ JWT REST API
- ✅ Admin dashboard API
- ✅ Fraud alert detection
- ✅ Audit logging
- ✅ SMS notifications (Africa's Talking)
- ✅ Background cron jobs
- ✅ Rate limiting + Helmet security
- ✅ Docker Compose setup
- ✅ Prisma ORM + migrations + seed
- ✅ Interactive browser simulator
- ✅ Postman collection
- ✅ Multi-language ready (language field on user)

---

## Security

- bcrypt PIN hashing (12 rounds)
- PIN lockout after 3 failures
- JWT auth with expiry
- Helmet.js headers
- Rate limiting (USSD + REST)
- Atomic DB transactions
- Daily spending limits
- Full audit trail

---

## License

MIT © SmartFinance 2024
