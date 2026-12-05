const ALLOWED_SYMBOLS = new Set(["EURUSD=X", "GBPUSD=X", "JPY=X", "AUDUSD=X", "CHF=X"]);
const ALLOWED_INTERVALS = new Set(["1m", "5m", "15m"]);
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store"
};

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", ...extraHeaders }
  });
}

export async function handleMarketData(request, fetcher = fetch) {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "GET") return json({ ok: false, error: "Method not allowed" }, 405, { Allow: "GET, OPTIONS" });

  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol") || "EURUSD=X";
  const interval = url.searchParams.get("interval") || "1m";
  if (!ALLOWED_SYMBOLS.has(symbol) || !ALLOWED_INTERVALS.has(interval)) {
    return json({ ok: false, error: "Unsupported market symbol or interval" }, 400);
  }

  const endpoint = new URL("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(symbol));
  endpoint.searchParams.set("range", interval === "1m" ? "1d" : "5d");
  endpoint.searchParams.set("interval", interval);
  endpoint.searchParams.set("includePrePost", "false");
  endpoint.searchParams.set("events", "div,splits");

  let upstream;
  try {
    upstream = await fetcher(endpoint, {
      headers: { Accept: "application/json", "User-Agent": "Mozilla/5.0 (compatible; SMART-POCKET-AI/1.1)" },
      signal: AbortSignal.timeout(10000)
    });
  } catch (error) {
    const timeout = error?.name === "TimeoutError" || error?.name === "AbortError";
    return json({ ok: false, error: timeout ? "انتهت مهلة الاتصال بمزود الأسعار." : "تعذر الوصول إلى مزود بيانات السوق حالياً." }, 502);
  }

  if (!upstream.ok) {
    return json({ ok: false, error: "مزود بيانات السوق رفض الطلب مؤقتاً (" + upstream.status + ")." }, 502);
  }

  let body;
  try {
    body = await upstream.json();
  } catch {
    return json({ ok: false, error: "استجابة مزود الأسعار ليست JSON صالحاً." }, 502);
  }

  const result = body?.chart?.result?.[0];
  const quote = result?.indicators?.quote?.[0];
  if (body?.chart?.error || !Array.isArray(result?.timestamp) || !quote) {
    return json({ ok: false, error: "لم تصل شموع صالحة لهذا الزوج والإطار الزمني." }, 502);
  }

  const candles = result.timestamp.map((time, i) => ({
    time: Number(time) * 1000,
    open: quote.open?.[i] ?? null,
    high: quote.high?.[i] ?? null,
    low: quote.low?.[i] ?? null,
    close: quote.close?.[i] ?? null,
    volume: quote.volume?.[i] ?? null
  })).filter(c => Number.isFinite(c.time) &&
    [c.open, c.high, c.low, c.close].every(v => Number.isFinite(v) && v > 0) &&
    c.high >= Math.max(c.open, c.close) &&
    c.low <= Math.min(c.open, c.close) &&
    c.high >= c.low
  ).sort((a, b) => a.time - b.time);

  const uniqueCandles = candles.filter((c, i) => i === 0 || c.time > candles[i - 1].time);
  if (uniqueCandles.length < 30) {
    return json({ ok: false, error: "عدد الشموع الصالحة أقل من 30؛ أوقفت التحليل بدلاً من إصدار إشارة ناقصة." }, 502);
  }

  return json({
    ok: true,
    symbol,
    interval,
    currency: result.meta?.currency || null,
    exchangeTimezone: result.meta?.exchangeTimezoneName || null,
    delayed: true,
    fetchedAt: Date.now(),
    candles: uniqueCandles
  }, 200, { "Cache-Control": "public, max-age=10, s-maxage=10" });
}

export default async function handler(request) {
  return handleMarketData(request);
}
