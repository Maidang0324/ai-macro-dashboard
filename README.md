# AI Macro Dashboard

Local web dashboard for AI growth-stock macro conditions.

## Run

```bash
cd /Users/jiaminglyu/Documents/Codex/2026-06-06/new-chat/outputs/ai-macro-dashboard
cp .env.example .env
npm start
```

Open:

```text
http://localhost:4173
```

## API Keys

The backend proxy reads keys from `.env`, so keys are not exposed in the browser.

- `FRED_API_KEY`: recommended. Used for core PCE, 10Y Treasury yield, Fed funds rate, and PAYEMS payrolls.
- `BLS_API_KEY`: optional. Used for nonfarm payrolls. BLS can often work without a key.
- `BEA_API_KEY`: optional. Used for core PCE from BEA NIPA data.
- `TRADING_ECONOMICS_KEY`: optional. Used for market expectations from the economic calendar. If empty, the server tries `guest:guest`.
- `FINNHUB_API_KEY`: optional fallback for market expectations from an economic calendar.

## Endpoints

- `/api/health`: local server health check.
- `/api/dashboard`: merged dashboard payload with actual values, expectations, provider status, and FOMC events.

## Notes

Actual data and expectation data update on different clocks. Treasury yield can update frequently; PCE and payrolls are monthly; Fed rate changes only after FOMC decisions. If an external provider fails, the dashboard keeps rendering fallback data and shows the provider failure in the status list.
