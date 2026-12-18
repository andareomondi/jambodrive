import type { Metadata } from "next";
import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import { BackToHome } from "@/components/layout/back-to-home";
import { getShopProducts, getShopSettings, type ShopProduct } from "@/lib/services/shop";
import { surfaceUrl } from "@/lib/routing/surfaces";

export const metadata: Metadata = {
  title: "Maasai Market Shop | Cosmara Group",
  description:
    "Handmade products from Maasai Market makers in Nairobi. Choose a size or colour, we make it to order, and deliver across Kenya or collect from our office.",
  alternates: { canonical: surfaceUrl("shop") },
  openGraph: { url: surfaceUrl("shop") },
};

export const revalidate = 300;

type Sort = "newest" | "price-asc" | "price-desc";
const SORTS: { value: Sort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
];

function fromPrice(product: ShopProduct) {
  return Math.min(...product.options.map((option) => option.price));
}

function shopHref(params: { category?: string | null; sort?: Sort }) {
  const search = new URLSearchParams();
  if (params.category) search.set("category", params.category);
  if (params.sort && params.sort !== "newest") search.set("sort", params.sort);
  const query = search.toString();
  return query ? `/?${query}` : "/";
}

function ProductCard({ product }: { product: ShopProduct }) {
  return (
    <Link href={`/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-secondary">
        {product.photo_url ? (
          <AppImage
            src={product.photo_url}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : null}
      </div>
      <div className="mt-3 space-y-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{product.vendor.name}</p>
        <h3 className="font-semibold leading-snug text-foreground group-hover:underline underline-offset-4">
          {product.name}
        </h3>
        <div className="flex items-center justify-between pt-1 text-sm">
          <span className="font-semibold tabular-nums">From KES {fromPrice(product).toLocaleString("en-KE")}</span>
          <span className="text-muted-foreground">{product.lead_time_days} days</span>
        </div>
      </div>
    </Link>
  );
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; sort?: string }>;
}) {
  const params = await searchParams;
  const [products, settings] = await Promise.all([getShopProducts(), getShopSettings()]);

  const category = params.category && products.some((p) => p.category === params.category) ? params.category : null;
  const sort: Sort = params.sort === "price-asc" || params.sort === "price-desc" ? params.sort : "newest";

  const categories = [...new Map(
    products.filter((p) => p.category).map((p) => [p.category as string, 0]),
  ).keys()].sort();
  const countFor = (name: string) => products.filter((p) => p.category === name).length;

  const newest = [...products].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const filtered = products
    .filter((p) => !category || p.category === category)
    .sort((a, b) => {
      if (sort === "price-asc") return fromPrice(a) - fromPrice(b);
      if (sort === "price-desc") return fromPrice(b) - fromPrice(a);
      return b.created_at.localeCompare(a.created_at);
    });

  const showDiscovery = !category && sort === "newest";
  const makers = showDiscovery
    ? [...new Map(products.map((p) => [p.vendor.id, p.vendor])).values()]
    : [];

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
        <nav className="flex items-center gap-5 text-sm font-medium text-muted-foreground" aria-label="Shop help">
          <Link href="/orders" className="hover:text-foreground">Track order</Link>
          <Link href={surfaceUrl("main", "/contact")} className="hover:text-foreground">Contact</Link>
        </nav>
      </div>

      <section className="px-4 pb-8 pt-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="max-w-3xl font-display text-4xl font-medium leading-tight tracking-tight text-balance sm:text-5xl">
            Handmade by Maasai Market makers
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Each piece is made to order by the maker named on it. Pay once, and we deliver across Kenya for KES{" "}
            {settings.courier_fee.toLocaleString("en-KE")}, or you collect it from our office.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <li>Made to order</li>
            <li>Full payment upfront</li>
            <li>Faulty items returned within 7 days</li>
          </ul>
        </div>
      </section>

      {products.length === 0 ? (
        <section className="px-4 pb-20 sm:px-6 lg:px-8">
          <p className="mx-auto max-w-6xl rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
            New products are on the way. Check back soon.
          </p>
        </section>
      ) : (
        <>
          {categories.length > 0 && (
            <section className="px-4 pb-10 sm:px-6 lg:px-8" aria-labelledby="categories-heading">
              <div className="mx-auto max-w-6xl">
                <h2 id="categories-heading" className="mb-4 font-display text-2xl font-medium">Shop by category</h2>
                <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {categories.map((name) => (
                    <li key={name}>
                      <Link
                        href={shopHref({ category: name, sort })}
                        aria-current={category === name ? "page" : undefined}
                        className={`flex items-center justify-between rounded-2xl border px-5 py-4 transition-colors ${
                          category === name ? "border-foreground bg-foreground text-background" : "border-border bg-card hover:border-foreground/40"
                        }`}
                      >
                        <span className="font-semibold">{name}</span>
                        <span className="text-sm opacity-70">{countFor(name)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          {showDiscovery && (
            <section className="px-4 pb-12 sm:px-6 lg:px-8" aria-labelledby="new-heading">
              <div className="mx-auto max-w-6xl">
                <h2 id="new-heading" className="mb-6 font-display text-2xl font-medium">New arrivals</h2>
                <ul className="grid grid-cols-2 gap-6 lg:grid-cols-4">
                  {newest.slice(0, 4).map((product) => (
                    <li key={product.id}>
                      <ProductCard product={product} />
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}

          <section className="px-4 pb-16 sm:px-6 lg:px-8" aria-labelledby="all-heading">
            <div className="mx-auto max-w-6xl">
              <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <h2 id="all-heading" className="font-display text-2xl font-medium">
                  {category ?? "All products"}
                  <span className="ml-3 text-base font-normal text-muted-foreground">{filtered.length}</span>
                </h2>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {category && (
                    <Link href={shopHref({ sort })} className="rounded-full border border-border px-3 py-1.5 hover:border-foreground/40">
                      Clear filter
                    </Link>
                  )}
                  <span className="ml-1 text-muted-foreground">Sort</span>
                  {SORTS.map((option) => (
                    <Link
                      key={option.value}
                      href={shopHref({ category, sort: option.value })}
                      aria-current={sort === option.value ? "true" : undefined}
                      className={`rounded-full border px-3 py-1.5 transition-colors ${
                        sort === option.value ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/40"
                      }`}
                    >
                      {option.label}
                    </Link>
                  ))}
                </div>
              </div>

              {filtered.length === 0 ? (
                <p className="rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
                  Nothing in this category yet.
                </p>
              ) : (
                <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 xl:grid-cols-4">
                  {filtered.map((product) => (
                    <li key={product.id}>
                      <ProductCard product={product} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {makers.length > 0 && (
            <section className="border-t border-border px-4 py-16 sm:px-6 lg:px-8" aria-labelledby="makers-heading">
              <div className="mx-auto max-w-6xl">
                <h2 id="makers-heading" className="mb-8 font-display text-2xl font-medium">Meet the makers</h2>
                <ul className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
                  {makers.map((maker) => (
                    <li key={maker.id} className="space-y-2">
                      <p className="font-semibold">{maker.name}</p>
                      {maker.story && (
                        <p className="line-clamp-4 text-sm leading-6 text-muted-foreground">{maker.story}</p>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </section>
          )}
        </>
      )}

      <footer className="border-t border-border px-4 py-10 text-sm sm:px-6 lg:px-8">
        <nav className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 text-muted-foreground" aria-label="Shop policies">
          <Link href={surfaceUrl("main", "/faq")} className="hover:text-foreground">Delivery and returns</Link>
          <Link href={surfaceUrl("main", "/terms")} className="hover:text-foreground">Terms</Link>
          <Link href={surfaceUrl("main", "/privacy")} className="hover:text-foreground">Privacy</Link>
          <Link href={surfaceUrl("main", "/contact")} className="hover:text-foreground">Contact</Link>
        </nav>
      </footer>
    </main>
  );
}
