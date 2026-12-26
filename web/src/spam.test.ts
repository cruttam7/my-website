import { describe, expect, it } from "vitest";
import { validateBooking } from "./booking";
import { validate } from "./contact";
import { countLinks, formTimer, LINKS_MESSAGE } from "./spam";

const links = (n: number) => Array.from({ length: n }, (_, i) => `https://site${i}.example`).join(" and ");

describe("spam checks in the browser", () => {
  it("counts links once each, with or without www", () => {
    expect(countLinks("my site is https://www.example.com and www.other.com.au")).toBe(2);
    expect(countLinks("no links here, just words.")).toBe(0);
  });

  it("allows up to three links in a message and asks for fewer after that", () => {
    const base = { name: "Sam", email: "sam@example.com" };
    expect(validate({ ...base, message: `Our pages: ${links(3)}` })).toEqual({});
    expect(validate({ ...base, message: `Our pages: ${links(4)}` })).toEqual({ message: LINKS_MESSAGE });
  });

  it("checks the booking notes the same way", () => {
    const good = { name: "Priya", email: "priya@example.com", way: "video", times: "Mornings", phone: "" };
    expect(validateBooking({ ...good, notes: links(4) })).toEqual({ notes: LINKS_MESSAGE });
  });

  it("reports how long the form was open", () => {
    let t = 1000;
    const elapsed = formTimer(() => t);
    t = 4500;
    expect(elapsed()).toBe("3500");
  });
});
