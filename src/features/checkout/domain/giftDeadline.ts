import type { ShippingEstimate } from "./types";

export interface GiftDeadlineNotice {
  /** The next date that a printed poster may not make. */
  missed: "Navidad" | "Reyes";
  /** Cheapest shipping that still makes Reyes, or null when none does. */
  reyes: "normal" | "express" | null;
}

const NOTICE_DAYS = 21;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * For the three weeks before Christmas and Reyes: whether a poster ordered
 * today could arrive late, going by the last day of the estimates. Dates are
 * YYYY-MM-DD. null when it arrives on time or there are no dates.
 */
export function giftDeadlineNotice(
  today: string,
  estimate: ShippingEstimate | null,
): GiftDeadlineNotice | null {
  const normalBy = estimate?.normalBy ?? null;
  const expressBy = estimate?.expressBy ?? null;
  const fastest = expressBy ?? normalBy;
  if (!fastest) return null;

  const year = Number(today.slice(0, 4));
  const next = [
    { name: "Reyes" as const, date: `${year}-01-05` },
    { name: "Navidad" as const, date: `${year}-12-24` },
  ].find(({ date }) => date >= today);
  // 25-31 December: the next one is Reyes of the following year.
  const deadline = next ?? { name: "Reyes" as const, date: `${year + 1}-01-05` };

  const daysLeft = (Date.parse(deadline.date) - Date.parse(today)) / DAY_MS;
  if (daysLeft > NOTICE_DAYS || fastest <= deadline.date) return null;
  if (deadline.name === "Reyes") return { missed: "Reyes", reyes: null };

  const reyes = `${year + 1}-01-05`;
  const arrives = (by: string | null) => by !== null && by <= reyes;
  return {
    missed: "Navidad",
    reyes: arrives(normalBy) ? "normal" : arrives(expressBy) ? "express" : null,
  };
}
