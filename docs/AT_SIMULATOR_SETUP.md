# Africa's Talking USSD Simulator Setup

## 1. Create Account

1. Go to [account.africastalking.com/auth/register](https://account.africastalking.com/auth/register)
2. Register with your email
3. Verify your email
4. You'll land in the **Sandbox** environment automatically

---

## 2. Get Sandbox Credentials

1. In the AT dashboard, click your username → **Settings → API Key**
2. Copy your API Key
3. Your username is shown at the top of the dashboard

Update your `.env`:
```env
AT_USERNAME=sandbox
AT_API_KEY=<your-api-key-here>
```

---

## 3. Configure USSD Service (Sandbox)

1. In AT dashboard → **USSD → Create Channel**
2. Fill in:
   - **Service Code**: `*384*something#` (AT assigns sandbox codes)  
     *(You can use any code like `*384*2024#` for testing)*
   - **Callback URL**: Your ngrok or server URL + `/ussd`

---

## 4. Expose Local Server

### Option A: ngrok (recommended for development)

```bash
# Install ngrok: https://ngrok.com/download

# Expose port 3000
ngrok http 3000

# Output example:
# Forwarding  https://abc123.ngrok-free.app → localhost:3000
```

Set your AT callback URL to: `https://abc123.ngrok-free.app/ussd`

### Option B: LocalTunnel

```bash
npx localtunnel --port 3000
```

### Option C: Deploy to server (Render, Railway, Heroku)

Easier for persistent testing:
```bash
# Railway
npm install -g @railway/cli
railway login
railway up
```

---

## 5. Test in AT Simulator

1. AT Dashboard → **USSD → Simulator**
2. Enter:
   - **Phone Number**: `+256700000000` (or any Uganda number)
   - **USSD Code**: Your assigned sandbox code (e.g. `*384*2024#`)
3. Click **Send**

You should see:
```
🏦 Welcome to SmartFinance
Your Trusted Financial Partner
─────────────────
1. Register
2. Login
3. Financial Services
0. Exit
```

---

## 6. Test with Browser Simulator (No Server Needed)

Open `docs/ussd-simulator.html` in any browser.

Features:
- Full USSD simulation without any server
- 3 pre-loaded test accounts
- Real-time session state viewer
- Quick scenario buttons (login, send money, loans, etc.)
- Flow log viewer
- Phone keypad interface

---

## 7. Test with curl

```bash
# Start session (main menu)
curl -s -X POST http://localhost:3000/ussd \
  -d "sessionId=test-$(date +%s)&phoneNumber=+256700000000&text=&serviceCode=*123%23&networkCode=63902"

# Login (option 2 = login, then PIN)
SESSION="sess-$(date +%s)"
curl -s -X POST http://localhost:3000/ussd \
  -d "sessionId=$SESSION&phoneNumber=+256700000000&text=2&serviceCode=*123%23&networkCode=63902"

curl -s -X POST http://localhost:3000/ussd \
  -d "sessionId=$SESSION&phoneNumber=+256700000000&text=2*1234&serviceCode=*123%23&networkCode=63902"
```

---

## 8. Import Postman Collection

1. Open Postman
2. **Import** → `docs/SmartFinance.postman_collection.json`
3. Set collection variable `baseUrl` to your server URL
4. Run **Login** request first to auto-populate `token`
5. Test all endpoints

---

## 9. Production Checklist

- [ ] Upgrade AT account from Sandbox to Live
- [ ] Apply for USSD service code with local telecom regulator  
  *(In Uganda: Uganda Communications Commission — UCC)*
- [ ] Submit business registration documents to AT
- [ ] Add production API key to server `.env`
- [ ] Set `AT_USERNAME=<your-live-username>`
- [ ] Configure callback URL to your production server
- [ ] Register SMS sender ID (e.g. "SmartFin") with AT
- [ ] Test with real Uganda numbers on Airtel/MTN

---

## 10. USSD Protocol Notes

| Response Type | Format | Behavior |
|--------------|--------|----------|
| Continue | `CON <text>` | Keeps session open, shows input box |
| End | `END <text>` | Terminates session, shows text only |

**Session timeout**: 5 minutes (configurable via `SESSION_TIMEOUT` env var)

**Max text length**: Keep USSD menus under 182 characters per screen for all networks.

**Input chain**: When user navigates `1 → 3 → 5000`, AT sends text as `1*3*5000`

---

## 11. Network Codes (Uganda)

| Network | Code |
|---------|------|
| Airtel Uganda | 63902 |
| MTN Uganda | 63150 |
| Africell | 63510 |
| Uganda Telecom | 63001 |
