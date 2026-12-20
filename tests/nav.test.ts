import { describe, expect, it } from "vitest";
import { currentService, firstName, primaryAction } from "@/lib/platform/nav";

describe("currentService", () => {
  it("reads the service from the subdomain first", () => {
    expect(currentService("shop", "/")).toBe("shop");
    expect(currentService("airport", "/anything")).toBe("airport");
    expect(currentService("admin", "/")).toBe("admin");
  });

  it("falls back to the path on a shared host", () => {
    expect(currentService("localhost", "/shop/cart")).toBe("shop");
    expect(currentService("localhost", "/wedding-events")).toBe("weddings");
    expect(currentService("localhost", "/airport-pickup")).toBe("airport");
  });

  it("is null on the hub and on shared pages", () => {
    expect(currentService("cosmara", "/")).toBeNull();
    expect(currentService("cosmara", "/dashboard")).toBeNull();
    expect(currentService("cosmara", "/faq")).toBeNull();
  });

  it("does not match a path that only shares a prefix", () => {
    expect(currentService("localhost", "/shopping")).toBeNull();
  });
});

describe("primaryAction", () => {
  it("changes with the service", () => {
    expect(primaryAction("weddings")).toMatchObject({ kind: "link", label: "Plan your wedding" });
    expect(primaryAction("airport")).toMatchObject({ kind: "link", label: "Book a pickup" });
    expect(primaryAction("tours")).toMatchObject({ kind: "link", label: "Request a tour" });
  });

  it("is the cart in the shop", () => {
    expect(primaryAction("shop")).toMatchObject({ kind: "cart" });
  });

  it("defaults to car booking on the hub", () => {
    expect(primaryAction(null)).toMatchObject({ kind: "link", label: "Book now" });
  });

  it("is absent on staff surfaces", () => {
    expect(primaryAction("admin")).toBeNull();
    expect(primaryAction("facilitator")).toBeNull();
  });
});

describe("firstName", () => {
  it("prefers the profile name", () => {
    expect(firstName({ email: "x@y.com", user_metadata: { full_name: "shadrack omondi" } })).toBe("Shadrack");
  });

  it("falls back to the email", () => {
    expect(firstName({ email: "jane.doe@example.com" })).toBe("Jane");
  });

  it("never returns an empty label", () => {
    expect(firstName({})).toBe("Account");
  });
});
