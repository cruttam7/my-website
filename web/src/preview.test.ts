import { describe, expect, it } from "vitest";
import { ideaMessage } from "./preview";

describe("ideaMessage", () => {
  it("writes a first message from the visitor's choices", () => {
    expect(ideaMessage("Rosa's", "cafe")).toContain("Rosa's (café)");
  });
  it("stays empty without a name or a known trade", () => {
    expect(ideaMessage("", "cafe")).toBe("");
    expect(ideaMessage("Rosa's", "toString")).toBe("");
  });
});
