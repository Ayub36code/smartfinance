# SmartFinance USSD — API Reference

Base URL: `http://localhost:3000`

---

## USSD Webhook

### `POST /ussd`

Africa's Talking calls this endpoint for every USSD interaction.

**Content-Type:** `application/x-www-form-urlencoded`

| Field | Type | Description |
|-------|------|-------------|
| `sessionId` | string | Unique session identifier from AT |
| `phoneNumber` | string | Caller's E.164 phone number |
| `text` | string | All inputs joined by `*` (e.g. `2*1234*1`) |
| `serviceCode` | string | USSD service code, e.g. `*123#` |
| `networkCode` | string | Network operator code |

**Response:** Plain text starting with `CON ` (continue) or `END ` (terminate)

```bash
# Test with curl
curl -X POST http://localhost:3000/ussd \
  -d "sessionId=test1&phoneNumber=+256700000000&text=&serviceCode=*123%23&networkCode=63902"
# → CON 🏦 Welcome to SmartFinance ...

# Login flow
curl -X POST http://localhost:3000/ussd \
  -d "sessionId=test1&phoneNumber=+256700000000&text=2*1234&serviceCode=*123%23&networkCode=63902"
# → CON 🏦 SmartFinance\nHi Demo! 💚 ...
```

---

## Health Check

### `GET /health`

```json
{
  "status": "ok",
  "service": "SmartFinance USSD",
  "version": "1.0.0",
  "timestamp": "2024-01-01T12:00:00.000Z",
  "uptime": 3600,
  "env": "production"
}
```

---

## Authentication API

### `POST /api/auth/register`

Register a new user account.

```json
// Request
{
  "phoneNumber": "+256701234567",
  "firstName": "Jane",
  "lastName": "Doe",
  "pin": "5678"
}

// Response 201
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "token": "eyJhbGci...",
    "user": {
      "id": "uuid",
      "phoneNumber": "+256701234567",
      "firstName": "Jane",
      "accountNumber": "SF1234567890"
    }
  }
}
```

**Validation rules:**
- `phoneNumber`: Uganda E.164 format `+256XXXXXXXXX`
- `pin`: Exactly 4 digits, not 1234/0000/1111/9999

---

### `POST /api/auth/login`

```json
// Request
{ "phoneNumber": "+256700000000", "pin": "1234" }

// Response 200
{
  "success": true,
  "data": {
    "token": "eyJhbGci...",
    "user": { "id": "...", "firstName": "Demo", "status": "ACTIVE" },
    "wallet": { "balance": "500000.00", "accountNumber": "SF1000000000", "currency": "UGX" }
  }
}
```

---

### `GET /api/auth/profile`

**Auth:** `Authorization: Bearer <token>`

Returns full user profile + wallet info.

---

### `PUT /api/auth/change-pin`

**Auth:** `Authorization: Bearer <token>`

```json
// Request
{ "currentPin": "1234", "newPin": "5678" }
```

---

## Wallet API

All endpoints require `Authorization: Bearer <token>`

### `GET /api/wallet/balance`

```json
{
  "success": true,
  "data": {
    "balance": "495000.00",
    "lockedBalance": "0.00",
    "available": 495000,
    "currency": "UGX",
    "accountNumber": "SF1000000000"
  }
}
```

---

### `POST /api/wallet/send`

```json
// Request
{
  "recipientPhone": "+256701234567",
  "amount": 10000,
  "pin": "1234"
}

// Response
{
  "success": true,
  "data": { "reference": "TRF1K2M3N4P5", "newBalance": 484900 }
}
```

Fees: 1% of amount (min 0, max calculated)

---

### `GET /api/wallet/transactions`

Query params: `page`, `limit`, `type`

```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "reference": "TRF1K2M3N4P5",
      "type": "SEND_MONEY",
      "amount": "10000.00",
      "fee": "100.00",
      "balanceBefore": "500000.00",
      "balanceAfter": "489900.00",
      "status": "COMPLETED",
      "recipientPhone": "+256701234567",
      "createdAt": "2024-01-01T12:00:00.000Z"
    }
  ]
}
```

---

## Savings API

### `GET /api/savings`

Returns savings accounts with totals.

### `POST /api/savings/deposit`

```json
{ "amount": 20000, "pin": "1234" }
```

### `POST /api/savings/withdraw`

```json
{ "amount": 5000, "pin": "1234" }
```

Interest: **5% per annum**, applied daily via cron job.

---

## Loans API

### `GET /api/loans/credit-score`

```json
{
  "success": true,
  "data": {
    "creditScore": 650,
    "rating": "Good",
    "maxLoanAmount": 1000000,
    "interestRate": 18
  }
}
```

Credit score factors: transaction history, savings balance, past loans.

---

### `POST /api/loans/request`

```json
// Request
{ "amount": 100000, "tenor": 3, "pin": "1234" }

// Response
{
  "success": true,
  "data": {
    "id": "uuid",
    "reference": "LN1K2M3N4P",
    "amount": "100000.00",
    "amountDue": "104500.00",
    "tenor": 3,
    "status": "ACTIVE",
    "dueDate": "2024-04-01T00:00:00.000Z"
  }
}
```

Interest: **18% p.a.** | Tenors: 1, 3, 6, 12 months

---

### `POST /api/loans/:loanId/repay`

```json
{ "amount": 50000, "pin": "1234" }
```

---

## Investments API

### `GET /api/investments/plans?type=FIXED`

Available plan types: `FIXED`, `GROWTH`

```json
{
  "success": true,
  "data": [
    { "name": "Gold Saver", "rate": 8, "days": 90, "min": 50000 },
    { "name": "Platinum Saver", "rate": 10, "days": 180, "min": 100000 },
    { "name": "Diamond Saver", "rate": 12, "days": 365, "min": 500000 }
  ]
}
```

### `POST /api/investments`

```json
{
  "planName": "Gold Saver",
  "principal": 100000,
  "interestRate": 8,
  "tenor": 90,
  "pin": "1234"
}
```

### `POST /api/investments/:id/withdraw`

Withdraws matured investment back to wallet. Early withdrawal returns principal only.

---

## Payments API

### `GET /api/payments/billers?category=UTILITY`

Categories: `UTILITY`, `BILL`, `SCHOOL`, `GOVERNMENT`, `ALL`

### `POST /api/payments/bill`

```json
{
  "billerCode": "UMEME",
  "billerName": "UMEME Electricity",
  "accountRef": "12345678",
  "amount": 30000,
  "pin": "1234"
}
```

### `POST /api/payments/merchant`

```json
{
  "merchantCode": "SHOPRITE01",
  "merchantName": "Shoprite Supermarket",
  "amount": 50000,
  "pin": "1234"
}
```

Merchant fee: 0.5% of amount

### `POST /api/payments/airtime`

```json
{ "phone": "+256700000000", "amount": 5000, "pin": "1234" }
```

### `GET /api/payments/data-bundles?network=Airtel`

### `POST /api/payments/data`

```json
{
  "phone": "+256700000000",
  "bundle": { "name": "Monthly 5GB", "data": "5GB", "validity": 30, "price": 10000 },
  "pin": "1234"
}
```

---

## Notifications API

### `GET /api/notifications?limit=20&unreadOnly=false`

### `PATCH /api/notifications/:id/read`

### `PATCH /api/notifications/read-all`

---

## Admin API

All admin endpoints require header: `x-admin-secret: <ADMIN_SECRET>`

### `GET /api/admin/stats`

```json
{
  "success": true,
  "data": {
    "users": { "total": 1250, "active": 1100 },
    "transactions": { "count": 45000, "volume": 2500000000 },
    "loans": { "active": 340, "outstandingAmount": 85000000 }
  }
}
```

### `GET /api/admin/users?page=0&limit=20&status=ACTIVE&search=john`

### `PATCH /api/admin/users/:userId/status`

```json
{ "status": "SUSPENDED" }
// Valid statuses: ACTIVE, SUSPENDED, BLOCKED, PENDING
```

### `POST /api/admin/users/:userId/credit`

```json
{ "amount": 10000, "description": "Bonus credit" }
```

### `GET /api/admin/transactions?type=SEND_MONEY&status=COMPLETED&startDate=2024-01-01&endDate=2024-01-31`

### `GET /api/admin/audit-logs`

### `GET /api/admin/fraud-alerts`

---

## Analytics API

All require `x-admin-secret` header.

### `GET /api/analytics/transactions/volume?days=30`

### `GET /api/analytics/users/growth?days=30`

### `GET /api/analytics/revenue?days=30`

### `GET /api/analytics/loans`

### `GET /api/analytics/savings`

---

## Error Responses

All errors follow this format:

```json
{
  "success": false,
  "message": "Human-readable error description",
  "errors": ["Validation error 1", "Validation error 2"]  // only on 422
}
```

| HTTP Code | Meaning |
|-----------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad request / business logic error |
| 401 | Unauthorized (no/invalid token, wrong PIN) |
| 403 | Forbidden (blocked account, wrong admin secret) |
| 404 | Resource not found |
| 422 | Validation failed |
| 429 | Rate limit exceeded / fraud detection |
| 500 | Internal server error |

---

## Transaction Reference Formats

| Prefix | Type |
|--------|------|
| `TRF` | Transfer / Send Money |
| `WTH` | Withdrawal |
| `ATM` | Airtime purchase |
| `DAT` | Data bundle |
| `BLL` | Bill payment |
| `MCH` | Merchant payment |
| `LN`  | Loan disbursement |
| `LRP` | Loan repayment |
| `INV` | Investment |
| `CRD` | Credit (admin) |
| `DBT` | Debit |
