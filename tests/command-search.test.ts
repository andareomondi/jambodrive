import { describe, expect, it } from "vitest";
import { rank, sanitizeRemoteTerm, tokenize } from "@/lib/command/search";

const items = [
  { title: "Browse available cars", detail: "Find a car for your next trip", keywords: "suv sedan rent" },
  { title: "Find a tour", detail: "Explore destinations across Kenya", keywords: "safari trip" },
  { title: "Sign out", detail: "Leave your account", keywords: "logout" },
];

describe("tokenize", () => {
  it("splits on whitespace and lowercases", () => {
    expect(tokenize("  Find  A TOUR ")).toEqual(["find", "a", "tour"]);
  });
});

describe("rank", () => {
  it("returns everything for an empty query", () => {
    expect(rank(items, "   ")).toEqual(items);
  });
  it("requires every word to match", () => {
    expect(rank(items, "tour kenya").map((i) => i.title)).toEqual(["Find a tour"]);
    expect(rank(items, "tour sedan")).toEqual([]);
  });
  it("matches keywords as well as titles", () => {
    expect(rank(items, "logout").map((i) => i.title)).toEqual(["Sign out"]);
  });
  it("puts title prefix matches first", () => {
    const result = rank(items, "find").map((i) => i.title);
    expect(result[0]).toBe("Find a tour");
  });
});

describe("sanitizeRemoteTerm", () => {
  it("strips PostgREST filter characters", () => {
    expect(sanitizeRemoteTerm("a,b(c)%_*")).toBe("a b c");
  });
});
