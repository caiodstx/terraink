import { giftDeadlineNotice } from "../domain/giftDeadline";
import type { ShippingEstimate } from "../domain/types";

interface GiftDeadlineNoticeProps {
  estimate: ShippingEstimate | null;
  digitalPrice: string;
  onChooseDigital: () => void;
}

/** Near Christmas, when the printed poster may be late: the file is the one that arrives. */
export default function GiftDeadlineNotice({ estimate, digitalPrice, onChooseDigital }: GiftDeadlineNoticeProps) {
  // sv-SE writes dates as YYYY-MM-DD.
  const notice = giftDeadlineNotice(new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Madrid" }), estimate);
  if (!notice) return null;

  const neither = notice.missed === "Navidad" && !notice.reyes;
  return (
    <section className="buy-modal-delivery buy-modal-gift-deadline">
      <h4>¿Es para regalar?</h4>
      <p>
        No podemos asegurar que el póster impreso llegue para {notice.missed}
        {neither ? " ni para Reyes" : ""}.
        {notice.reyes
          ? ` Para Reyes sí llegaría con el envío ${notice.reyes === "express" ? "exprés" : "normal"}, según la fecha estimada.`
          : ""}
      </p>
      <p>Si lo necesitas antes, el archivo digital te llega por correo al pagar y lo imprimes tú.</p>
      <button type="button" onClick={onChooseDigital}>
        Elegir el archivo digital · {digitalPrice}
      </button>
    </section>
  );
}
