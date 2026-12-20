import { useEffect, useRef, useState } from "react";
import {
  LocationIcon,
  ThemeIcon,
  LayoutIcon,
  LayersIcon,
  MarkersIcon,
  RouteIcon,
  StyleIcon,
  MoreIcon,
} from "./Icons";

export type MobileTab =
  | "location"
  | "theme"
  | "layout"
  | "style"
  | "layers"
  | "markers"
  | "routes";

const tabs: {
  id: MobileTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "location", label: "Ubicación", Icon: LocationIcon },
  { id: "theme", label: "Estilo", Icon: ThemeIcon },
  { id: "layout", label: "Formato", Icon: LayoutIcon },
  { id: "style", label: "Texto", Icon: StyleIcon },
  { id: "layers", label: "Capas", Icon: LayersIcon },
  { id: "markers", label: "Marcadores", Icon: MarkersIcon },
  { id: "routes", label: "Rutas", Icon: RouteIcon },
];

// "Más" groups the less used panels so the bar has five fixed tabs and
// never needs to scroll sideways (the old strip clipped its last labels).
const PRIMARY_TABS: MobileTab[] = ["location", "theme", "layout", "style"];
const MORE_TABS: MobileTab[] = ["layers", "markers", "routes"];

interface MobileNavBarProps {
  activeTab: MobileTab;
  drawerOpen: boolean;
  isLocationVisible: boolean;
  onTabChange: (tab: MobileTab) => void;
}

export default function MobileNavBar({
  activeTab,
  drawerOpen,
  isLocationVisible,
  onTabChange,
}: MobileNavBarProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!moreOpen) return;
    const close = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [moreOpen]);

  const isTabActive = (id: MobileTab) =>
    id === "location" ? isLocationVisible : drawerOpen && activeTab === id;
  const moreActive = MORE_TABS.some(isTabActive);

  const renderTab = (id: MobileTab) => {
    const tab = tabs.find((t) => t.id === id)!;
    const { Icon } = tab;
    const active = isTabActive(id);
    return (
      <button
        key={id}
        type="button"
        className={`mobile-nav-tab${active ? " is-active" : ""}`}
        onClick={() => {
          setMoreOpen(false);
          onTabChange(id);
        }}
        aria-current={id !== "location" && active ? "page" : undefined}
        aria-pressed={id === "location" ? isLocationVisible : undefined}
      >
        <Icon className="mobile-nav-icon" />
        <span className="mobile-nav-label">{tab.label}</span>
      </button>
    );
  };

  return (
    <div className="mobile-nav-wrapper" ref={wrapperRef}>
      {moreOpen ? (
        <div className="mobile-nav-more-menu" role="menu" aria-label="Más opciones">
          {MORE_TABS.map((id) => {
            const tab = tabs.find((t) => t.id === id)!;
            const { Icon } = tab;
            return (
              <button
                key={id}
                type="button"
                role="menuitem"
                className={`mobile-nav-more-item${isTabActive(id) ? " is-active" : ""}`}
                onClick={() => {
                  setMoreOpen(false);
                  onTabChange(id);
                }}
              >
                <Icon className="mobile-nav-icon" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      ) : null}
      <nav className="mobile-nav" aria-label="Navegación">
        <div className="mobile-nav-tabs">
          {PRIMARY_TABS.map(renderTab)}
          <button
            type="button"
            className={`mobile-nav-tab${moreActive || moreOpen ? " is-active" : ""}`}
            aria-haspopup="menu"
            aria-expanded={moreOpen}
            onClick={() => setMoreOpen((open) => !open)}
          >
            <MoreIcon className="mobile-nav-icon" />
            <span className="mobile-nav-label">Más</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
