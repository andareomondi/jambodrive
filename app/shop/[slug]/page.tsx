import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppImage } from "@/components/ui/app-image";
import { BackToHome } from "@/components/layout/back-to-home";
import { ProductCheckout } from "@/components/shop/product-checkout";
import { getShopProductBySlug, getShopSettings } from "@/lib/services/shop";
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
  const [product, settings] = await Promise.all([getShopProductBySlug(slug), getShopSettings()]);
  if (!product) notFound();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-6xl px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
      </div>

      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px] lg:px-8">
        <div className="space-y-8">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl bg-secondary">
            {product.photo_url ? (
              <AppImage src={product.photo_url} alt={product.name} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
            ) : null}
          </div>

          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">{product.vendor.name}</p>
            <h1 className="mt-2 font-display text-4xl font-medium leading-tight tracking-tight text-balance sm:text-5xl">
              {product.name}
            </h1>
            {product.description && (
              <p className="mt-5 max-w-2xl whitespace-pre-line text-base leading-7 text-muted-foreground">{product.description}</p>
            )}
          </div>

          {product.vendor.story && (
            <section className="rounded-3xl border border-border bg-card p-6 sm:p-8" aria-labelledby="maker-heading">
              <h2 id="maker-heading" className="font-display text-2xl font-medium">
                About the maker
              </h2>
              <p className="mt-2 text-sm font-semibold">{product.vendor.name}</p>
              <p className="mt-3 whitespace-pre-line text-base leading-7 text-muted-foreground">{product.vendor.story}</p>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm sm:p-7">
            <h2 className="font-display text-2xl font-medium">Order yours</h2>
            <p className="mt-1 text-sm text-muted-foreground">Made in about {product.lead_time_days} days</p>
            <div className="mt-6">
              <ProductCheckout product={product} courierFee={settings.courier_fee} pickupAddress={settings.pickup_address} />
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
