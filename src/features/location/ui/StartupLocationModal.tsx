import { isRestoringDesign } from "@/features/poster/infrastructure/savedDesign";
import { useEffect, useState } from "react";
import {
  DEFAULT_CITY,
  DEFAULT_COUNTRY,
  DEFAULT_DISTANCE_METERS,
  DEFAULT_LAT,
  DEFAULT_LON,
} from "@/core/config";
import { geocodeLocation, reverseGeocodeCoordinates } from "@/core/services";
import { GEOLOCATION_TIMEOUT_MS } from "@/features/map/infrastructure";
import {
  getGeolocationFailureMessage,
  readCityDeepLink,
  requestCurrentPositionWithRetry,
} from "@/features/location/infrastructure";
import { useModalFocus } from "@/shared/hooks/useModalFocus";
import { usePageScrollLock } from "@/shared/hooks/usePageScrollLock";
import { MyLocationIcon } from "@/shared/ui/Icons";
import { usePosterDispatch } from "@/features/poster/ui/PosterContext";
import { useLocationAutocomplete } from "@/features/location/application/useLocationAutocomplete";
import type { SearchResult } from "@/features/location/domain/types";

const CLOSE_ANIMATION_MS = 220;
const DEFAULT_LOCATION_LABEL = "Madrid, Comunidad de Madrid, España";

interface PendingLocation {
  label: string;
  lat: number;
  lon: number;
  city: string;
  country: string;
  continent: string;
}

interface StartupLocationModalProps {
  onComplete?: () => void;
}

export default function StartupLocationModal({
  onComplete,
}: StartupLocationModalProps) {
  const { dispatch } = usePosterDispatch();
  // Skipped entirely when arriving from a city SEO page's deep link
  // (?lat=&lon=&city=&country=) — useGeolocation already applies that
  // location, so asking again here would just override it back to Madrid
  // the moment the user confirms an empty input.
  const [isOpen, setIsOpen] = useState(() => !readCityDeepLink() && !isRestoringDesign());
  usePageScrollLock(isOpen);
  const dialogRef = useModalFocus(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const [locationInput, setLocationInput] = useState("");
  const [isInputFocused, setIsInputFocused] = useState(false);
  const [pendingLocation, setPendingLocation] = useState<PendingLocation | null>(null);
  const [isResolving, setIsResolving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const { locationSuggestions, isLocationSearching, clearLocationSuggestions, searchNow } =
    useLocationAutocomplete(locationInput, isInputFocused);

  const showSuggestions = isInputFocused && locationSuggestions.length > 0;

  const closeModal = () => {
    setIsClosing(true);
    window.setTimeout(() => {
      setIsOpen(false);
      onComplete?.();
    }, CLOSE_ANIMATION_MS);
  };

  const applyResolvedLocation = (location: PendingLocation | null) => {
    if (!location) {
      dispatch({ type: "SET_USER_LOCATION", location: null });
      dispatch({
        type: "SET_FORM_FIELDS",
        resetDisplayNameOverrides: true,
        fields: {
          location: DEFAULT_LOCATION_LABEL,
          latitude: DEFAULT_LAT.toFixed(6),
          longitude: DEFAULT_LON.toFixed(6),
          distance: String(DEFAULT_DISTANCE_METERS),
          displayCity: DEFAULT_CITY,
          displayCountry: DEFAULT_COUNTRY,
          displayContinent: "Europe",
        },
      });
      return;
    }

    dispatch({
      type: "SET_FORM_FIELDS",
      resetDisplayNameOverrides: true,
      fields: {
        location: location.label,
        latitude: location.lat.toFixed(6),
        longitude: location.lon.toFixed(6),
        distance: String(DEFAULT_DISTANCE_METERS),
        displayCity: location.city,
        displayCountry: location.country,
        displayContinent: location.continent,
      },
    });
    dispatch({
      type: "SET_USER_LOCATION",
      location: {
        id: `startup:${location.lat.toFixed(6)},${location.lon.toFixed(6)}`,
        label: location.label,
        city: location.city,
        country: location.country,
        continent: location.continent,
        lat: location.lat,
        lon: location.lon,
      },
    });
  };

  const handleUseMyLocation = () => {
    if (isResolving) {
      return;
    }

    setIsResolving(true);
    setErrorMessage("");
    void (async () => {
      const positionResult = await requestCurrentPositionWithRetry({
        timeoutMs: GEOLOCATION_TIMEOUT_MS,
        maxAttempts: 2,
      });

      if ("reason" in positionResult) {
        setErrorMessage(
          getGeolocationFailureMessage(positionResult.reason, {
            includeManualFallback: true,
          }),
        );
        setIsResolving(false);
        return;
      }

      const { lat, lon } = positionResult;
      try {
        const resolved = await reverseGeocodeCoordinates(lat, lon);
        const pending: PendingLocation = {
          label:
            String(resolved.label ?? "").trim() ||
            `${lat.toFixed(6)}, ${lon.toFixed(6)}`,
          lat,
          lon,
          city: String(resolved.city ?? "").trim(),
          country: String(resolved.country ?? "").trim(),
          continent: String(resolved.continent ?? "").trim(),
        };
        setPendingLocation(pending);
        setLocationInput(pending.label);
      } catch {
        const label = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
        const pending: PendingLocation = {
          label,
          lat,
          lon,
          city: "",
          country: "",
          continent: "",
        };
        setPendingLocation(pending);
        setLocationInput(label);
      } finally {
        setIsResolving(false);
      }
    })();
  };

  const onSuggestionSelect = (suggestion: SearchResult) => {
    setPendingLocation({
      label: suggestion.label,
      lat: suggestion.lat,
      lon: suggestion.lon,
      city: suggestion.city,
      country: suggestion.country,
      continent: String(suggestion.continent ?? "").trim(),
    });
    setLocationInput(suggestion.label);
    setIsInputFocused(false);
    clearLocationSuggestions();
  };

  const handleConfirm = async () => {
    if (isResolving) {
      return;
    }

    setIsResolving(true);
    setErrorMessage("");

    const query = locationInput.trim();
    if (!query) {
      applyResolvedLocation(null);
      closeModal();
      setIsResolving(false);
      return;
    }

    if (pendingLocation && pendingLocation.label === query) {
      applyResolvedLocation(pendingLocation);
      closeModal();
      setIsResolving(false);
      return;
    }

    try {
      const resolved = await geocodeLocation(query);
      applyResolvedLocation({
        label: resolved.label,
        lat: resolved.lat,
        lon: resolved.lon,
        city: resolved.city,
        country: resolved.country,
        continent: String(resolved.continent ?? "").trim(),
      });
      closeModal();
    } catch {
      setErrorMessage("No encontramos ese lugar. Prueba con otro nombre.");
    } finally {
      setIsResolving(false);
    }
  };

  // Tab goes from the field into the list: only leaving both hides it.
  const handleSearchBlur = (event: React.FocusEvent) => {
    if (event.relatedTarget?.closest(".startup-location-suggestions")) return;
    setTimeout(() => setIsInputFocused(false), 120);
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      ref={dialogRef}
      className={`startup-location-modal${isClosing ? " is-closing" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="startup-location-title"
    >
      <div className="startup-location-logo-wrap" aria-hidden="true">
        <img className="startup-location-logo" src="/assets/logo-calles.svg" alt="" />
        <p className="startup-location-app-name">Mapagrama</p>
      </div>

      <div className="startup-location-card is-visible">
        <p className="startup-location-title" id="startup-location-title">
          Elige una ubicación
        </p>
        <input
          type="text"
          className="startup-location-input"
          value={locationInput}
          onChange={(event) => {
            setLocationInput(event.target.value);
            setPendingLocation(null);
            // Restore focus state when user types after selecting a suggestion
            // (DOM focus may still be on the input, so onFocus won't re-fire).
            if (!isInputFocused) setIsInputFocused(true);
          }}
          onFocus={() => setIsInputFocused(true)}
          onBlur={handleSearchBlur}
          onKeyDown={(e) => { if (e.key === "Enter") void searchNow(e.currentTarget.value); }}
          placeholder="Escribe una ciudad o un lugar"
          autoComplete="off"
        />
        {showSuggestions ? (
          <ul className="startup-location-suggestions" role="listbox" onBlur={handleSearchBlur}>
            {locationSuggestions.map((suggestion) => (
              <li key={suggestion.id}>
                <button
                  type="button"
                  className="startup-location-suggestion"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    onSuggestionSelect(suggestion);
                  }}
                  onClick={() => onSuggestionSelect(suggestion)}
                >
                  {suggestion.label}
                </button>
              </li>
            ))}
            {isLocationSearching ? (
              <li className="startup-location-suggestion-status">Searching...</li>
            ) : null}
          </ul>
        ) : null}
        <button
          type="button"
          className="startup-location-action startup-location-action--geo"
          onClick={handleUseMyLocation}
          disabled={isResolving}
        >
          <MyLocationIcon />
          <span>{isResolving ? "Locating..." : "Usar mi ubicación"}</span>
        </button>
        <button
          type="button"
          className="startup-location-action startup-location-action--confirm"
          onClick={() => void handleConfirm()}
          disabled={isResolving}
        >
          OK
        </button>
        {errorMessage ? (
          <p className="startup-location-error" role="status">
            {errorMessage}
          </p>
        ) : null}
      </div>
    </div>
  );
}
