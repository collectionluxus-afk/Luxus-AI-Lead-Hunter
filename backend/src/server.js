import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import { discoverBuyers } from "./services/discovery.js";

const app = express();
const port = Number(process.env.PORT || 8787);
const allowedOrigin = process.env.APP_ORIGIN || "http://localhost:8080";
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: allowedOrigin }));
app.use(express.json({ limit: "32kb" }));

const buckets = new Map();
function rateLimit(req, res, next) {
  const key = req.ip || "unknown";
  const now = Date.now();
  const bucket = buckets.get(key) || { count: 0, reset: now + 60_000 };
  if (now > bucket.reset) { bucket.count = 0; bucket.reset = now + 60_000; }
  bucket.count += 1;
  buckets.set(key, bucket);
  res.setHeader("RateLimit-Limit", "20");
  res.setHeader("RateLimit-Remaining", String(Math.max(0, 20 - bucket.count)));
  if (bucket.count > 20) return res.status(429).json({ error: "Too many requests. Try again in a minute." });
  next();
}
app.get("/api/health", (_req, res) => res.json({ ok: true, service: "luxus-lead-hunter-api", version: "0.1.0" }));
app.post("/api/discover", rateLimit, async (req, res) => {
  const product = String(req.body?.product || "").trim().slice(0, 120);
  const market = String(req.body?.market || "").trim().slice(0, 120);
  const buyerTypes = String(req.body?.buyerTypes || "wholesalers, distributors, retailers, importers").trim().slice(0, 180);
  const limit = Math.min(20, Math.max(5, Number(req.body?.limit) || 10));
  if (product.length < 2 || market.length < 2) {
    return res.status(400).json({ error: "Enter a product and target market (city, state or country)." });
  }
  try {
    const result = await discoverBuyers({ product, market, buyerTypes, limit });
    res.json(result);
  } catch (error) {
    console.error("Discovery failed:", error.message);
    res.status(502).json({ error: error.publicMessage || "Buyer discovery failed. Check provider configuration and try again." });
  }
});
app.use((err, _req, res, _next) => {
  console.error(err.message);
  res.status(400).json({ error: "Invalid request." });
});
app.listen(port, "0.0.0.0", () => console.log(`Luxus Lead Hunter API listening on :${port}`));
