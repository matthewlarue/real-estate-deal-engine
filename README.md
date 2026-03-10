# Real Estate Deal Flow Engine 🏠

Automated deal sourcing and analysis for Colorado Springs market.

## What It Does

1. **Scrapes listings** from Zillow, Realtor.com on a schedule
2. **Runs investment analysis** (BRRRR, cash flow, CoC, cap rate)
3. **Scores deals** against Boss's criteria
4. **Creates deal entries** in Mission Control automatically
5. **Notifies** of hot leads (high score, meets criteria)

## Deal Criteria

- **Price range:** $200K - $400K
- **Min cash flow:** $200/mo
- **Min CoC return:** 8%
- **Location:** Colorado Springs metro (Powers, Security, Widefield, North End)

## Architecture

```
lib/
├── scrapers/
│   ├── zillow.ts      # Zillow listing fetcher
│   ├── realtor.ts    # Realtor.com fetcher
│   └── craigslist.ts # Craigslist (if JS allowlisted)
├── analysis/
│   ├── analyzer.ts   # Run numbers on each deal
│   └── scorer.ts    # Score against criteria
├── processors/
│   └── deal-processor.ts  # Create/update Mission Control deals
└── cron/
    └── scrape-scheduler.ts  # Scheduled job runner
```

## API Endpoints

- `POST /api/deals/scrape` - Trigger manual scrape
- `GET /api/deals` - List analyzed deals
- `POST /api/deals/analyze/[id]` - Re-analyze specific deal

## Cron Schedule

- **Every 6 hours:** Full market scrape
- **Every hour:** Check for price drops on watched properties

## Scoring Matrix

| Criteria | Weight |
|----------|--------|
| Price in buy-box | 30% |
| Cash flow ≥ $300/mo | 25% |
| CoC ≥ 10% | 20% |
| Location (good neighborhoods) | 15% |
| Condition (livable) | 10% |

Score ≥ 7/10 = Hot Lead 🔥

## Environment

```bash
# Zillow/Realtor API keys (if available)
ZILLOW_API_KEY=
REALTOR_API_KEY=

# RapidAPI key (for US Real Estate Listings API)
# Sign up at https://rapidapi.com/apimaker/api/us-real-estate-listings
RAPIDAPI_KEY=

# Notification webhook
SLACK_WEBHOOK_URL=
TELEGRAM_WEBHOOK_URL=
```

## Usage

```bash
# Set API keys
export RAPIDAPI_KEY="your-rapidapi-key"

# Run scrape with API (recommended - bypasses anti-bot)
curl -X POST "https://mission-control-phi-jade.vercel.app/api/deals/scrape?provider=rapidapi"

# Run scrape with web scraping (fallback)
curl -X POST "https://mission-control-phi-jade.vercel.app/api/deals/scrape?provider=scrape"

# View deals
curl https://mission-control-phi-jade.vercel.app/api/deals
```

## Notes

- Uses Playwright for JS-rendered sites (Zillow)
- Falls back to web scraping for others
- Stores last scrape timestamp to detect new/price-changed listings
- Deduplicates by address
