import type { ShippingEstimate } from "../domain/types";

const priceFormatter = new Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" });

/** When the poster would arrive. Informative: the choice is made on Stripe's page. */
export default function DeliveryEstimate({ estimate }: { estimate: ShippingEstimate | null }) {
  if (!estimate?.normal) return null;
  return (
    <section className="buy-modal-delivery">
      <h4>Entrega estimada</h4>
      <dl>
        <div>
          <dt>Envío normal · incluido</dt>
          <dd>{estimate.normal}</dd>
        </div>
        {estimate.express ? (
          <div>
            <dt>Envío exprés · +{priceFormatter.format(estimate.expressCents / 100)}</dt>
            <dd>{estimate.express}</dd>
          </div>
        ) : null}
      </dl>
      {estimate.express ? <p>Eliges el envío en la página de pago.</p> : null}
    </section>
  );
}
