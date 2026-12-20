// React hook to silently refresh component state on live stock/catalog mutations

import { useEffect, useRef } from 'react';
import { subscribeLiveCatalogSync } from '@/utils/liveCatalogSync';

export const useLiveCatalogRefresh = (onRefresh, { enabled = true, productIds = null } = {}) => {
  const refreshRef = useRef(onRefresh);
  const productIdsRef = useRef(productIds);

  useEffect(() => {
    refreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    productIdsRef.current = productIds;
  }, [productIds]);

  useEffect(() => {
    if (!enabled) return undefined;

    return subscribeLiveCatalogSync((payload = {}) => {
      const targetIds = Array.isArray(productIdsRef.current)
        ? productIdsRef.current.map((id) => String(id)).filter(Boolean)
        : null;
      const changedIds = Array.isArray(payload.productIds)
        ? payload.productIds.map((id) => String(id)).filter(Boolean)
        : [];

      if (
        targetIds &&
        targetIds.length > 0 &&
        changedIds.length > 0 &&
        !changedIds.some((id) => targetIds.includes(id))
      ) {
        return;
      }

      refreshRef.current?.(payload);
    });
  }, [enabled]);
};
