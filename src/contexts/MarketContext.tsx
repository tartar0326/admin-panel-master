'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';

interface Market {
  id: string;
  type: string;
  name?: string;
}

interface SellerInfo {
  id: string;
  name?: string;
  markets: Market[];
}

interface MarketContextValue {
  sellerInfo: SellerInfo | null;
  selectedMarkets: string[];
  setSelectedMarkets: (markets: string[]) => void;
}

const MarketContext = createContext<MarketContextValue | null>(null);

export function MarketProvider({ children }: { children: React.ReactNode }) {
  const [sellerInfo, setSellerInfo] = useState<SellerInfo | null>(null);
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('seller_info');
      if (raw) {
        const info = JSON.parse(raw) as SellerInfo;
        setSellerInfo(info);
      }
      const marketsRaw = sessionStorage.getItem('selected_markets');
      if (marketsRaw) {
        setSelectedMarkets(JSON.parse(marketsRaw) as string[]);
      }
    } catch {
      // ignore
    }
  }, []);

  return (
    <MarketContext.Provider value={{ sellerInfo, selectedMarkets, setSelectedMarkets }}>
      {children}
    </MarketContext.Provider>
  );
}

export function useMarket(): MarketContextValue {
  const ctx = useContext(MarketContext);
  if (!ctx) throw new Error('useMarket must be used within MarketProvider');
  return ctx;
}
