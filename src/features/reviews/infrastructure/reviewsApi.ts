import { fetchAdapter } from "@/core/http/fetchAdapter";
import { API_BASE_URL } from "@/core/config";

export interface ReviewDraft {
  rating: number;
  text: string;
  displayName: string;
  city: string;
  publishConsent: boolean;
}

export interface ReviewContext {
  firstName: string | null;
  productLabel: string | null;
  review: Partial<ReviewDraft> | null;
}

export class ReviewLinkNotFoundError extends Error {}

export async function fetchReviewContext(token: string): Promise<ReviewContext> {
  const res = await fetchAdapter.get(`${API_BASE_URL}/reviews/${encodeURIComponent(token)}`);
  if (res.status === 404) throw new ReviewLinkNotFoundError();
  if (!res.ok) throw new Error(`No se pudo cargar la reseña (${res.status}).`);
  return res.json();
}

export async function submitReview(token: string, draft: ReviewDraft): Promise<void> {
  const res = await fetchAdapter.post(`${API_BASE_URL}/reviews/${encodeURIComponent(token)}`, JSON.stringify(draft), {
    headers: { "Content-Type": "application/json" },
  });
  if (res.status === 404) throw new ReviewLinkNotFoundError();
  if (!res.ok) throw new Error(`No se pudo guardar tu opinión (${res.status}).`);
}
