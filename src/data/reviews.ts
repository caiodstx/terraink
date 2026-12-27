export interface Review {
  city: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
}

// Real customer reviews only — never placeholder/fabricated testimonials.
// ReviewsSection.tsx renders nothing below 2 entries. The Product in index.html
// has no aggregateRating: add it there once there are at least 3.
export const REVIEWS: Review[] = [];
