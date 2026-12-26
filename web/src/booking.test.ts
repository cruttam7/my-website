import { describe, expect, it } from "vitest";
import { pricing, pricingHtml, validateBooking } from "./booking";

const good = { name: "Priya", email: "priya@example.com", way: "phone", times: "Weekday mornings", phone: "0400 000 000" };

describe("booking form validation", () => {
  it("accepts a good phone booking", () => {
    expect(validateBooking(good)).toEqual({});
  });
  it("accepts a video booking with no phone", () => {
    expect(validateBooking({ ...good, way: "video", phone: "" })).toEqual({});
  });
  it("asks for a phone number for a phone call", () => {
    expect(validateBooking({ ...good, phone: "" })).toHaveProperty("phone");
  });
  it("flags every bad field", () => {
    expect(Object.keys(validateBooking({ name: "", email: "nope", way: "", times: "", phone: "abc" }))).toEqual([
      "name",
      "email",
      "way",
      "times",
      "phone",
    ]);
  });
});

describe("prices", () => {
  it("shows every package with its price and a booking button", () => {
    const out = pricingHtml(pricing);
    for (const p of pricing.packages) {
      expect(out).toContain(p.name);
      expect(out).toContain(p.price);
      expect(out).toContain(`data-package="${p.id}"`);
    }
  });
  it("calls them starting prices and says hosting isn't included", () => {
    expect(pricing.packages.every((p) => p.price.startsWith("From $"))).toBe(true);
    const out = pricingHtml(pricing);
    expect(out).toContain("confirm your exact price in writing");
    expect(out).toContain("Not included");
  });
});
