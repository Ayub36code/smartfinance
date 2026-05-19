# SmartFinance — Security Best Practices

## Implemented Security Features

### 1. PIN Security
- **bcrypt** hashing with 12 rounds (configurable)
- Lockout after 3 failed attempts (30-minute lock)
- Weak PIN detection (1234, 0000, 1111, etc.)
- PIN change requires current PIN verification
- No plain-text PIN ever stored or logged

### 2. Session Security
- Redis-backed sessions with 5-minute TTL
- Sessions linked to phone number + AT sessionId
- Session data cleared on logout
- Memory fallback when Redis unavailable

### 3. API Security
- JWT authentication (7-day expiry by default)
- Admin API protected by separate secret header
- Rate limiting: 100 req/15min (API), 600 req/min (USSD)
- Helmet.js security headers on all responses
- CORS restricted to configured origins

### 4. Transaction Security
- All financial operations require PIN verification
- Atomic database transactions (Prisma `$transaction`)
- Per-user daily spending limits
- Transaction fee calculation server-side only
- Unique reference IDs for every transaction
- Full audit trail in `audit_logs` table

### 5. Fraud Detection
- Large transaction flagging (configurable threshold)
- Rapid transaction rate limiting (10/hour)
- Locked account detection
- Fraud events logged to audit trail
- Admin fraud alerts endpoint

### 6. Data Protection
- No sensitive data in logs (PINs, full account numbers masked)
- Phone numbers masked in external logs
- Environment variables for all secrets
- Database credentials never in code

---

## Security Checklist for Production

### Critical (Must Do Before Launch)
- [ ] Set `JWT_SECRET` to 64+ random chars: `openssl rand -hex 64`
- [ ] Set `ADMIN_SECRET` to 32+ random chars: `openssl rand -hex 32`
- [ ] Use strong PostgreSQL password (20+ chars, symbols)
- [ ] Enable Redis password: `requirepass <strong-password>`
- [ ] Set `BCRYPT_ROUNDS=12` (or 14 for extra security)
- [ ] Restrict `CORS_ORIGINS` to your actual domain only
- [ ] Set `NODE_ENV=production`

### Network Security
- [ ] Firewall: only ports 22 (SSH), 80 (HTTP), 443 (HTTPS) open
- [ ] SSL/TLS certificate installed (Let's Encrypt / Certbot)
- [ ] Nginx configured as reverse proxy (never expose Node directly)
- [ ] Fail2Ban configured for SSH brute force protection
- [ ] UFW or iptables enabled

### Application Security
- [ ] All secrets via environment variables, never in code
- [ ] Logs do NOT contain PINs, passwords, or full card numbers
- [ ] Database connection uses SSL in production
- [ ] Redis connection uses password + TLS in production
- [ ] HTTPS-only (HSTS header enabled)
- [ ] Rate limiting tuned for your expected traffic

### Database Security
- [ ] Dedicated database user with minimal permissions
- [ ] Database not publicly accessible (localhost only or VPC)
- [ ] Regular automated backups (daily minimum)
- [ ] Encryption at rest enabled
- [ ] Connection pooling enabled (PgBouncer recommended)

### Monitoring & Incident Response
- [ ] Uptime monitoring configured
- [ ] Error alerting configured (email/Slack)
- [ ] Audit log review process in place
- [ ] Fraud alert review process in place
- [ ] Incident response plan documented

---

## Security Configuration Reference

```env
# Strong secrets
JWT_SECRET=<use: openssl rand -hex 64>
ADMIN_SECRET=<use: openssl rand -hex 32>

# PIN security
BCRYPT_ROUNDS=12
PIN_MAX_ATTEMPTS=3
PIN_LOCK_DURATION=1800    # 30 minutes

# Session
SESSION_TIMEOUT=300       # 5 minutes

# Rate limiting
RATE_LIMIT_WINDOW=900000  # 15 minutes
RATE_LIMIT_MAX=100        # per window

# Fraud detection
FRAUD_LARGE_TXN=5000000   # Flag transactions over 5M UGX

# Daily limits
DAILY_LIMIT=10000000      # 10M UGX per user per day
MAX_TRANSFER=5000000
MAX_WITHDRAWAL=2000000
```

---

## Known Limitations & Future Improvements

1. **OTP/2FA**: Currently PIN-only. Add OTP via SMS for high-value transactions
2. **KYC**: User verification field exists but KYC flow not implemented
3. **Biometrics**: Mobile app integration could add fingerprint/face auth
4. **ML Fraud**: Rule-based fraud detection; upgrade to ML model in production
5. **Encryption**: Wallet balances stored in plain decimal; consider field-level encryption
6. **HSM**: PIN hashing via software bcrypt; production should use Hardware Security Module
7. **Audit retention**: Audit logs kept indefinitely; add retention policy (e.g. 7 years)
