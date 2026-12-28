export interface Review {
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  /** Both as the customer signed it; either can be missing. */
  name?: string;
  city?: string;
}

// Real customer reviews only — never placeholder/fabricated testimonials.
// Newest first, and with publish consent, the bad ones too: picking only the
// good ones is misleading advertising. The API emails each one to contacto@.
// LatestReview.tsx (purchase window) needs 1 entry, ReviewsSection.tsx 2. The
// Product in index.html has no aggregateRating: add it once there are 3.
export const REVIEWS: Review[] = [];
