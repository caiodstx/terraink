import { useEffect } from "react";
import { AppProviders } from "@/core/AppProviders";
import AppShell from "@/shared/ui/AppShell";
import "@/styles/editor-fonts.css";

// The /crear editor, kept in its own module so App.tsx can load it with
// React.lazy: everything under AppShell (MapLibre, ~1 MB) then ships in
// separate chunks that the landing never downloads.
//
// Desktop CSS locks the viewport (no page scroll) for the full-screen
// editor experience, scoped to this class — other routes (landing, order
// result pages) need normal document scroll. See styles/desktop.css.
export default function EditorRoute() {
  useEffect(() => {
    document.documentElement.classList.add("route-editor");
    return () => document.documentElement.classList.remove("route-editor");
  }, []);

  return (
    <AppProviders>
      <AppShell />
    </AppProviders>
  );
}
