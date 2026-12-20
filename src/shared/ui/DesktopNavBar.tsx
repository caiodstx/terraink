import {
  LocationIcon,
  ThemeIcon,
  LayoutIcon,
  LayersIcon,
  MarkersIcon,
  RouteIcon,
  StyleIcon,
  SettingsIcon,
} from "./Icons";
import type { MobileTab } from "./MobileNavBar";

const tabs: {
  id: MobileTab;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "theme", label: "Estilo", Icon: ThemeIcon },
  { id: "layout", label: "Formato", Icon: LayoutIcon },
  { id: "style", label: "Texto", Icon: StyleIcon },
  { id: "layers", label: "Capas", Icon: LayersIcon },
  { id: "markers", label: "Marcadores", Icon: MarkersIcon },
  { id: "routes", label: "Rutas", Icon: RouteIcon },
];

interface DesktopNavBarProps {
  activeTab: MobileTab;
  panelOpen: boolean;
  onTabChange: (tab: MobileTab) => void;
  isLocationVisible: boolean;
  onLocationToggle: () => void;
}

export default function DesktopNavBar({
  activeTab,
  panelOpen,
  onTabChange,
  isLocationVisible,
  onLocationToggle,
}: DesktopNavBarProps) {
  return (
    <nav className="desktop-nav-bar" aria-label="Secciones de ajustes">
      <button
        type="button"
        className={`desktop-nav-tab${isLocationVisible ? " is-active" : ""}`}
        onClick={onLocationToggle}
        title={isLocationVisible ? "Ocultar barra de ubicación" : "Mostrar barra de ubicación"}
        aria-label={isLocationVisible ? "Ocultar barra de ubicación" : "Mostrar barra de ubicación"}
        aria-pressed={isLocationVisible}
      >
        <LocationIcon className="desktop-nav-icon" />
        <span className="desktop-nav-label">Ubicación</span>
      </button>

      {tabs.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          className={`desktop-nav-tab${panelOpen && activeTab === id ? " is-active" : ""}`}
          onClick={() => onTabChange(id)}
          title={label}
          aria-label={label}
          aria-current={panelOpen && activeTab === id ? "page" : undefined}
        >
          <Icon className="desktop-nav-icon" />
          <span className="desktop-nav-label">{label}</span>
        </button>
      ))}

      <button
        type="button"
        className="desktop-nav-tab desktop-nav-tab--settings"
        aria-label="Ajustes"
        disabled
      >
        <SettingsIcon className="desktop-nav-icon" />
        <span className="desktop-nav-label">Ajustes</span>
      </button>
    </nav>
  );
}
