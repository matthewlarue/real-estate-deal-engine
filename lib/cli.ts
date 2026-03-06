/**
 * CLI for running deal scraper manually
 */

import { scrapeAllListings, Listing } from './lib/scrapers';
import { analyzeListings, formatAnalysis, DealAnalysis } from './lib/analysis';
import { saveDealsToMissionControl, getExistingDeals, deduplicateDeals, notifyNewDeals } from './lib/mission-control';

async function main() {
  const args = process.argv.slice(2);
  const mode = args[0] || 'full';
  
  console.log(`[DealEngine] Running in ${mode} mode...\n`);
  
  if (mode === 'scrape' || mode === 'full') {
    console.log('[DealEngine] Step 1: Scraping listings...');
    const listings = await scrapeAllListings({
      minPrice: 200000,
      maxPrice: 400000,
      minBeds: 3,
    });
    console.log(`[DealEngine] Found ${listings.length} listings\n`);
    
    if (listings.length === 0) {
      console.log('[DealEngine] No listings found. Exiting.');
      return;
    }
    
    if (mode === 'scrape') {
      console.log('[DealEngine] Listings:');
      listings.forEach(l => console.log(`  - ${l.address}: $${l.price.toLocaleString()}`));
      return;
    }
    
    console.log('[DealEngine] Step 2: Analyzing deals...');
    const analyses = analyzeListings(listings);
    
    // Show top 5
    console.log('\n[DealEngine] Top deals:');
    analyses.slice(0, 5).forEach(a => {
      console.log(formatAnalysis(a));
      console.log('---');
    });
    
    console.log('\n[DealEngine] Step 3: Saving to Mission Control...');
    const existingDeals = await getExistingDeals();
    console.log(`[DealEngine] Existing deals: ${existingDeals.length}`);
    
    const newDeals = deduplicateDeals(analyses, existingDeals);
    console.log(`[DealEngine] New deals to save: ${newDeals.length}`);
    
    if (newDeals.length > 0) {
      const saved = await saveDealsToMissionControl(newDeals);
      console.log(`[DealEngine] Saved ${saved.length} deals`);
      
      // Notify of hot deals
      await notifyNewDeals(newDeals);
    }
    
    console.log('\n[DealEngine] Complete!');
  }
}

main().catch(console.error);
