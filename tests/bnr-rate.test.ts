import { describe, expect, it } from "vitest";
import { getBnrRonPerGbp, homepagePrice, leiForPounds, parseBnrGbpRate } from "@/lib/bnr";

const FIXTURE = `<?xml version="1.0" encoding="utf-8"?>
<DataSet xmlns="http://www.bnr.ro/xsd">
  <Body>
    <Cube date="2026-12-10">
      <Rate currency="EUR">4.9765</Rate>
      <Rate currency="GBP">5.9123</Rate>
      <Rate currency="JPY" multiplier="100">3.2100</Rate>
    </Cube>
    <Cube date="2026-12-09">
      <Rate currency="GBP">5.8000</Rate>
    </Cube>
  </Body>
</DataSet>`;

describe("BNR homepage prices", () => {
  it("reads the latest published GBP rate and ignores older cubes", () => {
    const parsed = parseBnrGbpRate(FIXTURE);
    expect(parsed).toEqual({ ronPerGbp: 5.9123, publishedOn: "2026-12-10" });
  });

  it("divides by the BNR multiplier", () => {
    const xml = `<Cube date="2026-12-10"><Rate currency="GBP" multiplier="100">591.23</Rate></Cube>`;
    expect(parseBnrGbpRate(xml)?.ronPerGbp).toBeCloseTo(5.9123);
  });

  it("returns null when the feed has no usable GBP rate", () => {
    expect(parseBnrGbpRate("")).toBeNull();
    expect(parseBnrGbpRate(`<Cube date="2026-12-10"><Rate currency="EUR">4.97</Rate></Cube>`)).toBeNull();
    expect(parseBnrGbpRate(`<Cube date="2026-12-10"><Rate currency="GBP">0</Rate></Cube>`)).toBeNull();
  });

  it("rounds both plans to whole lei and keeps pounds when the rate is missing", () => {
    const rate = 5.9123;
    expect(leiForPounds(99, rate)).toBe(Math.round(99 * rate));
    expect(leiForPounds(199, rate)).toBe(Math.round(199 * rate));
    expect(homepagePrice(99, "ro", rate)).toEqual({
      main: `${Math.round(99 * rate)} lei`,
      original: "(99 £)",
      premium: false,
    });
    expect(homepagePrice(199, "ro", rate)).toEqual({
      main: `${Math.round(199 * rate)} lei`,
      original: "(199 £)",
      premium: true,
    });
    expect(homepagePrice(99, "ro", null)).toEqual({ main: "£99", original: null, premium: false });
    expect(homepagePrice(199, "en", rate)).toEqual({ main: "£199", original: null, premium: true });
    expect(homepagePrice(99, "en", null).main).toBe("£99");
  });

  it("skips a non-XML reply and reads the bank's current daily file", async () => {
    const calls: string[] = [];
    const rate = await getBnrRonPerGbp(async (url) => {
      calls.push(String(url));
      if (String(url).includes("www.bnr.ro")) return new Response("<html>not xml</html>", { status: 200 });
      return new Response(FIXTURE, { status: 200 });
    });
    expect(rate).toBeCloseTo(5.9123);
    expect(calls).toEqual([
      "https://www.bnr.ro/nbrfxrates.xml",
      "https://curs.bnr.ro/nbrfxrates.xml",
    ]);
  });

  it("does not call the network when a fixture response is injected", async () => {
    const ok = await getBnrRonPerGbp(async () => new Response(FIXTURE, { status: 200 }));
    expect(ok).toBeCloseTo(5.9123);
    const down = await getBnrRonPerGbp(async () => {
      throw new Error("bnr down");
    });
    expect(down).toBeNull();
    const bad = await getBnrRonPerGbp(async () => new Response("no", { status: 503 }));
    expect(bad).toBeNull();
  });
});
