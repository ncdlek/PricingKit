import { appleApiRequest } from './client';
import type { 
  AppleConnectCredentials, 
  AppleApiListResponse, 
  AppleApiResponse,
  AppleAppPrice,
  ApplePricePoint,
  AppleTerritory,
  AppleProductPrice,
  AppleAppPriceSchedule
} from './types';

import { getCurrencyForTerritory } from './territories';

/**
 * Get the current app price schedule and prices
 */
export async function getAppPrices(
  credentials: AppleConnectCredentials,
  appId: string
): Promise<{ baseTerritory: string; prices: Record<string, AppleProductPrice> } | null> {
  // 1. Get the app price schedule
  const scheduleResponse = await appleApiRequest<AppleApiResponse<AppleAppPriceSchedule>>(
    credentials,
    `/apps/${appId}/appPriceSchedule`,
    {
      queryParams: {
        include: 'baseTerritory',
      },
    }
  );

  if (!scheduleResponse.data) return null;

  const scheduleId = scheduleResponse.data.id;
  // Get base territory from relationship if available, fallback to included, then USA
  const baseTerritory = 
    scheduleResponse.data.relationships?.baseTerritory?.data?.id ||
    scheduleResponse.included?.find(item => item.type === 'territories')?.id || 
    'USA';

  const prices: Record<string, AppleProductPrice> = {};

  // 2. Fetch manual and automatic prices
  const [manualResponse, automaticResponse] = await Promise.all([
    appleApiRequest<AppleApiListResponse<AppleAppPrice>>(
      credentials,
      `/appPriceSchedules/${scheduleId}/manualPrices`,
      {
        queryParams: {
          include: 'appPricePoint,territory',
          limit: '200',
        },
      }
    ),
    appleApiRequest<AppleApiListResponse<AppleAppPrice>>(
      credentials,
      `/appPriceSchedules/${scheduleId}/automaticPrices`,
      {
        queryParams: {
          include: 'appPricePoint,territory',
          limit: '200',
        },
      }
    ),
  ]);

  // Build price points map
  const pricePoints = new Map<string, { customerPrice: string; proceeds: string }>();
  const territoryCurrencies = new Map<string, string>();

  [...(manualResponse.included || []), ...(automaticResponse.included || [])].forEach(item => {
    if (item.type === 'appPricePoints') {
      const pp = item as any;
      pricePoints.set(pp.id, {
        customerPrice: pp.attributes.customerPrice,
        proceeds: pp.attributes.proceeds,
      });
    } else if (item.type === 'territories') {
      const t = item as AppleTerritory;
      territoryCurrencies.set(t.id, t.attributes.currency);
    }
  });

  // Process price entries
  const allPriceEntries = [...manualResponse.data, ...automaticResponse.data];
  allPriceEntries.forEach(priceEntry => {
    const territoryId = priceEntry.relationships?.territory?.data?.id;
    const ppId = priceEntry.relationships?.appPricePoint?.data?.id;

    if (territoryId && ppId && pricePoints.has(ppId)) {
      const pp = pricePoints.get(ppId)!;
      prices[territoryId] = {
        territoryCode: territoryId,
        currency: territoryCurrencies.get(territoryId) || getCurrencyForTerritory(territoryId) || 'USD',
        customerPrice: pp.customerPrice,
        proceeds: pp.proceeds,
        pricePointId: ppId,
        startDate: priceEntry.attributes.startDate,
      };
    }
  });

  return { baseTerritory, prices };
}

/**
 * Update app prices
 */
export async function updateAppPrices(
  credentials: AppleConnectCredentials,
  appId: string,
  baseTerritoryId: string,
  manualPrices: Array<{ territoryId: string; pricePointId: string }>
): Promise<void> {
  // Find base territory price
  const basePrice = manualPrices.find(p => p.territoryId === baseTerritoryId);
  if (!basePrice) {
    throw new Error(`Base territory ${baseTerritoryId} not found in prices`);
  }

  // Apple's /appPriceSchedules expects a specific structure
  const body = {
    data: {
      type: 'appPriceSchedules',
      relationships: {
        app: {
          data: {
            id: appId,
            type: 'apps',
          },
        },
        baseTerritory: {
          data: {
            id: baseTerritoryId,
            type: 'territories',
          },
        },
        manualPrices: {
          data: manualPrices.map((price, index) => ({
            id: `\${price-${index}}`,
            type: 'appPrices',
          })),
        },
      },
    },
    included: manualPrices.map((price, index) => ({
      id: `\${price-${index}}`,
      type: 'appPrices',
      relationships: {
        appPricePoint: {
          data: {
            id: price.pricePointId,
            type: 'appPricePoints',
          },
        },
        territory: {
          data: {
            id: price.territoryId,
            type: 'territories',
          },
        },
      },
    })),
  };

  await appleApiRequest(credentials, '/appPriceSchedules', {
    method: 'POST',
    body,
  });
}

/**
 * Get available app price points for an app
 */
export async function getAppPricePoints(
  credentials: AppleConnectCredentials,
  appId: string,
  territoryCode: string
): Promise<Array<{ id: string; customerPrice: string }>> {
  const response = await appleApiRequest<AppleApiListResponse<ApplePricePoint>>(
    credentials,
    `/apps/${appId}/appPricePoints`,
    {
      queryParams: {
        'filter[territory]': territoryCode,
        limit: '200',
      },
    }
  );

  return response.data.map(pp => ({
    id: pp.id,
    customerPrice: pp.attributes.customerPrice,
  }));
}
