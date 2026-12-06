import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { handleMarketData } from "./netlify/functions/market-data.mjs";

const ROOT = resolve(fileURLToPath(new URL(".", import.meta.url)));
const HOST = process.env.HOST || "0.0.0.0";
const PORT = Number(process.env.PORT || 8788);
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { "X-Content-Type-Options": "nosniff", ...headers });
  res.end(body);
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

    if (url.pathname === "/health") {
      return send(res, 200, JSON.stringify({ ok: true, app: "SMART POCKET AI" }), {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
    }

    if (url.pathname === "/api/capabilities") {
      return send(res, 200, JSON.stringify({
        ok: true,
        app: "SMART POCKET AI",
        forex: {
          provider: "Yahoo Finance chart endpoint",
          delayed: true,
          symbols: ["EUR/USD", "GBP/USD", "USD/JPY", "AUD/USD", "USD/CHF"],
          intervals: ["1m", "5m", "15m"]
        },
        otc: { available: false, reason: "No verified OTC market-data provider is configured." },
        pocketOption: { connected: false, officialApi: false },
        autoTrading: false
      }), {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      });
    }

    if (url.pathname === "/api/market-data") {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (Array.isArray(value)) headers.set(key, value.join(", "));
        else if (value !== undefined) headers.set(key, value);
      }
      const upstreamRequest = new Request(url, { method: req.method, headers });
      const response = await handleMarketData(upstreamRequest);
      const responseHeaders = Object.fromEntries(response.headers.entries());
      res.writeHead(response.status, responseHeaders);
      if (req.method === "HEAD") return res.end();
      return res.end(Buffer.from(await response.arrayBuffer()));
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      return send(res, 405, "Method Not Allowed", { Allow: "GET, HEAD" });
    }

    let pathname;
    try { pathname = decodeURIComponent(url.pathname); }
    catch { return send(res, 400, "Bad Request"); }
    if (pathname === "/") pathname = "/index.html";

    const filePath = resolve(ROOT, "." + pathname);
    if (filePath !== ROOT && !filePath.startsWith(ROOT + sep)) {
      return send(res, 403, "Forbidden");
    }

    const info = await stat(filePath).catch(() => null);
    if (!info?.isFile()) return send(res, 404, "Not Found");

    const content = await readFile(filePath);
    return send(res, 200, req.method === "HEAD" ? "" : content, {
      "Content-Type": TYPES[extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": pathname === "/index.html" ? "no-store" : "public, max-age=300"
    });
  } catch (error) {
    console.error("Local server error:", error);
    if (!res.headersSent) send(res, 500, "Internal Server Error");
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`SMART POCKET AI ready at http://127.0.0.1:${PORT}`);
  console.log(`Health check: http://127.0.0.1:${PORT}/health`);
});
