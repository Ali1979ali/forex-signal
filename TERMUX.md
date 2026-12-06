# SMART POCKET AI — Termux

## Start the app

Requirements: Termux with Node.js 20 or newer. From the project directory run:

```sh
npm start
```

Open `http://127.0.0.1:8788` in the phone browser. Keep the Termux session running while using the app.

The included local server serves the PWA and its `/api/market-data` endpoint, reusing the same validated market-data handler used by the hosted version. It does not require Netlify CLI.

## Check that the server is running

Open `http://127.0.0.1:8788/health`. The expected response is JSON containing `"ok": true`.

## Tests

```sh
npm test
```

Tests validate the market-data handler with simulated provider responses. They do not guarantee that Yahoo Finance is reachable from every network or that quotes are real-time.

## Notes

- Node.js 20+ is required.
- The app never logs in to Pocket Option and does not place trades.
- The public Yahoo Finance endpoint may delay, throttle, or block requests. If it does, the app must display WAIT rather than fabricate a signal.
- Signals are experimental and are not a promise of profit or accuracy.
- To change the port: `PORT=9000 npm start`.
