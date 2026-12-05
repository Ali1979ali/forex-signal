export default async (request) => {
  const cors = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "public, max-age=15, s-maxage=15"
  };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "GET") return Response.json({ ok: false, error: "Method not allowed" }, { status: 405, headers: cors });

  const url = new URL(request.url);
  const symbol = url.searchParams.get("symbol") || "EURUSD=X";
  const interval = url.searchParams.get("interval") || "1m";
  const allowedSymbols = new Set(["EURUSD=X", "GBPUSD=X", "JPY=X", "AUDUSD=X", "CHF=X"]);
  const allowedIntervals = new Set(["1m", "5m", "15m"]);
  if (!allowedSymbols.has(symbol) || !allowedIntervals.has(interval)) {
    return Response.json({ ok: false, error: "Unsupported market symbol or interval" }, { status: 400, headers: cors });
  }

  const range = interval === "1m" ? "1d" : "5d";
  const endpoint = new URL("https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(symbol));
  endpoint.searchParams.set("range", range);
  endpoint.searchParams.set("interval", interval);
  endpoint.searchParams.set("includePrePost", "false");
  endpoint.searchParams.set("events", "div,splits");

  try {
    const upstream = await fetch(endpoint, {
      headers: {
        "Accept": "application/json",
        "User-Agent": "Mozilla/5.0 SMART-POCKET-AI/1.0"
      },
      signal: AbortSignal.timeout(9000)
    });
    if (!upstream.ok) {
      return Response.json({ ok: false, error: "مزود بيانات السوق رفض الطلب مؤقتاً (" + upstream.status + ")." }, { status: 502, headers: cors });
    }
    const body = await upstream.json();
    const result = body?.chart?.result?.[0];
    if (body?.chart?.error || !result?.timestamp?.length) {
      return Response.json({ ok: false, error: "لم تصل شموع لهذا الزوج والإطار الزمني من مزود البيانات." }, { status: 502, headers: cors });
    }
    const quote = result.indicators?.quote?.[0];
    if (!quote) return Response.json({ ok: false, error: "استجابة مزود الأسعار غير مكتملة." }, { status: 502, headers: cors });

    const candles = result.timestamp.map((time, i) => ({
      time: time * 1000,
      open: quote.open?.[i] ?? null,
      high: quote.high?.[i] ?? null,
      low: quote.low?.[i] ?? null,
      close: quote.close?.[i] ?? null,
      volume: quote.volume?.[i] ?? null
    })).filter(c => [c.open, c.high, c.low, c.close].every(v => Number.isFinite(v) && v > 0));

    if (candles.length < 30) {
      return Response.json({ ok: false, error: "عدد الشموع المتاحة أقل من المطلوب للتحليل." }, { status: 502, headers: cors });
    }
    return Response.json({
      ok: true,
      symbol,
      interval,
      currency: result.meta?.currency || null,
      exchangeTimezone: result.meta?.exchangeTimezoneName || null,
      delayed: true,
      fetchedAt: Date.now(),
      candles
    }, { status: 200, headers: cors });
  } catch (error) {
    return Response.json({
      ok: false,
      error: error?.name === "TimeoutError"
        ? "انتهت مهلة الاتصال بمزود الأسعار."
        : "تعذر الوصول إلى مزود بيانات السوق حالياً."
    }, { status: 502, headers: cors });
  }
};
