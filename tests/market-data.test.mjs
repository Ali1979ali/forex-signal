import test from "node:test";
import assert from "node:assert/strict";
import { handleMarketData } from "../netlify/functions/market-data.mjs";

const makeRequest = (path = "?symbol=EURUSD%3DX&interval=1m", method = "GET") =>
  new Request("https://example.net/.netlify/functions/market-data" + path, { method });

function yahooResponse(count = 35) {
  const timestamp = Array.from({ length: count }, (_, i) => 1_700_000_000 + i * 60);
  const open = timestamp.map((_, i) => 1.08 + i * 0.00001);
  return {
    chart: {
      result: [{
        timestamp,
        meta: { currency: "USD", exchangeTimezoneName: "UTC" },
        indicators: { quote: [{ open, high: open.map(x => x + 0.0002), low: open.map(x => x - 0.0002), close: open.map(x => x + 0.0001), volume: open.map(() => 10) }] }
      }],
      error: null
    }
  };
}

test("rejects unsupported symbols before calling provider", async () => {
  let called = false;
  const response = await handleMarketData(makeRequest("?symbol=BAD&interval=1m"), async () => { called = true; });
  assert.equal(response.status, 400);
  assert.equal(called, false);
});

test("supports CORS preflight", async () => {
  const response = await handleMarketData(makeRequest("", "OPTIONS"));
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"), "*");
});

test("rejects non-GET requests", async () => {
  const response = await handleMarketData(makeRequest("", "POST"));
  assert.equal(response.status, 405);
});

test("returns validated, ordered OHLC candles", async () => {
  const response = await handleMarketData(makeRequest(), async () => Response.json(yahooResponse()));
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.candles.length, 35);
  assert.ok(data.candles[0].time < data.candles.at(-1).time);
});

test("rejects fewer than 30 valid candles", async () => {
  const response = await handleMarketData(makeRequest(), async () => Response.json(yahooResponse(20)));
  assert.equal(response.status, 502);
  assert.equal((await response.json()).ok, false);
});

test("rejects malformed upstream responses", async () => {
  const response = await handleMarketData(makeRequest(), async () => Response.json({ chart: { result: null } }));
  assert.equal(response.status, 502);
});

test("maps upstream HTTP errors to a safe response", async () => {
  const response = await handleMarketData(makeRequest(), async () => new Response("blocked", { status: 429 }));
  assert.equal(response.status, 502);
  assert.match((await response.json()).error, /429/);
});


test("does not expose OTC symbols as ordinary forex data", async () => {
  let called = false;
  const response = await handleMarketData(makeRequest("?symbol=EURUSD-OTC&interval=1m"), async () => { called = true; });
  assert.equal(response.status, 400);
  assert.equal(called, false);
});
