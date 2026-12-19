import { useEffect, useRef, type RefObject } from "react";

const FOCUSABLE =
  "a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

/** With one window over another, only the one the customer sees gets the keys. */
function isOnTop(dialog: HTMLElement): boolean {
  const box = dialog.getBoundingClientRect();
  return dialog.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2));
}

/**
 * Keyboard focus of a modal window: goes in when it opens, stays in with Tab
 * and Shift+Tab, and returns to where it was on closing. Escape calls
 * `onClose`; leave it out for a window that can't be dismissed. Put the
 * returned ref on the element with role="dialog".
 */
export function useModalFocus<T extends HTMLElement = HTMLDivElement>(
  open: boolean,
  onClose?: () => void,
): RefObject<T> {
  const dialogRef = useRef<T>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!open || !dialog) return undefined;

    const opener = document.activeElement as HTMLElement | null;
    // The window itself, not its first field: that would open the on-screen
    // keyboard on phones.
    dialog.tabIndex = -1;
    dialog.style.outline = "none";
    if (isOnTop(dialog)) dialog.focus({ preventScroll: true });

    function handleKeyDown(event: KeyboardEvent) {
      if ((event.key !== "Tab" && event.key !== "Escape") || !isOnTop(dialog)) return;
      // Or the window below, on top once this one closes, would close too.
      event.stopImmediatePropagation();

      if (event.key === "Escape") {
        onCloseRef.current?.();
        return;
      }

      const active = document.activeElement;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (item) => item.getClientRects().length > 0,
      );
      const ahead = event.shiftKey ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
      const staysInside =
        dialog.contains(active) && items.some((item) => active.compareDocumentPosition(item) & ahead);
      if (staysInside) return;

      event.preventDefault();
      (items[event.shiftKey ? items.length - 1 : 0] ?? dialog).focus();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      opener?.focus({ preventScroll: true });
    };
  }, [open]);

  return dialogRef;
}
