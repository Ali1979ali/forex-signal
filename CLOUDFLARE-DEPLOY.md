# SMART POCKET AI — Cloudflare Pages deployment

This migration keeps the existing Netlify function as the shared, tested market-data implementation and exposes it through a Cloudflare Pages Function at `/api/market-data`.

## Cloudflare project settings

1. Sign in to Cloudflare and open **Workers & Pages**.
2. Create an application and choose **Pages** / **Import an existing Git repository**.
3. Connect GitHub and select `Ali1979ali/forex-signal`.
4. Set production branch to `cloudflare-migration` for the initial verification deployment.
5. Set the build command to **None** (no build step is required).
6. Set the build output directory to `.`.
7. Save and deploy.

The Pages Function is in `functions/api/market-data.js`, so Cloudflare routes `/api/market-data` to it. It reuses the existing market-data validation, symbol allowlist, timeout, and error handling.

## Verification

After deployment, open:

```
https://YOUR-PROJECT.pages.dev/api/market-data?symbol=EURUSD%3DX&interval=1m
```

A successful response is JSON with `ok: true` and a `candles` array. An HTTP 502 means the upstream Yahoo Finance feed is unavailable or rejected the request; it does not mean the Pages deployment failed.

When the preview works, change the production branch to `main` or merge `cloudflare-migration` into `main`. Do not delete the Netlify files until the Cloudflare deployment has been verified.

## Free-tier notes

Cloudflare documents 100,000 Workers requests per day on the Free plan, shared by Pages Functions and Workers. Static asset requests are free. Usage limits and plan terms can change; check the current Cloudflare dashboard before relying on the free tier.
