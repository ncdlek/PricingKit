'use client';

import { ArrowLeft, Loader2, Globe, AlertCircle } from 'lucide-react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Header } from '@/components/layout';
import { PricingEditor } from '@/components/products/pricing-editor';
import { useAuthStore } from '@/store/auth-store';
import { Skeleton } from '@/components/ui/skeleton';
import type { InAppProduct } from '@/lib/google-play/types';

export default function AppleAppPricePage() {
  const bundleId = useAuthStore((state) => state.bundleId);

  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['app-price', 'apple', bundleId],
    queryFn: async () => {
      const response = await fetch('/api/apple/app-price');
      if (!response.ok) {
        throw new Error('Failed to fetch app price');
      }
      const data = await response.json();
      
      if (data.isFree) {
        return { isFree: true, message: data.message };
      }

      // Normalize for PricingEditor
      const baseTerritoryCode = data.baseTerritory || 'USA';
      const allPrices = data.prices || {};
      
      // Try to get base territory price, fallback to any available price
      let basePrice = allPrices[baseTerritoryCode];
      if (!basePrice && Object.keys(allPrices).length > 0) {
        const firstCode = Object.keys(allPrices)[0];
        basePrice = allPrices[firstCode];
      }

      const defaultPrice = basePrice
        ? { currencyCode: basePrice.currency || 'USD', units: basePrice.customerPrice }
        : { currencyCode: 'USD', units: '0.00' };

      const normalizedProduct: InAppProduct = {
        sku: bundleId || '',
        status: 'active',
        purchaseType: 'PAID_APP',
        listings: { 'en-US': { title: 'Base App Price' } },
        defaultPrice,
        prices: allPrices,
        packageName: '',
        defaultLanguage: 'en-US',
      };

      return { 
        product: normalizedProduct,
        baseTerritory: baseTerritoryCode 
      };
    },
  });

  if (error) {
    toast.error(error instanceof Error ? error.message : 'An error occurred');
  }

  return (
    <div className="flex flex-col h-full">
      <Header
        onRefresh={() => refetch()}
        isRefreshing={isRefetching}
        showSearch={false}
      />

      <div className="flex-1 p-6 space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/dashboard/apple">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div className="flex-1">
            <h1 className="text-2xl font-bold">App Base Price</h1>
            <p className="text-muted-foreground font-mono">{bundleId}</p>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-muted-foreground py-4">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span className="text-sm">Fetching app price information...</span>
            </div>
            <Skeleton className="h-64 w-full" />
          </div>
        ) : data?.isFree ? (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertCircle className="h-5 w-5 text-blue-500" />
                Free App
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">{data.message}</p>
              <p className="mt-2 text-sm">
                This tool is currently focused on managing prices for paid apps and in-app purchases.
              </p>
            </CardContent>
          </Card>
        ) : data?.product ? (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <Globe className="h-5 w-5" />
                  App Price Overview
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-sm text-muted-foreground">Base Currency</p>
                    <p className="font-medium mt-1">
                      {data.product.defaultPrice?.currencyCode || 'USD'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Current Base Price</p>
                    <p className="font-medium mt-1">
                      {data.product.defaultPrice?.units || '0.00'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-muted-foreground">Territories</p>
                    <p className="font-medium mt-1">
                      {Object.keys(data.product.prices || {}).length} territories
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <PricingEditor 
              product={data.product} 
              baseTerritoryId={data.baseTerritory} 
            />
          </>
        ) : (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">Failed to load app price data</p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
