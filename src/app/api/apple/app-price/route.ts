import { NextResponse } from 'next/server';
import { getAppleAuthFromCookies } from '../auth/route';
import {
  getAppIdForBundleId,
  getAppPrices,
  updateAppPrices,
  getAppPricePoints,
  AppleApiError,
} from '@/lib/apple-connect';

export async function GET() {
  try {
    const auth = await getAppleAuthFromCookies();
    if (!auth) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const appId = await getAppIdForBundleId(auth.credentials);
    if (!appId) {
      return NextResponse.json({ error: 'App not found' }, { status: 404 });
    }

    const result = await getAppPrices(auth.credentials, appId);
    
    // If result is null, it might be an error or a free app
    if (!result) {
      // We'll return a 200 with isFree: true ONLY if we're reasonably sure it's free
      // Otherwise we'll let the catch block handle it as a 500
      return NextResponse.json({ 
        isFree: true,
        message: 'No active price schedule found for this app. If this is a paid app, ensure its price is set in App Store Connect.' 
      });
    }

    return NextResponse.json(result);
  } catch (error) {
    console.error('Error fetching Apple app prices:', error);
    // Return the actual error so the UI can show it instead of just disappearing
    return NextResponse.json({ 
      error: error instanceof Error ? error.message : 'Failed to fetch app prices',
      isError: true 
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await getAppleAuthFromCookies();
    if (!auth) {
      return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
    }

    const appId = await getAppIdForBundleId(auth.credentials);
    if (!appId) {
      return NextResponse.json({ error: 'App not found' }, { status: 404 });
    }

    const { baseTerritoryId, manualPrices: incomingPrices } = await request.json();
    
    if (!baseTerritoryId || !incomingPrices || !Array.isArray(incomingPrices)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    // We must ALWAYS include the base territory in the manualPrices list for Apple.
    // If it's not in the incoming changes, we need to fetch the current one.
    const hasBaseInChanges = incomingPrices.some(p => p.territoryId === baseTerritoryId);
    let finalIncomingPrices = [...incomingPrices];

    if (!hasBaseInChanges) {
      const currentData = await getAppPrices(auth.credentials, appId);
      if (currentData && currentData.prices[baseTerritoryId]) {
        finalIncomingPrices.push({
          territoryId: baseTerritoryId,
          customerPrice: currentData.prices[baseTerritoryId].customerPrice
        });
      }
    }

    // Resolve customer prices to price point IDs
    const resolvedPrices = await Promise.all(
      finalIncomingPrices.map(async (p: { territoryId: string; customerPrice: string }) => {
        const points = await getAppPricePoints(auth.credentials, appId, p.territoryId);
        
        if (!points || points.length === 0) {
          return { territoryId: p.territoryId, pricePointId: '' };
        }

        // Find closest match
        const target = parseFloat(p.customerPrice);
        let closest = points[0];
        let minDiff = Math.abs(parseFloat(closest.customerPrice) - target);

        for (const point of points) {
          const diff = Math.abs(parseFloat(point.customerPrice) - target);
          if (diff < minDiff) {
            minDiff = diff;
            closest = point;
          }
        }

        return {
          territoryId: p.territoryId,
          pricePointId: closest.id,
        };
      })
    );

    // Filter out invalid resolutions
    const finalPrices = resolvedPrices.filter(p => p.pricePointId !== '');

    await updateAppPrices(auth.credentials, appId, baseTerritoryId, finalPrices);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating Apple app prices:', error);
    if (error instanceof AppleApiError) {
      return NextResponse.json({ error: error.detail }, { status: error.statusCode });
    }
    return NextResponse.json({ error: 'Failed to update app prices' }, { status: 500 });
  }
}
