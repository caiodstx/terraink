import { useEffect, useState } from "react";
import { fetchShippingEstimate } from "../infrastructure/checkoutApi";
import type { ShippingEstimate } from "../domain/types";

/** Delivery dates for a printed product. null while loading or if there are none. */
export function useShippingEstimate(variantId: string | null, second: boolean): ShippingEstimate | null {
  const [estimate, setEstimate] = useState<ShippingEstimate | null>(null);

  useEffect(() => {
    if (!variantId) {
      setEstimate(null);
      return;
    }
    // The previous dates stay until the new ones arrive: taking them away
    // made the purchase window shrink and grow on every change of frame.
    let cancelled = false;
    fetchShippingEstimate(variantId, second)
      .then((data) => {
        if (!cancelled) setEstimate(data);
      })
      // Only informative: the purchase works the same without dates.
      .catch(() => {
        if (!cancelled) setEstimate(null);
      });
    return () => {
      cancelled = true;
    };
  }, [variantId, second]);

  return estimate;
}
