import { describe, expect, it } from "vitest";
import { validate } from "./contact";

describe("contact form validation", () => {
  it("accepts a good message", () => {
    expect(validate({ name: "Sam", email: "sam@example.com", message: "Need a cafe website please" })).toEqual({});
  });
  it("flags every bad field", () => {
    expect(Object.keys(validate({ name: "", email: "nope", message: "hi" }))).toEqual(["name", "email", "message"]);
  });
});
