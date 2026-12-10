import { REVIEWS } from "@/data/reviews";

function Stars({ rating }: { rating: number }) {
  return (
    <span className="lp-review-stars" role="img" aria-label={`${rating} de 5 estrellas`}>
      {"★".repeat(rating)}
      <span className="lp-review-stars-off">{"★".repeat(5 - rating)}</span>
    </span>
  );
}

// Renders nothing with fewer than 2 real reviews — no filler/placeholder
// content standing in for testimonials that don't exist yet. Reviews come
// from the post-delivery email (/opinion) and are copied into
// src/data/reviews.ts by hand, only with the customer's publish consent.
export default function ReviewsSection() {
  if (REVIEWS.length < 2) return null;

  return (
    <section className="lp-band" aria-labelledby="resenas-title">
      <div className="lp-wrap">
        <div className="lp-section-head" data-reveal>
          <h2 id="resenas-title">Lo que dicen quienes ya lo tienen colgado</h2>
        </div>
        <div className="lp-reviews">
          {REVIEWS.map((review, index) => (
            <figure key={index} className="lp-review" data-reveal>
              <Stars rating={review.rating} />
              <blockquote>«{review.text}»</blockquote>
              <figcaption>{review.city}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
