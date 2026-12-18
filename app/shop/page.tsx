import type { Metadata } from "next";
import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import { BackToHome } from "@/components/layout/back-to-home";
import { getShopProducts, getShopSettings } from "@/lib/services/shop";
import { surfaceUrl } from "@/lib/routing/surfaces";

export const metadata: Metadata = {
  title: "Maasai Market Shop | Cosmara Group",
  description:
    "Handmade products from Maasai Market makers in Nairobi. Choose a size or colour, we make it to order, and deliver across Kenya or collect from our office.",
  alternates: { canonical: surfaceUrl("shop") },
  openGraph: { url: surfaceUrl("shop") },
};

export const revalidate = 300;

export default async function ShopPage() {
  const [products, settings] = await Promise.all([getShopProducts(), getShopSettings()]);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
      </div>

      <section className="px-4 pb-10 pt-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <h1 className="max-w-3xl font-display text-4xl font-medium leading-tight tracking-tight text-balance sm:text-5xl">
            Handmade by Maasai Market makers
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
            Each piece is made to order by the maker named on it. Choose your size or colour, pay once, and we deliver it
            across Kenya for KES {settings.courier_fee.toLocaleString("en-KE")}, or you collect it from our office.
          </p>
          <div className="mt-6 flex flex-wrap gap-2 text-xs font-medium text-muted-foreground">
            <span className="rounded-full border border-border px-3 py-1.5">Made to order</span>
            <span className="rounded-full border border-border px-3 py-1.5">Full payment upfront</span>
            <span className="rounded-full border border-border px-3 py-1.5">Returns within 7 days for faults</span>
          </div>
        </div>
      </section>

      <section className="px-4 pb-20 sm:px-6 lg:px-8" aria-label="Products">
        <div className="mx-auto max-w-6xl">
          {products.length === 0 ? (
            <p className="rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
              New products are on the way. Check back soon.
            </p>
          ) : (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const from = Math.min(...product.options.map((option) => option.price));
                return (
                  <li key={product.id}>
                    <Link
                      href={`/${product.slug}`}
                      className="group block overflow-hidden rounded-3xl border border-border bg-card transition-colors hover:border-accent/50"
                    >
                      <div className="relative aspect-[4/3] bg-secondary">
                        {product.photo_url ? (
                          <AppImage
                            src={product.photo_url}
                            alt={product.name}
                            fill
                            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                            className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : null}
                      </div>
                      <div className="p-5">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          {product.vendor.name}
                        </p>
                        <h2 className="mt-1 text-lg font-semibold">{product.name}</h2>
                        <div className="mt-3 flex items-center justify-between text-sm">
                          <span className="font-semibold tabular-nums">From KES {from.toLocaleString("en-KE")}</span>
                          <span className="text-muted-foreground">Made in {product.lead_time_days} days</span>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
