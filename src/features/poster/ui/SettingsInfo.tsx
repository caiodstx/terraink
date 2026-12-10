interface SettingsInfoProps {
  location: string;
  theme: string;
  layout: string;
  posterSize: string;
  markers: string;
  coordinates: string;
}

export default function SettingsInfo({
  location,
  theme,
  layout,
  posterSize,
  markers,
  coordinates,
}: SettingsInfoProps) {
  const rows = [
    { label: "Ubicación", value: location },
    { label: "Estilo", value: theme },
    { label: "Formato", value: layout },
    { label: "Tamaño", value: posterSize },
    { label: "Marcadores", value: markers },
    { label: "Coordenadas", value: coordinates },
  ];

  return (
    <section className="settings-info-card" aria-label="Ajustes actuales">
      <h3 className="settings-info-title">Tu diseño</h3>
      <dl className="settings-info-list">
        {rows.map((row) => (
          <div key={row.label} className="settings-info-row">
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
