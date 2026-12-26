import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { fillPrices, lowestPrice, startingPrice } from "./prices";

const pricing = JSON.parse(readFileSync(resolve(import.meta.dirname, "..", "..", "content", "pricing.json"), "utf8"));

describe("prices in pages", () => {
  it("reads starting prices", () => {
    expect(startingPrice("From $1,490")).toBe(1490);
    expect(startingPrice("Not included")).toBeUndefined();
  });

  it("finds the lowest starting price", () => {
    expect(lowestPrice(pricing.packages)).toBe("$690");
    expect(lowestPrice([{ id: "a", name: "A", price: "From $12,500" }])).toBe("$12,500");
  });

  it("fills price and package markers from content/pricing.json", () => {
    const out = fillPrices("Sites from <!--from-price-->. <!--package:bookings-->: <!--price:bookings-->.", pricing.packages);
    expect(out).toBe("Sites from $690. Site with bookings: From $2,490.");
  });

  it("stops the build for a package that doesn't exist", () => {
    expect(() => fillPrices("<!--price:nope-->", pricing.packages)).toThrow(/nope/);
  });
});
