/**
 * Homepage display rates from the National Bank of Romania daily feed.
 * Billing and stored plan prices stay in GBP. This module never invents a rate:
 * if the feed or the GBP entry cannot be read, callers show pounds only.
 *
 * BNR publishes nbrfxrates.xml on business days, usually around 13:00 Europe/Bucharest.
 * The file's first Cube is the latest published day. The displayed lei amount is
 * `Math.round(pounds * ronPerGbp)` — nearest whole leu, halves away from zero.
 * The rate itself is kept as published (after dividing by the BNR multiplier).
 */
/** Working daily file. Change `BNR_RATES_URL` if the bank moves this address. */
export const BNR_RATES_URL = "https://curs.bnr.ro/nbrfxrates.xml";

/**
 * Tried, in order, after the default or the `BNR_RATES_URL` override.
 * The old www path is kept in case the bank publishes XML there again.
 */
export const BNR_RATES_FALLBACK_URLS = ["https://www.bnr.ro/nbrfxrates.xml"] as const;

const REVALIDATE_SECONDS = 60 * 60;

/** Ordered feed addresses: optional env override first, then the built-in list, without duplicates. */
export function bnrRateUrls(envValue = process.env.BNR_RATES_URL): string[] {
  const configured = (envValue ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter((part) => /^https?:\/\//i.test(part));
  const defaults = [BNR_RATES_URL, ...BNR_RATES_FALLBACK_URLS];
  return [...new Set(configured.length > 0 ? [...configured, ...defaults] : defaults)];
}

export type BnrGbpRate = {
  /** Lei for one pound, after applying the Rate multiplier. */
  ronPerGbp: number;
  /** Cube date, YYYY-MM-DD, when the feed includes one. */
  publishedOn?: string;
};

export function parseBnrGbpRate(xml: string): BnrGbpRate | null {
  const cube = xml.match(/<Cube\b([^>]*)>([\s\S]*?)<\/Cube>/i);
  if (!cube) return null;
  const publishedOn = cube[1].match(/\bdate="(\d{4}-\d{2}-\d{2})"/)?.[1];
  const rateTag = cube[2].match(/<Rate\b([^>]*)>([\s\S]*?)<\/Rate>/gi) ?? [];
  const gbp = rateTag.find((tag) => /\bcurrency="GBP"/i.test(tag));
  if (!gbp) return null;
  const multiplierRaw = gbp.match(/\bmultiplier="(\d+(?:\.\d+)?)"/i)?.[1] ?? "1";
  const valueRaw = gbp.replace(/<[^>]+>/g, "").trim().replace(",", ".");
  const multiplier = Number(multiplierRaw);
  const value = Number(valueRaw);
  if (!Number.isFinite(value) || value <= 0 || !Number.isFinite(multiplier) || multiplier <= 0) return null;
  const ronPerGbp = value / multiplier;
  if (ronPerGbp < 0.5 || ronPerGbp > 30) return null;
  return publishedOn ? { ronPerGbp, publishedOn } : { ronPerGbp };
}

/** Nearest whole leu. Returns null when there is no usable rate. */
export function leiForPounds(pounds: number, ronPerGbp: number | null) {
  if (ronPerGbp == null || !(ronPerGbp > 0) || !Number.isFinite(pounds)) return null;
  return Math.round(pounds * ronPerGbp);
}

export type HomepagePrice = {
  /** Large figure: lei when Romanian and BNR answered, otherwise pounds. */
  main: string;
  /** Original pounds in parentheses, only beside a lei figure. */
  original: string | null;
  /** Visible "Premium" tag. Only the £199 plan. */
  premium: boolean;
};

export function homepagePrice(
  pounds: 99 | 199,
  locale: "ro" | "en",
  ronPerGbp: number | null,
): HomepagePrice {
  const premium = pounds === 199;
  const lei = locale === "ro" ? leiForPounds(pounds, ronPerGbp) : null;
  if (lei == null) return { main: `£${pounds}`, original: null, premium };
  return { main: `${lei} lei`, original: `(${pounds} £)`, premium };
}

export async function getBnrRonPerGbp(
  fetchImpl?: typeof fetch,
  envValue = process.env.BNR_RATES_URL,
): Promise<number | null> {
  const doFetch = fetchImpl ?? defaultFetch;
  const urls = bnrRateUrls(envValue);
  for (const url of urls) {
    try {
      const response = await doFetch(url);
      if (!response.ok) continue;
      const parsed = parseBnrGbpRate(await response.text());
      if (parsed) return parsed.ronPerGbp;
    } catch {
      continue;
    }
  }
  console.warn(
    `BNR rate feed failed. Romanian homepage prices stay in pounds. Tried: ${urls.join(", ")}`,
  );
  return null;
}

function defaultFetch(url: string) {
  return fetch(url, { next: { revalidate: REVALIDATE_SECONDS } });
}
