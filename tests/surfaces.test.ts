import { describe, expect, it } from "vitest";
import { surfaceHost, surfaceUrl } from "@/lib/routing/surfaces";

describe("surfaceUrl", () => {
  it("builds absolute URLs on each service subdomain", () => {
    expect(surfaceUrl("cars")).toBe("http://cars.localhost:3000/");
    expect(surfaceUrl("airport", "/")).toBe("http://airport.localhost:3000/");
    expect(surfaceUrl("admin", "/bookings")).toBe("http://admin.localhost:3000/bookings");
  });

  it("builds the root domain URL for the main surface", () => {
    expect(surfaceUrl("main")).toBe("http://localhost:3000/");
    expect(surfaceUrl("main", "/faq")).toBe("http://localhost:3000/faq");
  });
});

describe("surfaceHost", () => {
  it("uses the registry subdomain", () => {
    expect(surfaceHost("tours")).toBe("tours.localhost:3000");
    expect(surfaceHost("main")).toBe("localhost:3000");
  });
});
