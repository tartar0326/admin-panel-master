const SELECTED_MARKETS_KEY = 'selected_markets';

export function getFirstMarketId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SELECTED_MARKETS_KEY);
    if (!raw) return null;
    const markets: string[] = JSON.parse(raw);
    return markets[0] ?? null;
  } catch {
    return null;
  }
}

export function setSelectedMarkets(marketIds: string[]): void {
  if (typeof window === 'undefined') return;
  sessionStorage.setItem(SELECTED_MARKETS_KEY, JSON.stringify(marketIds));
}

export function getSelectedMarkets(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = sessionStorage.getItem(SELECTED_MARKETS_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}
