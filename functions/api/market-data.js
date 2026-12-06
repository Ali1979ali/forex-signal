import { handleMarketData } from "../../netlify/functions/market-data.mjs";

// Cloudflare Pages Function route: /api/market-data
// Reuse the same validated market-data handler used by the Netlify deployment.
export async function onRequest(context) {
  return handleMarketData(context.request);
}
