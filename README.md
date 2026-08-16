# Week 9, Day 1 — Daraja OAuth & Setup

Reusable M-Pesa (Daraja) OAuth module with token caching, environment validation, timestamp/password helpers, and a small Express API to exercise them.

## Setup

```bash
npm install
cp .env.example .env
```

Edit `.env` and replace the placeholders with your **Safaricom Daraja sandbox** consumer key and secret:

```bash
MPESA_CONSUMER_KEY=your_consumer_key_here
MPESA_CONSUMER_SECRET=your_consumer_secret_here
MPESA_SHORTCODE=174379
MPESA_PASSKEY=bfb279f9aa9bdbcf158e97dd71a467cd2e0c893059b10f78e6b72ada1ed2c919
MPESA_ENV=sandbox
PORT=3000
```

Start the server:

```bash
npm run dev
# or
npm start
```

Run Task 3 unit tests:

```bash
npm test
```

## Project Structure

```
week-9-day-1-assignment/
├── mpesa.js         # OAuth, config, timestamp, password, health check
├── server.js        # Express endpoints
├── test.js          # Task 3 unit tests
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Local config health (env + shortcode) |
| `GET` | `/api/mpesa/token` | OAuth token (cached after first fetch) |
| `GET` | `/api/mpesa/test-password` | Timestamp + password + unit tests |
| `GET` | `/api/mpesa/health` | Bonus: live Daraja connectivity check |

## Curl Commands & Sample Responses

### Health (config)

```bash
curl -s http://localhost:3000/api/health | jq
```

Sample:

```json
{
  "status": "ok",
  "mpesa_configured": true,
  "environment": "sandbox",
  "shortcode": "174379"
}
```

### OAuth token (first call — network)

```bash
curl -s http://localhost:3000/api/mpesa/token | jq
```

Sample:

```json
{
  "success": true,
  "token_preview": "YkxPelJxcGlVdE01TW...",
  "fetch_time_ms": 312,
  "message": "Token fetched from Daraja (network request)"
}
```

### OAuth token (second call — cache)

```bash
curl -s http://localhost:3000/api/mpesa/token | jq
```

Sample:

```json
{
  "success": true,
  "token_preview": "YkxPelJxcGlVdE01TW...",
  "fetch_time_ms": 1,
  "message": "Token returned from cache (fast)"
}
```

### Timestamp & password tests

```bash
curl -s http://localhost:3000/api/mpesa/test-password | jq
```

Sample:

```json
{
  "timestamp": "20260813001234",
  "password_preview": "MTc0Mzc5YmZiMjc5Zjlh...",
  "password_length": 112,
  "tests_passed": true
}
```

### Bonus: Daraja API health

```bash
curl -s http://localhost:3000/api/mpesa/health | jq
```

Sample (reachable):

```json
{
  "reachable": true,
  "response_time_ms": 245,
  "token_valid": true
}
```

Sample (unreachable):

```json
{
  "reachable": false,
  "response_time_ms": null,
  "error": "Daraja OAuth network failure: ..."
}
```

## Notes

- Credentials live only in `.env` (gitignored). Never commit consumer keys or secrets.
- Token cache lives in module memory and refreshes before the last 60 seconds of `expires_in`.
- `MPESA_ENV=production` uses `https://api.safaricom.co.ke` and prints a console warning.
