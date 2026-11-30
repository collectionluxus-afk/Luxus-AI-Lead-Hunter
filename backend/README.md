# Luxus Lead Hunter API

Node 20+ API for public-web buyer discovery. It uses Brave Search for web results and optionally OpenAI Responses API for relevance classification.

## Local setup

```bash
cd backend
npm install
cp .env.example .env
# Add BRAVE_SEARCH_API_KEY. OPENAI_API_KEY is optional.
npm run dev
```

Health: `GET /api/health`

Discovery: `POST /api/discover`

```json
{
  "product": "custom jute bags",
  "market": "India",
  "buyerTypes": "bag wholesalers, corporate gifting companies, promotional merchandise suppliers, distributors, retailers, importers, institutional buyers",
  "limit": 10
}
```

## Required secrets
- `BRAVE_SEARCH_API_KEY`: required for live search.
- `OPENAI_API_KEY`: optional; enables AI classification. Without it, results remain raw public search results.
- `OPENAI_MODEL`: optional model override.

Set these in your hosting provider's secret/environment settings. Never put secrets in frontend code or commit a real `.env` file.

## Deployment
Deploy this folder as a Node web service with Node 20+. Set `APP_ORIGIN` to the exact deployed frontend origin and configure the provider keys as secrets. Expose port 8787 (or use the host-provided `PORT`).

## Safety and limitations
- Uses search-result metadata from a public search API; it does not crawl login-protected pages, bypass access controls, or scrape personal profiles.
- No email/phone is inferred or fabricated. Search results are marked unverified.
- This starter does not send emails, WhatsApp messages, or make calls.
- Add authentication, persistent storage, and stricter per-user quotas before production use.
