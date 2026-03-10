/**
 * Real Estate API Provider
 * Integrates with RapidAPI and other listing APIs
 * Replaces web scraping with reliable API calls
 */

import { Listing } from '../scrapers';

export interface APIProvider {
  name: string;
  baseUrl: string;
  apiKey: string;
  freeTier: number; // calls per month
}

export interface APIListing {
  address: string;
  price: number;
  beds: number;
  baths: number;
  sqft: number;
  url: string;
  source: string;
  listingDate?: string;
  description?: string;
  imageUrl?: string;
  propertyType?: string;
  yearBuilt?: number;
  lotSize?: number;
  parking?: string;
}

// RapidAPI US Real Estate Listings
// Sign up at: https://rapidapi.com/apimaker/api/us-real-estate-listings
export async function fetchFromRapidAPI(
  options: {
    state?: string;
    city?: string;
    minPrice?: number;
    maxPrice?: number;
    minBeds?: number;
  },
  apiKey: string
): Promise<Listing[]> {
  const listings: Listing[] = [];
  
  const city = options.city || 'Colorado Springs';
  const state = options.state || 'CO';
  
  try {
    const response = await fetch(`https://us-real-estate-listings.p.rapidapi.com/v2/listings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-RapidAPI-Key': apiKey,
        'X-RapidAPI-Host': 'us-real-estate-listings.p.rapidapi.com',
      },
      body: JSON.stringify({
        query: {
          location: `${city}, ${state}`,
          price_min: options.minPrice || 200000,
          price_max: options.maxPrice || 400000,
          beds_min: options.minBeds || 3,
        },
        limit: 50,
        offset: 0,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      
      if (data.listings) {
        for (const item of data.listings) {
          listings.push({
            address: item.address?.street || item.address?.line1 || 'Unknown',
            price: item.price || 0,
            beds: item.beds || 0,
            baths: item.baths_full || item.baths || 0,
            sqft: item.sqft || 0,
            url: item.url || '',
            source: 'rapidapi',
            listingDate: item.list_date,
            description: item.description,
            imageUrl: item.thumbnail || item.photos?.[0],
          });
        }
      }
    }
  } catch (error) {
    console.error('[RapidAPI] Fetch error:', error);
  }

  return listings;
}

// RentCast API (50 free calls/month)
// Sign up at: https://rentcast.io
export async function fetchFromRentCast(
  options: {
    city?: string;
    state?: string;
    zipCode?: string;
    minPrice?: number;
    maxPrice?: number;
    radius?: number; // miles for geographic search
    latitude?: number;
    longitude?: number;
  },
  apiKey: string
): Promise<Listing[]> {
  const listings: Listing[] = [];
  
  const city = options.city || 'Colorado Springs';
  const state = options.state || 'CO';
  const zipCode = options.zipCode || '80903';
  
  try {
    // Build query params
    const params = new URLSearchParams();
    if (options.city) params.append('city', options.city);
    if (options.state) params.append('state', options.state);
    if (options.zipCode) params.append('zipCode', options.zipCode);
    if (options.minPrice) params.append('minPrice', options.minPrice.toString());
    if (options.maxPrice) params.append('maxPrice', options.maxPrice.toString());
    if (options.latitude && options.longitude) {
      params.append('latitude', options.latitude.toString());
      params.append('longitude', options.longitude.toString());
      params.append('radius', (options.radius || 10).toString());
    }
    params.append('limit', '50');
    
    const url = `https://api.rentcast.io/v1/listings/rentals?${params.toString()}`;
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'X-Api-Key': apiKey,
      },
    });

    if (response.ok) {
      const data = await response.json();
      
      if (data && Array.isArray(data)) {
        for (const item of data) {
          listings.push({
            address: item.address?.street || item.address?.line1 || 'Unknown',
            price: item.price || item.rent || 0,
            beds: item.beds || item.bedrooms || 0,
            baths: item.baths || item.bathrooms || 0,
            sqft: item.sqft || item.squareFeet || 0,
            url: item.url || item.link || '',
            source: 'rentcast',
            listingDate: item.listDate || item.listingDate,
            description: item.description,
            imageUrl: item.photos?.[0] || item.imageUrl,
            propertyType: item.propertyType || item.type,
            yearBuilt: item.yearBuilt || item.buildYear,
          });
        }
      }
      console.log(`[RentCast] Found ${listings.length} rental listings`);
    } else {
      const error = await response.text();
      console.error(`[RentCast] API error (${response.status}):`, error);
    }
  } catch (error) {
    console.error('[RentCast] Fetch error:', error);
  }

  return listings;
}

// Unified API fetcher
export async function fetchListingsAPI(
  provider: 'rapidapi' | 'rentcast' | 'realtor' | 'scrape' | 'apify',
  options: {
    minPrice?: number;
    maxPrice?: number;
    minBeds?: number;
    location?: string;
    city?: string;
    state?: string;
    zipCode?: string;
    latitude?: number;
    longitude?: number;
    radius?: number;
  },
  apiKeys: {
    rapidapi?: string;
    rentcast?: string;
    realtor?: string;
    apify?: string;
  }
): Promise<Listing[]> {
  switch (provider) {
    case 'rapidapi':
      if (!apiKeys.rapidapi) {
        throw new Error('RapidAPI key required - sign up at https://rapidapi.com/apimaker/api/us-real-estate-listings');
      }
      return fetchFromRapidAPI(options, apiKeys.rapidapi);
    
    case 'rentcast':
      if (!apiKeys.rentcast) {
        throw new Error('RentCast key required - sign up at https://rentcast.io (free tier: 50 calls/month)');
      }
      return fetchFromRentCast(options, apiKeys.rentcast);
    
    case 'apify':
      if (!apiKeys.apify) {
        throw new Error('Apify token required - sign up at https://console.apify.com (free account, no credit card)');
      }
      return fetchFromApify({ location: options.location || 'Colorado Springs, CO' }, apiKeys.apify);
    
    case 'realtor':
      // Use existing scraper (has its own API)
      const { scrapeRealtor } = await import('../scrapers');
      return scrapeRealtor({
        minPrice: options.minPrice,
        maxPrice: options.maxPrice,
        minBeds: options.minBeds,
        location: options.location || 'Colorado Springs',
      });
    
    case 'scrape':
      // Fall back to scraping
      const { scrapeAllListings } = await import('../scrapers');
      return scrapeAllListings({
        minPrice: options.minPrice,
        maxPrice: options.maxPrice,
        minBeds: options.minBeds,
        location: options.location,
      });
    
    default:
      throw new Error(`Unknown provider: ${provider}`);
  }
}

// Environment variable check
export function getAPIKeys() {
  return {
    rapidapi: process.env.RAPIDAPI_KEY,
    rentcast: process.env.RENTCAST_API_KEY,
    realtor: process.env.REALTOR_API_KEY,
    zillow: process.env.ZILLOW_API_KEY,
    apify: process.env.APIFY_API_TOKEN,
  };
}

// Apify Real Estate Aggregator API (free account, no credit card required)
// Sign up at: https://console.apify.com - uses pay-per-event pricing
export async function fetchFromApify(
  options: {
    location: string; // zip code or city
    providers?: string[]; // realtor, zillow, zumper, apartments
    offerTypes?: ('sale' | 'rent')[];
    maxResultsPerProvider?: number;
  },
  apiToken: string
): Promise<Listing[]> {
  const listings: Listing[] = [];
  
  const location = options.location || 'Colorado Springs, CO';
  const providers = options.providers || ['realtor', 'zillow'];
  const offerTypes = options.offerTypes || ['sale', 'rent'];
  const maxResults = options.maxResultsPerProvider || 20;
  
  try {
    // First, start the Actor run
    const startResponse = await fetch('https://api.apify.com/v2/acts/tri_angle~real-estate-aggregator/runs', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiToken}`,
      },
      body: JSON.stringify({
        location,
        providers,
        offerTypes,
        maxResultsPerProvider: maxResults,
        deduplicateResults: true,
      }),
    });

    if (!startResponse.ok) {
      const error = await startResponse.text();
      console.error('[Apify] Start error:', error);
      return listings;
    }

    const startData = await startResponse.json();
    const runId = startData.data?.id;
    
    if (!runId) {
      console.error('[Apify] No run ID returned');
      return listings;
    }

    console.log(`[Apify] Started run: ${runId}, waiting for completion...`);

    // Poll for completion (max 2 minutes)
    let attempts = 0;
    const maxAttempts = 24; // 2 minutes @ 5sec intervals
    
    while (attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 5000));
      
      const statusResponse = await fetch(`https://api.apify.com/v2/acts/tri_angle~real-estate-aggregator/runs/${runId}`, {
        headers: {
          'Authorization': `Bearer ${apiToken}`,
        },
      });
      
      const statusData = await statusResponse.json();
      const status = statusData.data?.status;
      
      if (status === 'SUCCEEDED') {
        // Fetch results from dataset
        const datasetId = statusData.data?.defaultDatasetId;
        if (datasetId) {
          const datasetResponse = await fetch(`https://api.apify.com/v2/datasets/${datasetId}/items`, {
            headers: {
              'Authorization': `Bearer ${apiToken}`,
            },
          });
          
          if (datasetResponse.ok) {
            const data = await datasetResponse.json();
            
            for (const item of data) {
              listings.push({
                address: item.street || item.address?.street || 'Unknown',
                price: item.price || 0,
                beds: item.bedrooms || item.beds || 0,
                baths: item.bathrooms || item.baths || 0,
                sqft: item.livingArea || item.sqft || 0,
                url: item.urls?.realtor || item.urls?.zillow || '',
                source: 'apify',
                listingDate: item.listingDate,
                description: item.description,
                imageUrl: item.pictures?.[0] || item.photoUrl,
                propertyType: item.realEstateType?.realtor || item.propertyType,
              });
            }
          }
        }
        console.log(`[Apify] Found ${listings.length} listings`);
        break;
      } else if (status === 'FAILED' || status === 'ABORTED') {
        console.error(`[Apify] Run ${status.toLowerCase()}`);
        break;
      }
      
      attempts++;
    }
  } catch (error) {
    console.error('[Apify] Fetch error:', error);
  }

  return listings;
}
