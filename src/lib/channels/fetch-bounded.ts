export type HttpFetcher = (url: string, init?: RequestInit) => Promise<Response>;

export const CONNECTION_TEST_TIMEOUT_MS = 8000;

export type BoundedFetch =
  | { timeout: true }
  | { timeout: false; response: Response }
  | { timeout: false; error: unknown };

/**
 * Calls `fetcher` and gives up after `timeoutMs`, aborting the request.
 * A fetcher that ignores the signal still loses the race, so a hung provider
 * cannot block the dashboard test or a live phone call.
 */
export async function fetchBounded(
  fetcher: HttpFetcher,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<BoundedFetch> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = fetcher(url, { ...init, signal: controller.signal }).then(
    (response) => ({ timeout: false as const, response }),
    (error: unknown) => {
      const name = error instanceof Error ? error.name : "";
      if (name === "AbortError" || controller.signal.aborted) return { timeout: true as const };
      return { timeout: false as const, error };
    },
  );
  const timeout = new Promise<BoundedFetch>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve({ timeout: true });
    }, timeoutMs);
  });
  try {
    return await Promise.race([pending, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
