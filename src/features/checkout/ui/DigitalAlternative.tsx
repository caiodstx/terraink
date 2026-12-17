import { giftDeadlineNotice } from "../domain/giftDeadline";
import type { ShippingEstimate } from "../domain/types";

interface DigitalAlternativeProps {
  estimate: ShippingEstimate | null;
  digitalPrice: string;
  onChooseDigital: (fromGiftNotice: boolean) => void;
}

/**
 * The only place that offers the file on its own. All year, one quiet line;
 * near Christmas, when the printed poster may be late, the way out.
 */
export default function DigitalAlternative({ estimate, digitalPrice, onChooseDigital }: DigitalAlternativeProps) {
  // sv-SE writes dates as YYYY-MM-DD.
  const notice = giftDeadlineNotice(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }), estimate);
  if (!notice) {
    return (
      <button type="button" className="buy-modal-digital-link" onClick={() => onChooseDigital(false)}>
        ¿Prefieres imprimirlo tú? <span>Archivo digital · {digitalPrice}</span>
      </button>
    );
  }

  const neither = notice.missed === "Navidad" && !notice.reyes;
  return (
    <section className="buy-modal-delivery buy-modal-gift-deadline">
      <p>
        <strong>¿Es para regalar?</strong> No podemos asegurar que llegue para {notice.missed}
        {neither ? " ni para Reyes" : ""}.
        {notice.reyes
          ? ` Para Reyes sí, según la fecha estimada del envío ${notice.reyes === "express" ? "exprés" : "normal"}.`
          : ""}
      </p>
      <button type="button" onClick={() => onChooseDigital(true)}>
        Archivo digital · {digitalPrice}
        <small>Llega por correo al pagar y lo imprimes tú</small>
      </button>
    </section>
  );
}
