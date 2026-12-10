import { useState } from "react";

export interface FaqItem {
  question: string;
  answer: string;
}

// Accordion animated with grid-template-rows 0fr → 1fr (no height
// measuring). Every answer stays in the DOM, so the prerendered HTML and
// crawlers see the full text that the FAQPage JSON-LD repeats.
export default function FaqList({ items }: { items: FaqItem[] }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="lp-faq">
      {items.map(({ question, answer }, index) => {
        const isOpen = open === index;
        const id = `faq-${index}`;
        return (
          <div key={question} className={`lp-faq-item${isOpen ? " is-open" : ""}`}>
            <h3 className="lp-faq-q">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={id}
                onClick={() => setOpen(isOpen ? null : index)}
              >
                <span>{question}</span>
                <span className="lp-faq-plus" aria-hidden="true" />
              </button>
            </h3>
            <div className="lp-faq-a" id={id} role="region" aria-label={question}>
              <div className="lp-faq-a-inner">
                <p>{answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
