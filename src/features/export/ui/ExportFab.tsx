import { useExport } from "@/features/export/application/useExport";
import { DownloadIcon, LoaderIcon } from "@/shared/ui/Icons";

interface ExportFabProps {
  isMobile: boolean;
}

export default function ExportFab({ isMobile }: ExportFabProps) {
  const { isExporting, exportPreview } = useExport();
  // On mobile it sits in the fixed action band next to "Comprar póster"
  // (editor-light.css), so it no longer hides itself near the footer.
  const triggerClass = isMobile ? "mobile-export-fab-trigger" : "export-fab-trigger-desktop";

  return (
    <button
      type="button"
      className={triggerClass}
      aria-label={
        isExporting
          ? "Generando vista previa…"
          : "Descargar vista previa gratuita (baja resolución, con marca de agua)"
      }
      title="Vista previa gratuita (baja resolución, con marca de agua)"
      onClick={() => void exportPreview()}
      disabled={isExporting}
    >
      {isExporting ? (
        <LoaderIcon className="is-spinning" />
      ) : (
        <DownloadIcon />
      )}
      {!isMobile && (
        <span aria-live="polite">
          {isExporting ? "Generando vista previa…" : "Descargar vista previa"}
        </span>
      )}
    </button>
  );
}
