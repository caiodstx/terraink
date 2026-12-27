import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { AppProviders } from "@/core/AppProviders";
import AppShell from "@/shared/ui/AppShell";
import OpenSentDesign from "@/features/poster/ui/OpenSentDesign";
import { SENT_DESIGN_PARAM } from "@/features/poster/infrastructure/sentDesignApi";
import "@/styles/editor.css";

// The /crear editor, kept in its own module so App.tsx can load it with
// React.lazy: everything under AppShell (MapLibre, ~1 MB) then ships in
// separate chunks that the landing never downloads.
//
// Desktop CSS locks the viewport (no page scroll) for the full-screen
// editor experience, scoped to this class — other routes (landing, order
// result pages) need normal document scroll. See styles/desktop.css.
export default function EditorRoute() {
  // The link in the "Tu diseño guardado" email. Opening it takes this
  // parameter away, and the editor starts with the design already there.
  const sentDesignId = useSearchParams()[0].get(SENT_DESIGN_PARAM);

  useEffect(() => {
    document.documentElement.classList.add("route-editor");
    return () => document.documentElement.classList.remove("route-editor");
  }, []);

  if (sentDesignId) return <OpenSentDesign id={sentDesignId} />;

  return (
    <AppProviders>
      <AppShell />
    </AppProviders>
  );
}
