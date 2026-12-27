import { useCallback, useState } from "react";
import { useExport } from "@/features/export/application/useExport";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { trackEvent } from "@/core/services";
import {
  uploadDesign,
  uploadDesignPreview,
  uploadDesignThumbnail,
  createCheckoutSession,
  type DigitalOptions,
} from "../infrastructure/checkoutApi";
import { PRINT_SIZE_ERROR } from "@/features/export/infrastructure/posterFileExporter";
import { toThumbnailJpeg } from "@/features/export/infrastructure/thumbnail";
import { exportSecondCityPoster, type SecondCityTarget } from "../infrastructure/secondCityExporter";
import { secondCityPrice } from "../domain/secondCity";
import type { CatalogVariant } from "../domain/types";
import { saveDesign } from "@/features/poster/infrastructure/savedDesign";
import { settleWithin } from "@/shared/utils/settleWithin";

// Going to Stripe cancels the uploads of the email images: this is how long
// the customer may wait for them on a slow connection.
const EMAIL_IMAGES_WAIT_MS = 10_000;

export function useCheckout() {
  const { exportPoster } = useExport();
  const { state, effectiveTheme, mapStyle } = usePosterContext();
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const purchase = useCallback(
    async (variant: CatalogVariant, secondCity?: SecondCityTarget | null, digital: DigitalOptions = {}) => {
      setIsProcessing(true);
      setError(null);
      // So /pedido/cancelado can bring them back to this exact design.
      saveDesign(state);
      let step: "render" | "upload" | "payment" = "render";
      try {
        const sellsFile = variant.kind === "digital" || Boolean(digital.digitalAddon);
        const blob = await exportPoster("png", {
          quality: "purchase",
          download: false,
          requirePrintSize: sellsFile,
        });
        if (!blob) {
          throw new Error(
            sellsFile ? PRINT_SIZE_ERROR : "No se pudo generar el archivo del póster.",
          );
        }

        step = "upload";
        const { designId, format } = await uploadDesign(blob);
        trackEvent("poster_purchase_exported", {
          variant_id: variant.id,
          price_cents: variant.priceCents,
        });

        // Best-effort: powers the cart-recovery email's image (see
        // webhooks/stripe.ts's handleExpired) with a watermarked, low-res
        // copy — never the full-quality purchase file. A failure here must
        // never block the actual purchase.
        const previewUpload = exportPoster("png", { quality: "email-preview", download: false })
          .then((previewBlob) => previewBlob && uploadDesignPreview(designId, previewBlob))
          .catch(() => {});

        // Small clean thumbnail for the confirmation / shipping / review
        // emails (a watermarked "VISTA PREVIA" image is fine to lure back an
        // abandoned cart, not in the receipt of someone who already paid).
        // Every email shows the first city only, so the second needs none.
        const thumbnailUpload = exportPoster("png", { quality: "thumbnail", download: false })
          .then((thumbSource) => thumbSource && toThumbnailJpeg(thumbSource))
          .then((thumb) => thumb && uploadDesignThumbnail(designId, thumb))
          .catch(() => {});

        let secondItem: { designId: string; format: string; variantId: string } | undefined;
        if (secondCity) {
          const { form } = state;
          step = "render";
          const secondBlob = await exportSecondCityPoster(secondCity, {
            style: mapStyle,
            theme: effectiveTheme,
            distanceMeters: Number(form.distance),
            widthCm: Number(form.width),
            heightCm: Number(form.height),
            fontFamily: form.fontFamily.trim(),
            showPosterText: form.showPosterText,
            showOverlay: form.showMarkers,
            mapShape: form.mapShape,
            dedicationText: form.dedicationText.trim(),
            includeCredits: form.includeCredits,
          });
          step = "upload";
          const uploaded = await uploadDesign(secondBlob);
          secondItem = { designId: uploaded.designId, format: uploaded.format, variantId: variant.id };
          trackEvent("second_city_upsell_purchased", {
            variant_id: variant.id,
            price_cents: secondCityPrice(variant.priceCents),
          });
        }

        if (variant.kind === "digital") {
          trackEvent("digital_purchase_started", { variant_id: variant.id, price_cents: variant.priceCents });
        } else if (digital.digitalAddon) {
          trackEvent("digital_addon_purchase_started", { variant_id: variant.id });
        }

        step = "payment";
        const { url } = await createCheckoutSession(
          { designId, format, variantId: variant.id },
          secondItem,
          digital,
        );
        await settleWithin([previewUpload, thumbnailUpload], EMAIL_IMAGES_WAIT_MS);
        window.location.href = url;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "No se pudo iniciar la compra.";
        const cause = (err as { cause?: unknown } | null)?.cause;
        trackEvent("purchase_failed", { reason: cause ? String(cause) : message });
        // Our own events table gets the names from Zaraz but not the properties.
        trackEvent(`purchase_failed_${step}`);
        setError(message);
        setIsProcessing(false);
      }
    },
    [exportPoster, state, effectiveTheme, mapStyle],
  );

  return { purchase, isProcessing, error };
}
