import { useEffect, useRef } from 'react';
import { trackAnalyticsEvent } from '@/lib/analytics/client';

export function useFittingMetrics(active: boolean, itemId?: string) {
  const visit = useRef({ tried: new Set<string>(), purchases: 0, pairPurchases: 0 });
  useEffect(() => {
    if (!active) return;
    const flush = () => {
      const { tried, purchases, pairPurchases } = visit.current;
      if (!tried.size) return;
      visit.current = { tried: new Set(), purchases: 0, pairPurchases: 0 };
      trackAnalyticsEvent('shop_fitting_summary', {
        distinct_items: tried.size,
        purchases,
        pair_purchases: pairPurchases,
      });
    };
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [active]);
  useEffect(() => {
    if (active && itemId) visit.current.tried.add(itemId);
  }, [active, itemId]);
  return (fromPair: boolean) => {
    visit.current.purchases++;
    if (fromPair) visit.current.pairPurchases++;
  };
}
