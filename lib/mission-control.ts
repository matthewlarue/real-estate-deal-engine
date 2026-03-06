/**
 * Mission Control Integration
 * Creates deal entries from analyzed properties
 */

import { DealAnalysis } from './analysis';

const MISSION_CONTROL_API = process.env.MISSION_CONTROL_URL || 'https://mission-control-phi-jade.vercel.app';
const API_KEY = process.env.MISSION_CONTROL_API_KEY;

export interface DealRecord {
  id?: string;
  address: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  source: string;
  url: string;
  score: number;
  meetsCriteria: boolean;
  monthlyCashFlow: number;
  cashOnCashReturn: number;
  capRate: number;
  totalCashNeeded: number;
  notes: string;
  issues: string;
  highlights: string;
  createdAt?: string;
}

// Save deal to Mission Control as a Note
export async function saveDealToMissionControl(analysis: DealAnalysis): Promise<DealRecord | null> {
  const { listing, monthlyCashFlow, cashOnCashReturn, capRate, 
           totalCashNeeded, score, meetsCriteria, issues, highlights } = analysis;
  
  // Build note content
  const noteContent = buildDealNote(analysis);
  
  try {
    // Use Mission Control notes API
    const response = await fetch(`${MISSION_CONTROL_API}/api/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(API_KEY ? { 'x-cron-api-key': API_KEY } : {}),
      },
      body: JSON.stringify({
        title: `🏠 ${listing.address} - $${listing.price.toLocaleString()}`,
        content: noteContent,
        tags: [
          'deal', 
          listing.source,
          meetsCriteria ? 'hot-lead' : 'cold',
          score >= 7 ? 'high-score' : '',
        ].filter(Boolean),
        type: 'deal',
        metadata: {
          address: listing.address,
          price: listing.price,
          beds: listing.beds,
          baths: listing.baths,
          sqft: listing.sqft,
          source: listing.source,
          url: listing.url,
          score,
          meetsCriteria,
          monthlyCashFlow,
          cashOnCashReturn,
          capRate,
          totalCashNeeded,
        },
      }),
    });

    if (response.ok) {
      const data = await response.json();
      console.log(`[DealEngine] Saved deal: ${listing.address}`);
      return {
        id: data.note?.id,
        address: listing.address,
        price: listing.price,
        beds: listing.beds,
        baths: listing.baths,
        sqft: listing.sqft,
        source: listing.source,
        url: listing.url,
        score,
        meetsCriteria,
        monthlyCashFlow,
        cashOnCashReturn,
        capRate,
        totalCashNeeded,
        notes: noteContent,
        issues: issues.join('; '),
        highlights: highlights.join('; '),
      };
    } else {
      console.error(`[DealEngine] Failed to save deal: ${response.statusText}`);
    }
  } catch (error) {
    console.error(`[DealEngine] Error saving deal:`, error);
  }

  return null;
}

// Save multiple deals (batch)
export async function saveDealsToMissionControl(analyses: DealAnalysis[]): Promise<DealRecord[]> {
  const results: DealRecord[] = [];
  
  for (const analysis of analyses) {
    const saved = await saveDealToMissionControl(analysis);
    if (saved) {
      results.push(saved);
    }
    // Rate limit to avoid overwhelming the API
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  return results;
}

// Get existing deals from Mission Control (for deduplication)
export async function getExistingDeals(): Promise<DealRecord[]> {
  try {
    const response = await fetch(`${MISSION_CONTROL_API}/api/notes?tag=deal`, {
      headers: {
        ...(API_KEY ? { 'x-cron-api-key': API_KEY } : {}),
      },
    });

    if (response.ok) {
      const data = await response.json();
      return (data.notes || []).map((note: any) => ({
        id: note.id,
        address: note.metadata?.address || '',
        price: note.metadata?.price || 0,
        beds: note.metadata?.beds || 0,
        baths: note.metadata?.baths || 0,
        sqft: note.metadata?.sqft || 0,
        source: note.metadata?.source || '',
        url: note.metadata?.url || '',
        score: note.metadata?.score || 0,
        meetsCriteria: note.metadata?.meetsCriteria || false,
        monthlyCashFlow: note.metadata?.monthlyCashFlow || 0,
        cashOnCashReturn: note.metadata?.cashOnCashReturn || 0,
        capRate: note.metadata?.capRate || 0,
        totalCashNeeded: note.metadata?.totalCashNeeded || 0,
        notes: note.content || '',
        issues: note.metadata?.issues || '',
        highlights: note.metadata?.highlights || '',
        createdAt: note.createdAt,
      }));
    }
  } catch (error) {
    console.error(`[DealEngine] Error fetching existing deals:`, error);
  }
  
  return [];
}

// Deduplicate by address
export function deduplicateDeals(newDeals: DealAnalysis[], existingDeals: DealRecord[]): DealAnalysis[] {
  const existingAddresses = new Set(
    existingDeals.map(d => d.address.toLowerCase().trim())
  );
  
  return newDeals.filter(deal => 
    !existingAddresses.has(deal.listing.address.toLowerCase().trim())
  );
}

// Build formatted note content
function buildDealNote(analysis: DealAnalysis): string {
  const { listing, monthlyRent, monthlyMortgage, monthlyExpenses, monthlyCashFlow, 
           cashOnCashReturn, capRate, totalCashNeeded, score, issues, highlights } = analysis;
  
  return `
## Property Details

| Field | Value |
|-------|-------|
| Address | ${listing.address} |
| Price | $${listing.price.toLocaleString()} |
| Beds/Baths | ${listing.beds}BR / ${listing.baths}BA |
| Sqft | ${listing.sqft} |
| Source | ${listing.source} |
| URL | ${listing.url} |

## Financial Analysis

| Metric | Value |
|--------|-------|
| Estimated Rent | $${monthlyRent}/mo |
| Mortgage (P&I) | $${monthlyMortgage}/mo |
| Monthly Expenses | $${monthlyExpenses.toFixed(0)}/mo |
| **Monthly Cash Flow** | **$${monthlyCashFlow.toFixed(0)}/mo** |
| CoC Return | ${cashOnCashReturn.toFixed(1)}% |
| Cap Rate | ${capRate.toFixed(1)}% |
| Total Cash Needed | $${totalCashNeeded.toFixed(0)} |

## Score: ${score}/10 ${analysis.meetsCriteria ? '🔥 MEETS CRITERIA' : ''}

${highlights.length > 0 ? `### Highlights\n${highlights.map(h => `- ${h}`).join('\n')}\n` : ''}
${issues.length > 0 ? `### Issues\n${issues.map(i => `- ${i}`).join('\n')}\n` : ''}

---
*Generated by Real Estate Deal Engine*
`.trim();
}

// Notify Boss of new hot deals
export async function notifyNewDeals(deals: DealAnalysis[]): Promise<void> {
  const hotDeals = deals.filter(d => d.meetsCriteria && d.score >= 7);
  
  if (hotDeals.length === 0) return;
  
  const message = `🔥 *New Hot Deal${hotDeals.length > 1 ? 's' : ''} Found!*\n\n` +
    hotDeals.slice(0, 3).map(d => 
      `• ${d.listing.address} - $${d.listing.price.toLocaleString()} | ` +
      `$${d.monthlyCashFlow.toFixed(0)}/mo cash flow | ${d.cashOnCashReturn.toFixed(1)}% CoC`
    ).join('\n');
  
  // Could send to Telegram, Slack, etc.
  console.log(`[DealEngine] Would notify: ${message}`);
}
