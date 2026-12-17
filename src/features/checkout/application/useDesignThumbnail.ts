import { useEffect, useState } from "react";
import { useExport } from "@/features/export/application/useExport";

/** Low-res, unwatermarked snapshot of the current design — for UI chrome
 * like the frame-color mockup in the buy modal, never for saving/download. */
export function useDesignThumbnail(enabled: boolean): string | null {
  const { exportPoster } = useExport();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;

    void exportPoster("png", { quality: "thumbnail", download: false }).then((blob) => {
      if (!cancelled && blob) setUrl(URL.createObjectURL(blob));
    });

    return () => {
      cancelled = true;
    };
  }, [enabled, exportPoster]);

  // Each picture is kept until the next one replaces it: a resize or a turn
  // of the phone makes a new one, which takes a few seconds.
  useEffect(() => {
    if (!url) return undefined;
    return () => URL.revokeObjectURL(url);
  }, [url]);

  return url;
}
