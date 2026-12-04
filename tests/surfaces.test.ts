import { describe, expect, it } from "vitest";
import { SURFACE_PREFIX, surfacePath, surfaceUrl } from "@/lib/routing/surfaces";

describe("surfacePath", () => {
  it("serves each service from its own path on the main domain", () => {
    expect(surfacePath("tours")).toBe("/tours");
    expect(surfacePath("airport")).toBe("/airport-pickup");
    expect(surfacePath("weddings")).toBe("/wedding-events");
    expect(surfacePath("gallery")).toBe("/gallery");
    expect(surfacePath("admin")).toBe("/dashboard/admin");
    expect(surfacePath("facilitator")).toBe("/dashboard/facilitator");
  });

  it("keeps sub-paths under the service path", () => {
    expect(surfacePath("admin", "/bookings")).toBe("/dashboard/admin/bookings");
    expect(surfacePath("main", "/cars")).toBe("/cars");
  });

  it("returns the root for the main site", () => {
    expect(surfacePath("main")).toBe("/");
    expect(SURFACE_PREFIX.admin).toBe("/dashboard/admin");
  });
});

describe("surfaceUrl", () => {
  it("builds absolute URLs on the root domain", () => {
    expect(surfaceUrl("admin")).toBe("http://localhost:3000/dashboard/admin");
    expect(surfaceUrl("main", "/cars")).toBe("http://localhost:3000/cars");
    expect(surfaceUrl("main")).toBe("http://localhost:3000/");
  });
});
