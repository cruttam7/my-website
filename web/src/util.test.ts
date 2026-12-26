import { describe, expect, it } from "vitest";
import { esc, formatUptime, html, raw } from "./util";

describe("html templating", () => {
  it("escapes interpolated values", () => {
    expect(html`<p>${'<img src=x onerror="alert(1)">'}</p>`).toBe(
      "<p>&lt;img src=x onerror=&quot;alert(1)&quot;&gt;</p>",
    );
  });
  it("keeps raw() values and joins arrays", () => {
    expect(html`<ul>${["a", raw("<b>b</b>")]}</ul>`).toBe("<ul>a<b>b</b></ul>");
  });
  it("esc handles null-ish values", () => {
    expect(esc(undefined)).toBe("");
  });
});

describe("formatUptime", () => {
  it.each([
    [42, "42s"],
    [125, "2m 5s"],
    [3 * 3600 + 120, "3h 2m"],
    [2 * 86400 + 3600, "2d 1h 0m"],
  ])("%i seconds -> %s", (s, out) => expect(formatUptime(s)).toBe(out));
});
