import { createPortal } from "react-dom";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import rehypeSanitize from "rehype-sanitize";
import { useModalFocus } from "@/shared/hooks/useModalFocus";
import { CloseIcon } from "@/shared/ui/Icons";
import { useLegalDoc } from "@/features/legal/application/useLegalDoc";
import type { LegalDocType } from "@/features/legal/application/legalDoc";

const TITLES: Record<LegalDocType, string> = {
  privacy: "Política de Privacidad",
  imprint: "Aviso Legal",
  terms: "Condiciones de Venta",
  withdrawal: "Política de Desistimiento",
};

interface LegalModalProps {
  doc: LegalDocType;
  onClose: () => void;
}

export default function LegalModal({ doc, onClose }: LegalModalProps) {
  const { text, loading, error } = useLegalDoc(doc);
  const dialogRef = useModalFocus(true, onClose);

  return createPortal(
    <div className="picker-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        className="picker-modal legal-modal"
        role="dialog"
        aria-modal="true"
        aria-label={TITLES[doc]}
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          className="legal-modal__close"
          onClick={onClose}
          aria-label="Cerrar"
        >
          <CloseIcon />
        </button>
        {/* Focusable, to scroll the text with the keyboard. */}
        <div className="legal-modal__body" tabIndex={0}>
          {loading && <p className="legal-modal__status">Cargando…</p>}
          {error && (
            <p className="legal-modal__status">
              No se pudo cargar este documento — inténtalo de nuevo más tarde.
            </p>
          )}
          {text && (
            <div className="legal-modal__content">
              <ReactMarkdown
                remarkPlugins={[remarkBreaks]}
                rehypePlugins={[rehypeSanitize]}
              >
                {text}
              </ReactMarkdown>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
