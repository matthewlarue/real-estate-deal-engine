/**
 * Investment Analysis Engine
 * Runs the numbers on real estate deals
 */

import { Listing } from '../scrapers';

export interface DealAnalysis {
  // Input
  listing: Listing;
  
  // Calculated metrics
  monthlyRent: number;
  monthlyMortgage: number;
  monthlyExpenses: number;
  monthlyCashFlow: number;
  cashOnCashReturn: number;
  capRate: number;
  grossRentMultiplier: number;
  debtServiceRatio: number;
  
  // Analysis details
  downPayment: number;
  closingCosts: number;
  repairCosts: number;
  totalCashNeeded: number;
  loanAmount: number;
  monthlyP&I: number;
  
  // Scoring
  score: number;
  meetsCriteria: boolean;
  issues: string[];
  highlights: string[];
}

// Default assumptions for analysis
export const DEFAULT_ASSUMPTIONS = {
  // Financing
  downPaymentPercent: 20,
  interestRate: 6.5,
  loanTermYears: 30,
  closingCostsPercent: 3,
  repairCostsPercent: 5, // of purchase price
  // Use 2/1 buydown if applicable
  buydownRate: 0, // 2/1 buydown = 2 for year 1, 1 for year 2, then 0
  
  // Income
  vacancyRate: 8, // percent
  rentGrowthRate: 3, // percent annually
  
  // Expenses (monthly as percent of rent or fixed)
  propertyTaxRate: 0.65, // percent annually
  insuranceRate: 0.35, // percent annually
  maintenanceRate: 10, // percent of rent
  capexRate: 10, // percent of rent
  managementRate: 8, // percent of rent
  hoaRate: 0, // if applicable, monthly $0 for FSBO
  
  // Utility defaults (if not provided)
  utilities: 0, // assume tenant pays
};

export interface AnalysisOptions {
  assumptions?: Partial<typeof DEFAULT_ASSUMPTIONS>;
  targetRent?: number; // if known, otherwise estimated
}

// Zillow/Rentometer rent estimate (placeholder)
function estimateRent(beds: number, baths: number, sqft: number, location: string): number {
  // Rough estimation based on Colorado Springs market
  const baseRent = 1400; // 3BR base
  const bedAdjustment = (beds - 3) * 150;
  const bathAdjustment = (baths - 2) * 75;
  const sqftAdjustment = sqft > 1500 ? (sqft - 1500) * 0.5 : 0;
  
  return Math.round(baseRent + bedAdjustment + bathAdjustment + sqftAdjustment);
}

// Calculate monthly mortgage payment (P&I)
function calculateMortgage(principal: number, annualRate: number, years: number): number {
  const monthlyRate = annualRate / 100 / 12;
  const numPayments = years * 12;
  
  if (monthlyRate === 0) {
    return principal / numPayments;
  }
  
  const payment = principal * 
    (monthlyRate * Math.pow(1 + monthlyRate, numPayments)) / 
    (Math.pow(1 + monthlyRate, numPayments) - 1);
  
  return Math.round(payment * 100) / 100;
}

export function analyzeDeal(listing: Listing, options: AnalysisOptions = {}): DealAnalysis {
  const assumptions = { ...DEFAULT_ASSUMPTIONS, ...options.assumptions };
  
  const price = listing.price;
  const beds = listing.beds;
  const baths = listing.baths;
  const sqft = listing.sqft || beds * 800; // Estimate if not provided
  
  // === CALCULATIONS ===
  
  // Down payment and loan
  const downPayment = price * (assumptions.downPaymentPercent / 100);
  const closingCosts = price * (assumptions.closingCostsPercent / 100);
  const repairCosts = price * (assumptions.repairCostsPercent / 100);
  const totalCashNeeded = downPayment + closingCosts + repairCosts;
  const loanAmount = price - downPayment;
  
  // Mortgage with potential buydown
  const firstYearRate = assumptions.interestRate - assumptions.buydownRate;
  const monthlyP&I = calculateMortgage(loanAmount, firstYearRate, assumptions.loanTermYears);
  
  // Rent
  const monthlyRent = options.targetRent || estimateRent(beds, baths, sqft, listing.address);
  const effectiveRent = monthlyRent * (1 - assumptions.vacancyRate / 100);
  
  // Expenses (monthly)
  const propertyTax = (price * (assumptions.propertyTaxRate / 100)) / 12;
  const insurance = (price * (assumptions.insuranceRate / 100)) / 12;
  const maintenance = monthlyRent * (assumptions.maintenanceRate / 100);
  const capex = monthlyRent * (assumptions.capexRate / 100);
  const management = monthlyRent * (assumptions.managementRate / 100);
  
  const monthlyExpenses = propertyTax + insurance + maintenance + capex + management + assumptions.hoaRate;
  const monthlyCashFlow = effectiveRent - monthlyP&I - monthlyExpenses;
  
  // Returns
  const annualCashFlow = monthlyCashFlow * 12;
  const annualNOI = effectiveRent * 12 - (monthlyExpenses - maintenance - capex - management) * 12;
  
  const cashOnCashReturn = totalCashNeeded > 0 
    ? (annualCashFlow / totalCashNeeded) * 100 
    : 0;
  
  const capRate = price > 0 ? (annualNOI / price) * 100 : 0;
  
  const grossRentMultiplier = price / (monthlyRent * 12);
  
  // Debt Service (for DSCR)
  const monthlyDebtService = monthlyP&I;
  const dscr = monthlyDebtService > 0 ? (effectiveRent - (monthlyExpenses - management)) / monthlyDebtService : 0;
  
  // === SCORING ===
  
  const issues: string[] = [];
  const highlights: string[] = [];
  let score = 5; // Start neutral
  
  // Price check
  if (price < 200000) {
    score += 1;
    highlights.push('Below $200K - potentially a flip candidate');
  } else if (price > 400000) {
    score -= 1;
    issues.push('Above target max price');
  }
  
  // Cash flow scoring
  if (monthlyCashFlow >= 300) {
    score += 2;
    highlights.push(`Strong cash flow: $${monthlyCashFlow}/mo`);
  } else if (monthlyCashFlow >= 200) {
    score += 1;
    highlights.push(`Good cash flow: $${monthlyCashFlow}/mo`);
  } else if (monthlyCashFlow > 0) {
    issues.push(`Low cash flow: $${monthlyCashFlow}/mo`);
  } else {
    score -= 2;
    issues.push(`Negative cash flow: $${monthlyCashFlow}/mo`);
  }
  
  // CoC return scoring
  if (cashOnCashReturn >= 10) {
    score += 2;
    highlights.push(`Excellent CoC: ${cashOnCashReturn.toFixed(1)}%`);
  } else if (cashOnCashReturn >= 8) {
    score += 1;
    highlights.push(`Good CoC: ${cashOnCashReturn.toFixed(1)}%`);
  } else if (cashOnCashReturn < 0) {
    score -= 2;
    issues.push(`Negative CoC return`);
  }
  
  // Bed count
  if (beds >= 4) {
    score += 1;
    highlights.push('4+ BR - good for house hacking');
  } else if (beds < 3) {
    score -= 1;
    issues.push('Below 3 BR - limited rental upside');
  }
  
  // Cap rate for multi-family consideration
  if (listing.address.toLowerCase().includes('plex') || listing.address.toLowerCase().includes('multi')) {
    if (capRate >= 6) {
      score += 1;
      highlights.push(`Strong cap rate: ${capRate.toFixed(1)}%`);
    }
  }
  
  // Clamp score 1-10
  score = Math.max(1, Math.min(10, score));
  
  const meetsCriteria = score >= 6 && monthlyCashFlow >= 200 && cashOnCashReturn >= 8;
  
  return {
    listing,
    monthlyRent,
    monthlyMortgage: monthlyP&I,
    monthlyExpenses,
    monthlyCashFlow,
    cashOnCashReturn,
    capRate,
    grossRentMultiplier,
    debtServiceRatio: dscr,
    downPayment,
    closingCosts,
    repairCosts,
    totalCashNeeded,
    loanAmount,
    monthlyP&I,
    score,
    meetsCriteria,
    issues,
    highlights,
  };
}

// Batch analyze multiple listings
export function analyzeListings(listings: Listing[]): DealAnalysis[] {
  return listings
    .map(listing => analyzeDeal(listing))
    .sort((a, b) => b.score - a.score); // Highest scores first
}

// Format analysis for display
export function formatAnalysis(analysis: DealAnalysis): string {
  const { listing, monthlyRent, monthlyMortgage, monthlyExpenses, monthlyCashFlow, 
           cashOnCashReturn, capRate, totalCashNeeded, score, meetsCriteria, issues, highlights } = analysis;
  
  let message = `🏠 *${listing.address}*\n`;
  message += `💰 $${listing.price.toLocaleString()} | ${listing.beds}BR/${listing.baths}BA | ${listing.sqft} sqft\n`;
  message += `📊 Score: ${score}/10 ${meetsCriteria ? '🔥' : ''}\n\n`;
  
  message += `*Financials*\n`;
  message += `• Rent: $${monthlyRent}/mo\n`;
  message += `• Mortgage: $${monthlyMortgage}/mo\n`;
  message += `• Expenses: $${monthlyExpenses.toFixed(0)}/mo\n`;
  message += `• Cash Flow: $${monthlyCashFlow.toFixed(0)}/mo\n`;
  message += `• CoC Return: ${cashOnCashReturn.toFixed(1)}%\n`;
  message += `• Cap Rate: ${capRate.toFixed(1)}%\n`;
  message += `• Total Cash Needed: $${totalCashNeeded.toFixed(0)}\n\n`;
  
  if (highlights.length > 0) {
    message += `✅ *Highlights*\n${highlights.map(h => `• ${h}`).join('\n')}\n\n`;
  }
  
  if (issues.length > 0) {
    message += `⚠️ *Issues*\n${issues.map(i => `• ${i}`).join('\n')}\n`;
  }
  
  return message;
}
