import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/market-data.js";

test("Cloudflare Pages route delegates GET requests to the shared market-data handler", async () => {
  const request = new Request("https://example.pages.dev/api/market-data?symbol=BAD&interval=1m");
  const response = await onRequest({ request });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).ok, false);
});

test("Cloudflare Pages route preserves CORS preflight", async () => {
  const request = new Request("https://example.pages.dev/api/market-data", { method: "OPTIONS" });
  const response = await onRequest({ request });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
});
