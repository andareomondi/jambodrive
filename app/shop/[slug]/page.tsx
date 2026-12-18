import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppImage } from "@/components/ui/app-image";
import { BackToHome } from "@/components/layout/back-to-home";
import { ProductCheckout } from "@/components/shop/product-checkout";
import { ShopProductCard, shopFromPrice } from "@/components/shop/product-card";
import { ShopFooter } from "@/components/shop/shop-footer";
import { getShopProductBySlug, getShopProducts, getShopSettings } from "@/lib/services/shop";
import { surfaceUrl } from "@/lib/routing/surfaces";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getShopProductBySlug(slug);
  if (!product) return { title: "Product not found | Cosmara Group" };
  const url = surfaceUrl("shop", `/${product.slug}`);
  return {
    title: `${product.name} by ${product.vendor.name} | Cosmara Group`,
    description: product.description.slice(0, 155) || `${product.name}, made to order by ${product.vendor.name}.`,
    alternates: { canonical: url },
    openGraph: { url },
  };
}

export default async function ShopProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [product, settings, allProducts] = await Promise.all([
    getShopProductBySlug(slug),
    getShopSettings(),
    getShopProducts(),
  ]);
  if (!product) notFound();

  const url = encodeURIComponent(surfaceUrl("shop", `/${product.slug}`));
  const text = encodeURIComponent(`${product.name} by ${product.vendor.name}`);
  const shareLinks = [
    { label: "WhatsApp", href: `https://wa.me/?text=${text}%20${url}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
    { label: "X", href: `https://twitter.com/intent/tweet?url=${url}&text=${text}` },
    { label: "Email", href: `mailto:?subject=${text}&body=${url}` },
  ];

  const similar = allProducts
    .filter((p) => p.id !== product.id && (product.category ? p.category === product.category : p.vendor.id === product.vendor.id))
    .slice(0, 4);
  const cheapest = shopFromPrice(product);

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
        <nav className="flex items-center gap-5 text-sm font-medium text-muted-foreground" aria-label="Shop help">
          <Link href="/orders" className="hover:text-foreground">Track order</Link>
          <Link href={surfaceUrl("main", "/contact")} className="hover:text-foreground">Contact</Link>
        </nav>
      </div>

      <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground">Shop</Link>
          {product.category && (
            <>
              <span aria-hidden>/</span>
              <Link href={`/?category=${encodeURIComponent(product.category)}`} className="hover:text-foreground">
                {product.category}
              </Link>
            </>
          )}
          <span aria-hidden>/</span>
          <span className="text-foreground" aria-current="page">{product.name}</span>
        </nav>
      </div>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:px-8">
        <div className="space-y-14">
          <div className="relative aspect-[4/5] overflow-hidden rounded-3xl bg-secondary sm:aspect-[4/3]">
            {product.photo_url ? (
              <AppImage src={product.photo_url} alt={product.name} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
            ) : null}
          </div>

          {product.description && (
            <section aria-labelledby="description-heading">
              <h2 id="description-heading" className="font-display text-2xl font-medium">Description</h2>
              <p className="mt-4 max-w-2xl whitespace-pre-line text-base leading-7 text-muted-foreground">{product.description}</p>
            </section>
          )}

          {product.vendor.story && (
            <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="maker-heading">
              <h2 id="maker-heading" className="font-display text-2xl font-medium">About the maker</h2>
              <p className="mt-2 text-sm font-semibold">{product.vendor.name}</p>
              <p className="mt-3 whitespace-pre-line text-base leading-7 text-muted-foreground">{product.vendor.story}</p>
            </section>
          )}
        </div>

        <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">{product.vendor.name}</p>
            <h1 className="mt-2 font-display text-4xl font-medium leading-tight tracking-tight text-balance">{product.name}</h1>
            <p className="mt-3 text-lg font-semibold tabular-nums">From KES {cheapest.toLocaleString("en-KE")}</p>
            <p className="mt-1 text-sm text-muted-foreground">Made to order in about {product.lead_time_days} days</p>
            <ul className="mt-4 flex flex-wrap gap-2 text-xs font-medium text-muted-foreground" aria-label="Share">
              {shareLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex rounded-full border border-border px-3 py-1.5 hover:border-foreground/40 hover:text-foreground"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-medium">Order yours</h2>
            <div className="mt-6">
              <ProductCheckout product={product} courierFee={settings.courier_fee} pickupAddress={settings.pickup_address} />
            </div>
          </div>
        </aside>
      </div>

      {similar.length > 0 && (
        <section className="border-t border-border px-4 py-16 sm:px-6 lg:px-8" aria-labelledby="similar-heading">
          <div className="mx-auto max-w-6xl">
            <h2 id="similar-heading" className="mb-8 font-display text-2xl font-medium">
              {product.category ? `More ${product.category}` : `More from ${product.vendor.name}`}
            </h2>
            <ul className="grid grid-cols-2 gap-6 lg:grid-cols-4">
              {similar.map((item) => (
                <li key={item.id}>
                  <ShopProductCard product={item} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <ShopFooter />
    </main>
  );
}
