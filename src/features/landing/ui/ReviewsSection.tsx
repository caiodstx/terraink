import { REVIEWS } from "@/data/reviews";
import ReviewQuote from "@/features/reviews/ui/ReviewQuote";

// Renders nothing with fewer than 2 real reviews — no filler/placeholder
// content standing in for testimonials that don't exist yet. Reviews come
// from the review email (/opinion) and are copied into src/data/reviews.ts
// by hand, only with the customer's publish consent.
export default function ReviewsSection() {
  if (REVIEWS.length < 2) return null;

  return (
    <section className="lp-band" aria-labelledby="resenas-title">
      <div className="lp-wrap">
        <div className="lp-section-head" data-reveal>
          <h2 id="resenas-title">Lo que dicen nuestros clientes</h2>
        </div>
        <div className="lp-reviews">
          {REVIEWS.map((review, index) => (
            <ReviewQuote key={index} review={review} className="lp-review" />
          ))}
        </div>
        {/* Spanish consumer law: say how we know they are real, and any incentive. */}
        <p className="lp-reviews-note">
          Pedimos la opinión por correo a cada cliente después de su compra y publicamos las que nos autorizan. En ese
          correo va un 15 % de descuento para otro mapa, opinen o no.
        </p>
      </div>
    </section>
  );
}
