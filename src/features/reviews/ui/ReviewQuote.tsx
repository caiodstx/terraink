import type { Review } from "@/data/reviews";

/** Every review comes from the link in an order's email: that is what "verificada" means. */
export default function ReviewQuote({ review, className }: { review: Review; className: string }) {
  const signature = [review.name, review.city].filter(Boolean).join(", ");
  return (
    <figure className={className} data-reveal>
      <span className="review-quote-stars" role="img" aria-label={`${review.rating} de 5 estrellas`}>
        {"★".repeat(review.rating)}
        <span className="review-quote-stars-off">{"★".repeat(5 - review.rating)}</span>
      </span>
      <blockquote>«{review.text}»</blockquote>
      <figcaption>{signature ? `${signature} · ` : ""}Compra verificada</figcaption>
    </figure>
  );
}
