export type HttpFetcher = (url: string, init?: RequestInit) => Promise<Response>;

export const CONNECTION_TEST_TIMEOUT_MS = 8000;

export type BoundedFetch =
  | { timeout: true }
  | { timeout: false; response: Response }
  | { timeout: false; error: unknown };

function bufferedResponse(response: Response, bytes: ArrayBuffer) {
  const headers = new Headers();
  const type = response.headers.get("content-type");
  if (type) headers.set("content-type", type);
  return new Response(bytes, { status: response.status, statusText: response.statusText, headers });
}

/**
 * Calls `fetcher` and gives up after `timeoutMs`, aborting the request.
 * The response body is read inside the same deadline. A provider that sends
 * headers and then stalls cannot block the dashboard test or a live call.
 * A fetcher that ignores the signal still loses the race.
 */
export async function fetchBounded(
  fetcher: HttpFetcher,
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<BoundedFetch> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const pending = fetcher(url, { ...init, signal: controller.signal })
    .then(async (response) => {
      const bytes = await response.arrayBuffer();
      return { timeout: false as const, response: bufferedResponse(response, bytes) };
    })
    .catch((error: unknown) => {
      const name = error instanceof Error ? error.name : "";
      if (name === "AbortError" || controller.signal.aborted) return { timeout: true as const };
      return { timeout: false as const, error };
    });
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
