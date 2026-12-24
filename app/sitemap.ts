import type { MetadataRoute } from "next";
import { getAvailableCars } from "@/lib/services/cars";
import { SERVICES, SERVICE_KEYS } from "@/lib/platform/registry";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { getShopProducts } from "@/lib/services/shop";

const CAR_CATEGORIES = [
  "compact",
  "economy",
  "executive",
  "suv",
  "ssuv",
  "vans",
  "trucks",
];

export const dynamic = "force-dynamic";

type Entry = MetadataRoute.Sitemap[number];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const lastModified = new Date();
  const entry = (
    url: string,
    priority: number,
    changeFrequency: Entry["changeFrequency"],
  ): Entry => ({
    url,
    lastModified,
    changeFrequency,
    priority,
  });

  const routes: Entry[] = [
    entry(surfaceUrl("main"), 1, "daily"),
    entry(surfaceUrl("main", "/contact"), 0.5, "monthly"),
    entry(surfaceUrl("main", "/faq"), 0.5, "monthly"),
    entry(surfaceUrl("main", "/partners"), 0.7, "monthly"),
    entry(surfaceUrl("main", "/terms"), 0.3, "yearly"),
    entry(surfaceUrl("main", "/privacy"), 0.3, "yearly"),
  ];

  // Every live service's home page, from the registry.
  for (const key of SERVICE_KEYS) {
    if (SERVICES[key].status !== "live" || !SERVICES[key].listed) continue;
    routes.push(entry(surfaceUrl(key), 0.9, "weekly"));
  }

  try {
    const products = await getShopProducts();
    routes.push(
      ...products.map((product) =>
        entry(surfaceUrl("shop", `/${encodeURIComponent(product.slug)}`), 0.6, "weekly"),
      ),
    );
  } catch {
    // Shop products are optional in the sitemap; skip if the database is unreachable.
  }

  routes.push(
    ...CAR_CATEGORIES.map((category) =>
      entry(surfaceUrl("cars", `/category/${category}`), 0.7, "weekly"),
    ),
  );

  try {
    const cars = await getAvailableCars();
    routes.push(
      ...cars.map((car) =>
        entry(
          surfaceUrl("cars", `/${encodeURIComponent(car.id)}`),
          0.6,
          "weekly",
        ),
      ),
    );
  } catch (error) {
    console.error("[sitemap] Could not load car detail routes:", error);
  }

  return routes;
}
