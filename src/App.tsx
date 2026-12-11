import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import LandingPage from "@/features/landing/ui/LandingPage";
import LegalModalHost from "@/features/legal/ui/LegalModalHost";
import { loadEditorRoute } from "./editorPreload";

// Only the landing is in the entry chunk. Every other route loads on
// demand, so "/" never downloads the editor (MapLibre) or the order pages.
// scripts/prerender-landing.mjs adds modulepreload hints for the editor
// chunks to app-shell.html, so /crear doesn't pay an extra round trip.
// The landing preloads it when a link to /crear is pointed at
// (editorPreload.ts).
const EditorRoute = lazy(loadEditorRoute);
const ThankYouPage = lazy(() => import("@/features/checkout/ui/ThankYouPage"));
const CancelledPage = lazy(() => import("@/features/checkout/ui/CancelledPage"));
const ReviewPage = lazy(() => import("@/features/reviews/ui/ReviewPage"));

export default function App() {
  return (
    <BrowserRouter>
      {/* null fallback = same as before: the SPA shell stays empty until
          the route's code has arrived. */}
      <Suspense fallback={null}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/crear" element={<EditorRoute />} />
          <Route path="/pedido/gracias" element={<ThankYouPage />} />
          <Route path="/pedido/cancelado" element={<CancelledPage />} />
          <Route path="/opinion" element={<ReviewPage />} />
        </Routes>
      </Suspense>
      <LegalModalHost />
    </BrowserRouter>
  );
}
