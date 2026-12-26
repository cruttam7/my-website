import { describe, expect, it } from "vitest";
import { filterMessages, messageHtml, replyLink, topicLabel, visitsChart, type InboxMessage } from "./inbox-view";

const msg = (over: Partial<InboxMessage>): InboxMessage => ({
  id: 1,
  name: "Sam Taylor",
  email: "sam@example.com",
  topic: "website",
  message: "Need a cafe website",
  createdAt: "2026-12-26T09:00:00.000Z",
  doneAt: null,
  ...over,
});

describe("private inbox", () => {
  const items = [
    msg({ id: 3, name: "Priya", topic: "chat", message: "Free chat please", doneAt: null }),
    msg({ id: 2, name: "Lee", message: "Barber shop site", doneAt: "2026-12-26T10:00:00.000Z" }),
    msg({ id: 1 }),
  ];

  it("hides replied messages when asked and searches every word", () => {
    expect(filterMessages(items, "", true).map((m) => m.id)).toEqual([3, 1]);
    expect(filterMessages(items, "", false).map((m) => m.id)).toEqual([3, 2, 1]);
    expect(filterMessages(items, "barber site", false).map((m) => m.id)).toEqual([2]);
    expect(filterMessages(items, "free chat booking", false).map((m) => m.id)).toEqual([3]);
  });

  it("names topics in plain words", () => {
    expect(topicLabel("chat")).toBe("Free chat booking");
    expect(topicLabel("unknown")).toBe("unknown");
  });

  it("makes a reply link only for a normal email address", () => {
    expect(replyLink(msg({}))).toBe("mailto:sam@example.com?subject=Your%20message%20on%20my%20website");
    expect(replyLink(msg({ email: "x@y.com?bcc=z@w.com" }))).toBeUndefined();
  });

  it("shows what visitors typed as text, never as page code", () => {
    const out = messageHtml(msg({ name: "<img src=x onerror=alert(1)>", message: "<script>bad()</script>" }));
    expect(out).not.toContain("<script>");
    expect(out).not.toContain("<img");
    expect(out).toContain("&lt;script&gt;");
  });

  it("draws a bar for each day and lists the top pages", () => {
    const out = visitsChart({
      total: 5,
      days: [
        { day: "2026-12-25", views: 1 },
        { day: "2026-12-26", views: 4 },
      ],
      pages: [
        { page: "/", views: 3 },
        { page: "/services.html", views: 2 },
      ],
    });
    expect(out.match(/<rect /g)).toHaveLength(2);
    expect(out).toContain("5 visits in the last 2 days");
    expect(out).toContain("<span>Home</span>");
    expect(out).toContain("<span>services</span>");
  });
});
