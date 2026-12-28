import { REVIEWS } from "@/data/reviews";
import ReviewQuote from "./ReviewQuote";

/** The newest review, whatever its rating, for the purchase window. */
export default function LatestReview() {
  return REVIEWS[0] ? <ReviewQuote review={REVIEWS[0]} className="buy-modal-review" /> : null;
}
