import { useCallback, useEffect, useMemo, useState } from "react";
import PickerModal from "@/shared/ui/PickerModal";
import { ExpandIcon } from "@/shared/ui/Icons";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { useFormHandlers } from "@/features/poster/application/useFormHandlers";
import { useLocationAutocomplete } from "@/features/location/application/useLocationAutocomplete";
import type { SearchResult } from "@/features/location/domain/types";
import { trackEvent } from "@/core/services";
import { useCatalog } from "../application/useCatalog";
import { useCheckout } from "../application/useCheckout";
import { useDesignThumbnail } from "../application/useDesignThumbnail";
import { useShippingEstimate } from "../application/useShippingEstimate";
import { isSoldOut, resolveVariantId } from "../domain/variantResolver";
import { initialPosterKind } from "../domain/initialKind";
import { SECOND_CITY_DISCOUNT_PERCENT, secondCityPrice } from "../domain/secondCity";
import DeliveryEstimate from "./DeliveryEstimate";
import DigitalAlternative from "./DigitalAlternative";
import FrameColorCard from "./FrameColorCard";
import SaveDesignForm from "./SaveDesignForm";
import LatestReview from "@/features/reviews/ui/LatestReview";
import StockAlertForm from "./StockAlertForm";
import PosterFramePreview, { type PreviewViewMode } from "./PosterFramePreview";
import PosterLightbox from "./PosterLightbox";
import PreviewViewToggle from "./PreviewViewToggle";
import { FRAME_COLOR_LABEL } from "../domain/frameAssets";
import { posterPixelSize } from "@/features/export/domain/posterSize";
import type { FrameColor, PosterKind } from "../domain/types";

const FRAME_COLORS: FrameColor[] = ["natural-wood", "black", "white"];

// Fallback if the API doesn't send it yet (mapagrama-api/src/catalog.ts).
const DEFAULT_DIGITAL_ADDON_CENTS = 500;

// Only what can actually be bought. The disabled "70×100 · Próximamente"
// card and the canvas waitlist were removed: at the moment of paying,
// options that can't be chosen are noise (both audits flagged them).
const SIZE_OPTIONS: { layoutId: string; label: string; sublabel: string }[] = [
  { layoutId: "poster_30x40", label: "30×40 cm", sublabel: "Escritorio, estantería o pasillo" },
  { layoutId: "poster_50x70", label: "50×70 cm", sublabel: "Salón o encima del cabecero" },
];

const wholeEuroFormatter = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});
const centsFormatter = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});
// "59 €" rather than "59,00 €"; keeps decimals only when there are some
// (e.g. the discounted second city, 47,20 €).
const priceFormatter = {
  format: (euros: number) =>
    (Number.isInteger(euros) ? wholeEuroFormatter : centsFormatter).format(euros),
};

interface BuyModalProps {
  open: boolean;
  onClose: () => void;
}

export default function BuyModal({ open, onClose }: BuyModalProps) {
  const { state } = usePosterContext();
  const { handleLayoutChange } = useFormHandlers();
  // Framed 30x40 is the best margin×conversion combo (España production,
  // ~49% net margin) — preselected as the default rather than making
  // people opt into the better option. Data point, not guesswork: revisit
  // once real per-variant conversion numbers exist (funnel:report).
  const [kind, setKind] = useState<PosterKind>(() => initialPosterKind(window.location.search));
  const [frameColor, setFrameColor] = useState<FrameColor>("natural-wood");
  const [viewMode, setViewMode] = useState<PreviewViewMode>("front");
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const closeLightbox = useCallback(() => setLightboxOpen(false), []);
  // "+ archivo digital" on a print, and the express consent that any
  // digital delivery needs (art. 103.m LGDCU, checked again by the API).
  const [digitalAddon, setDigitalAddon] = useState(false);
  const [digitalConsent, setDigitalConsent] = useState(false);

  const [secondCityEnabled, setSecondCityEnabled] = useState(false);
  const [secondCityQuery, setSecondCityQuery] = useState("");
  const [secondCityFocused, setSecondCityFocused] = useState(false);
  const [secondCity, setSecondCity] = useState<SearchResult | null>(null);
  const { locationSuggestions, clearLocationSuggestions } = useLocationAutocomplete(
    secondCityQuery,
    secondCityFocused && !secondCity,
  );

  const { variants, digitalAddonCents, isLoading, error: catalogError } = useCatalog(open);
  const { purchase, isProcessing, error: purchaseError } = useCheckout();
  const thumbnailUrl = useDesignThumbnail(open);

  useEffect(() => {
    if (open) trackEvent("buy_modal_opened", { layout: state.form.layout });
    // Fire only on the open transition, not on every layout change while open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const variantId = resolveVariantId(
    state.form.layout,
    kind,
    kind === "framed" ? frameColor : null,
  );
  const selectedVariant = useMemo(
    () => variants.find((v) => v.id === variantId) ?? null,
    [variants, variantId],
  );

  const soldOut = isSoldOut(variants, variantId);
  const sizeLabel = SIZE_OPTIONS.find((opt) => opt.layoutId === state.form.layout)?.label ?? "";

  // The three frames cost the same, so "Enmarcado" shows one price.
  const framedVariantId = resolveVariantId(state.form.layout, "framed", "natural-wood");

  // Second poster always mirrors the primary's size/frame choice — same
  // variant, just cheaper (see domain/secondCity.ts).
  const secondCityPriceCents = selectedVariant ? secondCityPrice(selectedVariant.priceCents) : null;
  const isDigital = kind === "digital";
  const addonCents = digitalAddonCents ?? DEFAULT_DIGITAL_ADDON_CENTS;
  const hasSecondCity = !isDigital && secondCityEnabled && Boolean(secondCity);
  const hasAddon = !isDigital && digitalAddon;
  const shippingEstimate = useShippingEstimate(open && !isDigital && !soldOut ? variantId : null, hasSecondCity);
  const totalPriceCents =
    (selectedVariant?.priceCents ?? 0) +
    (hasSecondCity ? secondCityPriceCents ?? 0 : 0) +
    (hasAddon ? addonCents : 0);

  const priceForCents = (variantId: string | null): number | null =>
    variants.find((v) => v.id === variantId)?.priceCents ?? null;
  const formatCents = (cents: number | null) =>
    cents === null ? null : priceFormatter.format(cents / 100);

  // Only offered once the API actually sells it (older APIs: no digital-*).
  const digitalPrice = formatCents(priceForCents(resolveVariantId(state.form.layout, "digital", null)));
  const offersAddon = digitalPrice !== null;
  const needsConsent = isDigital || hasAddon;

  // Same file the print shop gets.
  const filePixels = posterPixelSize(Number(state.form.width) || 0, Number(state.form.height) || 0);
  const digitalPixels = `${filePixels.width} × ${filePixels.height} px`;

  const canBuy =
    Boolean(selectedVariant) &&
    !soldOut &&
    !isProcessing &&
    (isDigital || !secondCityEnabled || Boolean(secondCity)) &&
    (!needsConsent || digitalConsent);

  function selectKind(next: PosterKind) {
    if (next === kind) return;
    // The consent text is different for the file alone and the add-on.
    if ((next === "digital") !== isDigital) setDigitalConsent(false);
    if (next === "digital") {
      setSecondCityEnabled(false);
      setSecondCity(null);
      setSecondCityQuery("");
      setDigitalAddon(false);
      trackEvent("digital_option_selected", { layout: state.form.layout });
    }
    setKind(next);
  }

  function handleToggleAddon() {
    const next = !digitalAddon;
    setDigitalAddon(next);
    if (!next) setDigitalConsent(false);
    if (next) trackEvent("digital_addon_selected", { layout: state.form.layout });
  }

  function handleSelectSecondCity(result: SearchResult) {
    setSecondCity(result);
    setSecondCityQuery(result.label);
    clearLocationSuggestions();
    setSecondCityFocused(false);
  }

  function handleToggleSecondCity() {
    const next = !secondCityEnabled;
    setSecondCityEnabled(next);
    if (next) trackEvent("second_city_upsell_shown");
    if (!next) {
      setSecondCity(null);
      setSecondCityQuery("");
    }
  }

  // Nothing to add to a frame that can't be bought.
  const offersExtras = !isDigital && !soldOut;

  const preview = {
    thumbnailUrl,
    kind,
    frameColor,
    viewMode,
    size: { width: Number(state.form.width) || 30, height: Number(state.form.height) || 40 },
  };

  function openLightbox() {
    trackEvent("poster_preview_enlarged", { view: viewMode });
    setLightboxOpen(true);
  }

  const summary = (
    <div className="buy-modal-summary">
      <div className="buy-modal-summary-row">
        <div className="buy-modal-summary-label">
          <strong>Total</strong>
          <span>{isDigital ? "IVA incluido · sin envío" : "IVA y envío incluidos"}</span>
          {!isDigital && shippingEstimate?.normal ? (
            <span className="buy-modal-summary-delivery">Llega {shippingEstimate.normal}</span>
          ) : null}
        </div>
        <span className="buy-modal-summary-price">
          {selectedVariant ? priceFormatter.format(totalPriceCents / 100) : "—"}
        </span>
      </div>
      <button
        type="button"
        className="buy-modal-cta"
        disabled={!canBuy}
        onClick={() =>
          selectedVariant &&
          void purchase(
            selectedVariant,
            hasSecondCity && secondCity
              ? {
                  lat: secondCity.lat,
                  lon: secondCity.lon,
                  city: secondCity.city || secondCity.label,
                  country: secondCity.country,
                }
              : null,
            { digitalAddon: hasAddon, digitalConsent: needsConsent && digitalConsent },
          )
        }
      >
        {isProcessing
          ? "Preparando tu póster…"
          : soldOut
            ? "Marco agotado"
            : selectedVariant
            ? `Finalizar compra · ${priceFormatter.format(totalPriceCents / 100)} →`
            : "Finalizar compra"}
      </button>
      <p className="buy-modal-trust" role="status">
        {isProcessing
          ? "Lo generamos a 300 ppp. En el móvil puede tardar un minuto: no cierres esta página."
          : isDigital
          ? "Pago seguro con Stripe · Descarga al momento, sin marca de agua"
          : "Pago seguro con Stripe · Reimpresión gratis si llega dañado"}
      </p>
    </div>
  );

  return (
    <PickerModal open={open} title="Comprar póster" onClose={onClose} wide footer={summary}>
      <div className="buy-modal-layout">
        <div className="buy-modal-preview-col">
          <button type="button" className="poster-preview-open" onClick={openLightbox} aria-label="Ver el póster en grande">
            <PosterFramePreview {...preview} />
            <span className="poster-preview-expand" aria-hidden="true">
              <ExpandIcon />
            </span>
          </button>
          <PreviewViewToggle viewMode={viewMode} onChange={setViewMode} />
          <p className="buy-modal-print-info">
            {isDigital
              ? `Archivo PNG de ${digitalPixels} (300 ppp), sin marca de agua. Para imprimirlo en casa, en una copistería o donde prefieras.`
              : "Impresión de alta calidad en papel mate premium de 200\u00a0g/m²."}
          </p>
        </div>

        {!isDigital ? (
          <div className="buy-modal-delivery-col">
            <DeliveryEstimate estimate={shippingEstimate} />
            {digitalPrice ? (
              <DigitalAlternative
                estimate={shippingEstimate}
                digitalPrice={digitalPrice}
                onChooseDigital={(fromGiftNotice) => {
                  if (fromGiftNotice) trackEvent("gift_deadline_digital_clicked", { layout: state.form.layout });
                  selectKind("digital");
                }}
              />
            ) : null}
          </div>
        ) : null}

        <div className="buy-modal-options-col">
          <section className="buy-modal-step">
            <h4 className="buy-modal-step-title">
              <span className="buy-modal-step-num">1.</span> Tamaño
            </h4>
            <div className="buy-modal-size-grid">
              {SIZE_OPTIONS.map((opt) => {
                // "desde": the unframed price, so step 1 never looks like it
                // adds up with the price shown in step 2.
                const price = formatCents(priceForCents(resolveVariantId(opt.layoutId, "poster", null)));
                const isSelected = opt.layoutId === state.form.layout;
                return (
                  <button
                    key={opt.layoutId}
                    type="button"
                    className={`buy-modal-size-card${isSelected ? " is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => handleLayoutChange(opt.layoutId)}
                  >
                    <span className="buy-modal-size-label">{opt.label}</span>
                    <span className="buy-modal-size-sublabel">{opt.sublabel}</span>
                    {price ? <span className="buy-modal-card-price">desde {price}</span> : null}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="buy-modal-step">
            <h4 className="buy-modal-step-title">
              <span className="buy-modal-step-num">2.</span> Presentación
            </h4>
            <div className="buy-modal-presentation-grid">
              <button
                type="button"
                className={`buy-modal-presentation-card${kind === "poster" ? " is-selected" : ""}`}
                onClick={() => selectKind("poster")}
                aria-pressed={kind === "poster"}
              >
                <strong>Solo lámina</strong>
                <span>Lista para tu marco</span>
                {formatCents(priceForCents(resolveVariantId(state.form.layout, "poster", null))) ? (
                  <span className="buy-modal-card-price">
                    {formatCents(priceForCents(resolveVariantId(state.form.layout, "poster", null)))}
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                className={`buy-modal-presentation-card${kind === "framed" ? " is-selected" : ""}`}
                onClick={() => selectKind("framed")}
                aria-pressed={kind === "framed"}
              >
                <strong>
                  Enmarcado <span className="buy-modal-recommended">Recomendado</span>
                </strong>
                <span>Llega montado, listo para colgar</span>
                {formatCents(priceForCents(framedVariantId)) ? (
                  <span className="buy-modal-card-price">
                    {formatCents(priceForCents(framedVariantId))}
                  </span>
                ) : null}
              </button>
            </div>
            {isDigital ? (
              <div className="buy-modal-digital-card is-selected">
                <span className="buy-modal-digital-text">
                  <strong>Has elegido solo el archivo digital</strong>
                  <span>PNG a 300 ppp, sin marca de agua. Lo imprimes tú.</span>
                </span>
                <span className="buy-modal-card-price">{digitalPrice}</span>
              </div>
            ) : null}
          </section>

          {kind === "framed" ? (
            <section className="buy-modal-step">
              <h4 className="buy-modal-step-title">
                <span className="buy-modal-step-num">3.</span> Marco
                <span className="buy-modal-step-note">— incluido en el precio</span>
              </h4>
              <div className="buy-modal-frame-grid">
                {FRAME_COLORS.map((color) => (
                  <FrameColorCard
                    key={color}
                    frameColor={color}
                    isSelected={frameColor === color}
                    soldOut={isSoldOut(variants, resolveVariantId(state.form.layout, "framed", color))}
                    onClick={() => setFrameColor(color)}
                  />
                ))}
              </div>
              {soldOut && variantId ? (
                <StockAlertForm
                  key={variantId}
                  variantId={variantId}
                  productName={`marco ${FRAME_COLOR_LABEL[frameColor].toLowerCase()} de ${sizeLabel}`}
                />
              ) : null}
            </section>
          ) : null}

          {offersExtras ? (
            <label className="buy-modal-second-city-toggle">
              <input
                type="checkbox"
                className="buy-modal-checkbox"
                checked={secondCityEnabled}
                onChange={handleToggleSecondCity}
              />
              <span className="buy-modal-checkbox-box" aria-hidden="true" />
              <span className="buy-modal-second-city-text">
                Añadir una segunda ciudad
                {secondCityPriceCents !== null ? ` · +${priceFormatter.format(secondCityPriceCents / 100)}` : ""}
                <small>Otro póster igual, con un {SECOND_CITY_DISCOUNT_PERCENT} % de descuento.</small>
              </span>
            </label>
          ) : null}

          {offersExtras && secondCityEnabled ? (
            <div className="buy-modal-second-city">
              {secondCity ? (
                <div className="buy-modal-second-city-chip">
                  <span>{secondCity.label}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setSecondCity(null);
                      setSecondCityQuery("");
                    }}
                    aria-label="Quitar segunda ciudad"
                    autoFocus // The chosen suggestion had the focus and is gone.
                  >
                    ×
                  </button>
                </div>
              ) : (
                <div
                  className="buy-modal-second-city-search"
                  onFocus={() => setSecondCityFocused(true)}
                  onBlur={(e) => {
                    // Tab goes from the field into the list: only leaving both hides it.
                    if (e.currentTarget.contains(e.relatedTarget)) return;
                    window.setTimeout(() => setSecondCityFocused(false), 150);
                  }}
                >
                  <input
                    type="text"
                    value={secondCityQuery}
                    onChange={(e) => setSecondCityQuery(e.target.value)}
                    placeholder="Busca la segunda ciudad…"
                    aria-label="Segunda ciudad"
                    className="buy-modal-second-city-input"
                  />
                  {secondCityFocused && locationSuggestions.length > 0 ? (
                    <ul className="buy-modal-second-city-suggestions">
                      {locationSuggestions.map((result) => (
                        <li key={result.id}>
                          <button type="button" onClick={() => handleSelectSecondCity(result)}>
                            {result.label}
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              )}
            </div>
          ) : null}

          {offersExtras && offersAddon ? (
            <label className="buy-modal-second-city-toggle buy-modal-addon-toggle">
              <input
                type="checkbox"
                className="buy-modal-checkbox"
                checked={digitalAddon}
                onChange={handleToggleAddon}
              />
              <span className="buy-modal-checkbox-box" aria-hidden="true" />
              <span className="buy-modal-second-city-text">
                Añadir el archivo digital · +{priceFormatter.format(addonCents / 100)}
                {/* The API unlocks the file of the first design only. */}
                <small>
                  {secondCityEnabled
                    ? `Solo el archivo de ${state.form.displayCity || state.form.location}, no el de la segunda ciudad. `
                    : ""}
                  PNG a 300 ppp. Te llega cuando el póster sale de imprenta.
                </small>
              </span>
            </label>
          ) : null}

          {needsConsent ? (
            <label className="buy-modal-second-city-toggle buy-modal-consent">
              <input
                type="checkbox"
                className="buy-modal-checkbox"
                checked={digitalConsent}
                onChange={() => setDigitalConsent((value) => !value)}
              />
              <span className="buy-modal-checkbox-box" aria-hidden="true" />
              <span className="buy-modal-consent-text">
                {isDigital
                  ? "Quiero descargar el archivo nada más pagar y entiendo que, por eso, pierdo el derecho de desistimiento de 14 días."
                  : "Quiero recibir el archivo digital al salir de imprenta y entiendo que, una vez enviado, pierdo el derecho de desistimiento sobre él."}
              </span>
            </label>
          ) : null}

          {isLoading ? <p className="buy-modal-status">Cargando precios…</p> : null}
          {catalogError ? <p className="buy-modal-error">{catalogError}</p> : null}
          {purchaseError ? <p className="buy-modal-error" role="alert">{purchaseError}</p> : null}

          <LatestReview />
          <SaveDesignForm thumbnailUrl={thumbnailUrl} />
        </div>
      </div>
      {lightboxOpen ? (
        <PosterLightbox {...preview} onChangeView={setViewMode} onClose={closeLightbox} />
      ) : null}
    </PickerModal>
  );
}
