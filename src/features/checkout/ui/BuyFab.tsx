interface BuyFabProps {
  isMobile: boolean;
  onClick: () => void;
}

// Cheapest product (30×40 lámina). A fixed "desde" price rather than the
// live catalog so the button never renders empty or jumps while it loads;
// the modal shows the exact price of each option.
const FROM_PRICE_LABEL = "desde 29 €";

/**
 * The editor's main action, always visible and always with text + price:
 * a bare cart icon on mobile was not understood as "buy".
 */
export default function BuyFab({ isMobile, onClick }: BuyFabProps) {
  const triggerClass = isMobile ? "mobile-buy-fab-trigger" : "buy-fab-trigger-desktop";

  return (
    <button type="button" className={triggerClass} onClick={onClick}>
      <span className="buy-fab-label">Comprar póster</span>
      <span className="buy-fab-price">· {FROM_PRICE_LABEL}</span>
      <span className="buy-fab-arrow" aria-hidden="true">
        →
      </span>
    </button>
  );
}
