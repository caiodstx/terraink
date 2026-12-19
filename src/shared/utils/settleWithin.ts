/** Waits for best-effort work to end, well or badly, but never longer than `ms`. */
export async function settleWithin(work: Promise<unknown>[], ms: number): Promise<void> {
  await Promise.race([
    Promise.allSettled(work),
    new Promise((resolve) => setTimeout(resolve, ms)),
  ]);
}
