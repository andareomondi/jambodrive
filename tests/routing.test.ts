import { describe, expect, it } from "vitest";
import { decideRoute, hostTarget } from "@/lib/platform/routing";

const urlFor = (service: string, path: string, search: string) =>
  `https://${service}.cosmara.co.ke${path}${search}`;

const route = (pathname: string, host: Parameters<typeof decideRoute>[0]["host"], search = "") =>
  decideRoute({ pathname, search, host, urlFor });

describe("hostTarget", () => {
  it("maps the root domain and its service subdomains", () => {
    expect(hostTarget("cosmara.co.ke", "cosmara.co.ke")).toBe("root");
    expect(hostTarget("www.cosmara.co.ke", "cosmara.co.ke")).toBe("root");
    expect(hostTarget("cars.cosmara.co.ke", "cosmara.co.ke")).toBe("cars");
    expect(hostTarget("airport.cosmara.co.ke:443", "cosmara.co.ke")).toBe("airport");
    expect(hostTarget("admin.cosmara.co.ke, edge.example", "cosmara.co.ke")).toBe("admin");
  });

  it("treats unknown hosts as unknown", () => {
    expect(hostTarget("example.com", "cosmara.co.ke")).toBe("unknown");
    expect(hostTarget("foo.cosmara.co.ke", "cosmara.co.ke")).toBe("unknown");
    expect(hostTarget(null, "cosmara.co.ke")).toBe("unknown");
  });

  it("works for local development subdomains", () => {
    expect(hostTarget("airport.localhost:3000", "localhost")).toBe("airport");
    expect(hostTarget("localhost:3000", "localhost")).toBe("root");
  });
});

describe("decideRoute on the root domain", () => {
  it("keeps the hub and shared pages", () => {
    expect(route("/", "root")).toEqual({ kind: "pass" });
    expect(route("/auth/login", "root")).toEqual({ kind: "pass" });
    expect(route("/dashboard", "root")).toEqual({ kind: "pass" });
  });

  it("redirects old service paths to their subdomain, keeping the query", () => {
    expect(route("/cars", "root", "?category=suv")).toEqual({
      kind: "redirect",
      url: "https://cars.cosmara.co.ke/?category=suv",
    });
    expect(route("/cars/abc", "root")).toEqual({ kind: "redirect", url: "https://cars.cosmara.co.ke/abc" });
    expect(route("/airport-pickup", "root")).toEqual({ kind: "redirect", url: "https://airport.cosmara.co.ke/" });
    expect(route("/dashboard/admin/bookings", "root")).toEqual({
      kind: "redirect",
      url: "https://admin.cosmara.co.ke/bookings",
    });
  });

  it("leaves static files alone", () => {
    expect(route("/tours/maasai-mara.jpg", "root")).toEqual({ kind: "pass" });
  });
});

describe("decideRoute on a service subdomain", () => {
  it("serves the service home from its folder", () => {
    expect(route("/", "cars")).toEqual({ kind: "rewrite", pathname: "/cars" });
    expect(route("/", "airport")).toEqual({ kind: "rewrite", pathname: "/airport-pickup" });
  });

  it("serves sub-pages from the service folder", () => {
    expect(route("/abc", "cars")).toEqual({ kind: "rewrite", pathname: "/cars/abc" });
    expect(route("/category/suv", "cars")).toEqual({ kind: "rewrite", pathname: "/cars/category/suv" });
  });

  it("passes through paths already inside the service folder", () => {
    expect(route("/cars/abc", "cars")).toEqual({ kind: "pass" });
    expect(route("/dashboard/admin", "admin")).toEqual({ kind: "pass" });
  });

  it("keeps shared paths on every subdomain", () => {
    expect(route("/api/payments", "airport")).toEqual({ kind: "pass" });
    expect(route("/auth/login", "weddings")).toEqual({ kind: "pass" });
    expect(route("/dashboard", "tours")).toEqual({ kind: "pass" });
    expect(route("/contact", "cars")).toEqual({ kind: "pass" });
  });

  it("redirects a path that belongs to another service", () => {
    expect(route("/airport-pickup", "cars")).toEqual({ kind: "redirect", url: "https://airport.cosmara.co.ke/" });
    expect(route("/dashboard/admin", "facilitator")).toEqual({ kind: "redirect", url: "https://admin.cosmara.co.ke/" });
  });

  it("serves the admin console from its folder", () => {
    expect(route("/", "admin")).toEqual({ kind: "rewrite", pathname: "/dashboard/admin" });
  });
});

describe("decideRoute on unknown hosts", () => {
  it("never rewrites, so previews keep working with the original paths", () => {
    expect(route("/cars", "unknown")).toEqual({ kind: "pass" });
    expect(route("/", "unknown")).toEqual({ kind: "pass" });
  });
});
