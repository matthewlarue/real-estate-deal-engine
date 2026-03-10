# Real Estate API Options Research

## Summary
Mission Control API is down (500 error), so doing proactive research on real estate listing APIs for deal sourcing integration.

## Free/Low-Cost Options (2026)

### 1. RentCast API
- **Free tier:** 50 API calls/month
- **Coverage:** 140M+ properties, nationwide US
- **Data:** Listings, property attributes, market data
- **Best for:** Property data enrichment, valuations
- **Signup:** https://app.rentcast.io/app/api
- **Docs:** https://developers.rentcast.io

### 2. RapidAPI - US Real Estate Listings
- Already referenced in deal-engine README
- **Cost:** Free tier available, paid plans from $19/mo
- **Coverage:** MLS-listed properties
- **API:** https://rapidapi.com/apimaker/api/us-real-estate-listings

### 3. Attom Data
- **Best for:** Demographic enrichment, risk analysis
- **Free tier:** Limited sandbox access
- **Data:** Income, population, housing characteristics

### 4. Homesage
- **Free sandbox:** Property database access
- **Best for:** Prototyping and testing

### 5. APISCRAPY (mentioned but less reliable)
- Free tier available but older data

## Recommendation

For Boss's use case (Colorado Springs deal sourcing):

1. **Start with RentCast** - Free tier + comprehensive coverage
2. **Fallback to RapidAPI** - Already in the architecture
3. **Consider paid tier** if deal flow justifies $19-50/mo

## Next Steps (re-016)

- [ ] Sign up for RentCast free tier
- [ ] Get API key
- [ ] Add to real-estate-deal-engine .env
- [ ] Test endpoint: fetch Colorado Springs listings
- [ ] Integrate into deal-processor.ts

---

*Research completed: 2026-03-09 4:05 PM*
