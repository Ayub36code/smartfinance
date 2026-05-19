# 🚀 SmartFinance Deployment Guide

## Table of Contents
- [Prerequisites](#prerequisites)
- [Local Development](#local-development)
- [Docker Production](#docker-production)
- [Manual VPS Deployment](#manual-vps-deployment)
- [Nginx Configuration](#nginx-configuration)
- [SSL with Certbot](#ssl-with-certbot)
- [PM2 Process Management](#pm2-process-management)
- [Africa's Talking Production Setup](#africas-talking-production-setup)
- [Monitoring](#monitoring)
- [Backup Strategy](#backup-strategy)

---

## Prerequisites

| Tool | Version | Purpose |
|------|---------|---------|
| Node.js | >= 18 | Runtime |
| PostgreSQL | >= 14 | Database |
| Redis | >= 6 | Cache + Sessions |
| Docker | >= 24 | Containerization |
| Nginx | latest | Reverse proxy |

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env
# Edit DATABASE_URL, AT_API_KEY, JWT_SECRET, etc.

# 3. Start DB + Redis (Docker)
docker-compose up -d postgres redis

# 4. Run migrations
npx prisma migrate dev --name init
npx prisma generate

# 5. Seed demo data
npm run prisma:seed

# 6. Start dev server (hot reload)
npm run dev

# 7. Open simulator
# Open docs/ussd-simulator.html in browser

# 8. Expose for Africa's Talking testing
npx ngrok http 3000
# Copy the https URL → set as AT callback
```

---

## Docker Production

### Full stack (recommended)

```bash
# Clone repo
git clone <repo-url> smartfinance && cd smartfinance

# Configure env
cp .env.example .env
# Edit .env — set strong secrets for production!

# Build and start
docker-compose up -d --build

# Run migrations
docker-compose exec app npx prisma migrate deploy

# Seed initial data
docker-compose exec app npm run prisma:seed

# Check status
docker-compose ps
docker-compose logs -f app
```

### Health check

```bash
curl http://localhost:3000/health
# {"status":"ok","service":"SmartFinance USSD",...}
```

### Update deployment

```bash
git pull origin main
docker-compose build app
docker-compose up -d app
docker-compose exec app npx prisma migrate deploy
```

---

## Manual VPS Deployment

### Ubuntu 22.04 server setup

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Install Redis
sudo apt install -y redis-server
sudo systemctl enable redis-server
sudo systemctl start redis-server

# Install PM2
sudo npm install -g pm2

# Create app user
sudo useradd -m -s /bin/bash smartfinance
sudo su - smartfinance
```

### Setup PostgreSQL

```bash
sudo -u postgres psql
```

```sql
CREATE DATABASE smartfinance;
CREATE USER smartfinance WITH ENCRYPTED PASSWORD 'your-strong-password';
GRANT ALL PRIVILEGES ON DATABASE smartfinance TO smartfinance;
\q
```

### Deploy application

```bash
# As smartfinance user
git clone <repo-url> ~/app && cd ~/app

npm ci --only=production

cp .env.example .env
nano .env   # Fill in production values

npx prisma migrate deploy
npx prisma generate
npm run prisma:seed
```

---

## Nginx Configuration

```bash
sudo apt install -y nginx
sudo nano /etc/nginx/sites-available/smartfinance
```

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Redirect to HTTPS
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com;

    ssl_certificate /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";

    # USSD endpoint (higher rate limit)
    location /ussd {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 30s;
        proxy_connect_timeout 5s;
    }

    # API routes
    location /api {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        client_max_body_size 10m;
    }

    location /health {
        proxy_pass http://localhost:3000;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/smartfinance /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## SSL with Certbot

```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
sudo certbot renew --dry-run   # Test auto-renewal
```

---

## PM2 Process Management

```bash
# Start with cluster mode (uses all CPU cores)
pm2 start src/server.js \
  --name smartfinance \
  --instances max \
  --exec-mode cluster \
  --max-memory-restart 500M

# Save and auto-start on reboot
pm2 save
pm2 startup
# Run the generated command as root

# Useful commands
pm2 status                    # Check all processes
pm2 logs smartfinance         # View logs
pm2 logs smartfinance --err   # Error logs only
pm2 monit                     # Interactive monitor
pm2 reload smartfinance       # Zero-downtime reload
pm2 restart smartfinance      # Full restart
pm2 stop smartfinance         # Stop
pm2 delete smartfinance       # Remove
```

### PM2 ecosystem file (optional)

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'smartfinance',
    script: 'src/server.js',
    instances: 'max',
    exec_mode: 'cluster',
    max_memory_restart: '500M',
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000,
    },
    error_file: 'logs/pm2-error.log',
    out_file: 'logs/pm2-out.log',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
  }],
};

// Start with: pm2 start ecosystem.config.js --env production
```

---

## Africa's Talking Production Setup

### 1. Upgrade from sandbox to live

- Complete AT account verification
- Add payment/credits to your AT account
- Request a USSD service code from your local telecoms regulator (or use AT's shared codes)

### 2. Configure production credentials

```env
AT_USERNAME=your-live-username
AT_API_KEY=your-live-api-key
AT_SENDER_ID=SmartFin
AT_USSD_SERVICE_CODE=*123#
```

### 3. Set callback URL in AT dashboard

```
USSD Service → Your Service → Callback URL:
https://your-domain.com/ussd
```

### 4. Test production USSD

Dial `*123#` from a real Ugandan number (or the network assigned your service code).

### 5. SMS sender ID

- Register your sender ID with AT (takes 1–3 business days)
- For sandbox, any sender ID works

---

## Monitoring

### Simple uptime monitoring

Use **UptimeRobot** (free):
- Monitor: `https://your-domain.com/health`
- Alert on: HTTP status != 200

### Application metrics endpoint

```bash
GET /health
# Returns: uptime, version, timestamp, status
```

### Log management

```bash
# View app logs
tail -f logs/app.log
tail -f logs/error.log

# PM2 logs
pm2 logs smartfinance --lines 200

# Rotate logs (add to crontab)
0 0 * * * pm2 flush smartfinance
```

### Database monitoring

```bash
# Connection count
SELECT count(*) FROM pg_stat_activity WHERE datname='smartfinance';

# Slow queries
SELECT query, calls, mean_exec_time
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;

# Table sizes
SELECT schemaname, tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename))
FROM pg_tables WHERE schemaname='public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

---

## Backup Strategy

### PostgreSQL automated backup

```bash
# Create backup script
cat > /home/smartfinance/backup.sh << 'EOF'
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR=/home/smartfinance/backups
mkdir -p $BACKUP_DIR
pg_dump -U smartfinance smartfinance | gzip > $BACKUP_DIR/smartfinance_$DATE.sql.gz
# Keep only last 7 days
find $BACKUP_DIR -name "*.sql.gz" -mtime +7 -delete
EOF

chmod +x /home/smartfinance/backup.sh

# Schedule daily backup at 2AM
(crontab -l; echo "0 2 * * * /home/smartfinance/backup.sh") | crontab -
```

### Restore from backup

```bash
gunzip -c backups/smartfinance_20240101_020000.sql.gz | psql -U smartfinance smartfinance
```

---

## Production Environment Variables

```env
NODE_ENV=production
PORT=3000

# Database (use connection pooling for production)
DATABASE_URL=postgresql://smartfinance:password@localhost:5432/smartfinance

# Redis
REDIS_URL=redis://:your-redis-password@localhost:6379

# Secrets — generate with: openssl rand -hex 64
JWT_SECRET=<64-char-random-string>
JWT_REFRESH_SECRET=<64-char-random-string>
ADMIN_SECRET=<32-char-random-string>

# Africa's Talking (production)
AT_USERNAME=your-production-username
AT_API_KEY=your-production-api-key
AT_SENDER_ID=SmartFin

# Security
BCRYPT_ROUNDS=12
PIN_MAX_ATTEMPTS=3
PIN_LOCK_DURATION=1800
SESSION_TIMEOUT=300
RATE_LIMIT_MAX=100

# CORS (your actual domain)
CORS_ORIGINS=https://your-domain.com,https://admin.your-domain.com

# Limits
DAILY_LIMIT=10000000
MAX_TRANSFER=5000000
MAX_WITHDRAWAL=2000000
```

---

## Production Checklist

- [ ] Strong `JWT_SECRET` (64+ chars, random)
- [ ] Strong `ADMIN_SECRET`
- [ ] Strong database password
- [ ] Redis password enabled
- [ ] SSL certificate installed
- [ ] Firewall: only ports 22, 80, 443 open
- [ ] `NODE_ENV=production`
- [ ] Log rotation configured
- [ ] Automated DB backups
- [ ] Health monitoring enabled
- [ ] AT production credentials set
- [ ] CORS restricted to your domain
- [ ] PM2 startup script installed
- [ ] Prisma migrations deployed
- [ ] Initial seed data loaded
