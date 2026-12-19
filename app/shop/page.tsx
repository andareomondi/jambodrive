import type { Metadata } from "next";
import Link from "next/link";
import { Hand, RotateCcw, Search, Truck } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { ShopProductCard, shopFromPrice } from "@/components/shop/product-card";
import { ShopFooter } from "@/components/shop/shop-footer";
import { ShopHeader } from "@/components/shop/shop-header";
import { getShopProducts, getShopSettings, type ShopProduct } from "@/lib/services/shop";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { cn } from "@/lib/utils";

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

function shopHref(params: { category?: string | null; sort?: Sort; q?: string }) {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.category) search.set("category", params.category);
  if (params.sort && params.sort !== "newest") search.set("sort", params.sort);
  const query = search.toString();
  return query ? `/?${query}#products` : "/#products";
}

function HeroPhotos({ products }: { products: ShopProduct[] }) {
  const photos = products.map((p) => ({ src: p.gallery[0], name: p.name })).filter((p) => p.src).slice(0, 3);

  if (photos.length === 0) {
    return <div className="bead-panel aspect-[4/3] rounded-3xl" aria-hidden />;
  }

  return (
    <div className="grid h-[24rem] grid-cols-2 gap-3 sm:h-[30rem]" aria-hidden>
      <div className="relative row-span-2 overflow-hidden rounded-3xl bg-secondary">
        <AppImage src={photos[0].src} alt="" fill priority sizes="(min-width: 1024px) 28vw, 50vw" className="object-cover" />
      </div>
      {photos[1] && (
        <div className="relative overflow-hidden rounded-3xl bg-secondary">
          <AppImage src={photos[1].src} alt="" fill sizes="(min-width: 1024px) 22vw, 50vw" className="object-cover" />
        </div>
      )}
      {photos[2] && (
        <div className="relative overflow-hidden rounded-3xl bg-secondary">
          <AppImage src={photos[2].src} alt="" fill sizes="(min-width: 1024px) 22vw, 50vw" className="object-cover" />
        </div>
      )}
    </div>
  );
}

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; sort?: string; q?: string }>;
}) {
  const params = await searchParams;
  const [products, settings] = await Promise.all([getShopProducts(), getShopSettings()]);

  const category = params.category && products.some((p) => p.category === params.category) ? params.category : null;
  const sort: Sort = params.sort === "price-asc" || params.sort === "price-desc" ? params.sort : "newest";
  const query = (params.q ?? "").trim().slice(0, 80);
  const needle = query.toLowerCase();

  const categories = [...new Set(products.map((p) => p.category).filter((c): c is string => Boolean(c)))].sort();
  const newest = [...products].sort((a, b) => b.created_at.localeCompare(a.created_at));

  const filtered = products
    .filter((p) => !category || p.category === category)
    .filter((p) => !needle || `${p.name} ${p.description} ${p.category ?? ""}`.toLowerCase().includes(needle))
    .sort((a, b) => {
      if (sort === "price-asc") return shopFromPrice(a) - shopFromPrice(b);
      if (sort === "price-desc") return shopFromPrice(b) - shopFromPrice(a);
      return b.created_at.localeCompare(a.created_at);
    });

  const filtering = Boolean(category || query || sort !== "newest");
  const featured = !filtering && filtered.length >= 5 ? filtered[0] : null;
  const rest = featured ? filtered.slice(1) : filtered;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ShopHeader />

      <section className="pb-14 pt-12 lg:pt-16">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:px-8">
          <div>
            <h1 className="max-w-2xl font-display text-5xl font-medium leading-[1.02] tracking-tight text-balance sm:text-6xl">
              Handmade by Maasai Market makers
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
              Every piece is made to order in Nairobi. Choose the size or colour you want, pay once, and we send it
              anywhere in Kenya or keep it for you to collect.
            </p>
            <Link
              href="#products"
              className="mt-8 inline-flex h-12 items-center rounded-full bg-foreground px-7 text-sm font-semibold text-background transition-colors hover:bg-foreground/85"
            >
              Shop all products
            </Link>
            <ul className="mt-10 grid gap-4 text-sm sm:grid-cols-3">
              <li className="flex gap-3">
                <Hand className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                <span>Made to order, never mass produced</span>
              </li>
              <li className="flex gap-3">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                <span>Courier across Kenya for KES {settings.courier_fee.toLocaleString("en-KE")}</span>
              </li>
              <li className="flex gap-3">
                <RotateCcw className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                <span>Faulty items returned within 7 days</span>
              </li>
            </ul>
          </div>
          <HeroPhotos products={newest} />
        </div>
      </section>

      <div className="bead-band" aria-hidden />

      <section id="products" className="scroll-mt-24 py-12" aria-label="Products">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {products.length === 0 ? (
            <div className="bead-panel rounded-3xl p-12 text-center sm:p-20">
              <p className="font-display text-3xl font-medium">New pieces are being made</p>
              <p className="mt-2 text-muted-foreground">The first products will appear here soon.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-col gap-5 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
                <nav aria-label="Categories">
                  <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0 [&::-webkit-scrollbar]:hidden">
                    {[null, ...categories].map((name) => {
                      const active = (name ?? null) === category;
                      return (
                        <li key={name ?? "all"} className="shrink-0">
                          <Link
                            href={shopHref({ category: name, sort, q: query })}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "inline-flex h-10 items-center rounded-full border px-5 text-sm font-medium transition-colors",
                              active ? "border-foreground bg-foreground text-background" : "border-border hover:border-foreground/50",
                            )}
                          >
                            {name ?? "All"}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </nav>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
                  <form action="/" method="get" role="search" className="relative">
                    {category && <input type="hidden" name="category" value={category} />}
                    {sort !== "newest" && <input type="hidden" name="sort" value={sort} />}
                    <label htmlFor="shop-search" className="sr-only">Search the shop</label>
                    <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                    <input
                      id="shop-search"
                      name="q"
                      type="search"
                      defaultValue={query}
                      placeholder="Search products"
                      className="h-10 w-full rounded-full border border-border bg-background pl-10 pr-4 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:w-56"
                    />
                  </form>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                    <span className="text-muted-foreground">Sort</span>
                    {SORTS.map((option) => (
                      <Link
                        key={option.value}
                        href={shopHref({ category, sort: option.value, q: query })}
                        aria-current={sort === option.value ? "true" : undefined}
                        className={cn(
                          "underline-offset-4",
                          sort === option.value ? "font-semibold text-foreground underline" : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {option.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>

              <p className="py-5 text-sm text-muted-foreground" aria-live="polite">
                {filtered.length} {filtered.length === 1 ? "product" : "products"}
                {query ? ` for “${query}”` : ""}
                {category ? ` in ${category}` : ""}
                {filtering && (
                  <Link href="/#products" className="ml-3 font-medium text-foreground underline underline-offset-4">
                    Clear all
                  </Link>
                )}
              </p>

              {filtered.length === 0 ? (
                <p className="rounded-3xl border border-dashed border-border p-12 text-center text-muted-foreground">
                  Nothing matches that. Try another word or clear the filters.
                </p>
              ) : (
                <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-3 lg:gap-x-6 lg:gap-y-12">
                  {featured && (
                    <li className="col-span-2 lg:row-span-2">
                      <ShopProductCard product={featured} priority large />
                    </li>
                  )}
                  {rest.map((product) => (
                    <li key={product.id}>
                      <ShopProductCard product={product} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>

      <ShopFooter />
    </main>
  );
}
