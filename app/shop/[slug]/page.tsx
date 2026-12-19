import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { ProductGallery } from "@/components/shop/product-gallery";
import { ProductPurchase } from "@/components/shop/product-purchase";
import { ShopProductCard } from "@/components/shop/product-card";
import { ShopFooter } from "@/components/shop/shop-footer";
import { ShopHeader } from "@/components/shop/shop-header";
import { getShopProductBySlug, getShopProducts, getShopSettings } from "@/lib/services/shop";
import { surfaceUrl } from "@/lib/routing/surfaces";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const product = await getShopProductBySlug(slug);
  if (!product) return { title: "Product not found | Cosmara Group" };
  const url = surfaceUrl("shop", `/${product.slug}`);
  return {
    title: `${product.name} | Maasai Market Shop | Cosmara Group`,
    description: product.description.slice(0, 155) || `${product.name}, made to order in Nairobi.`,
    alternates: { canonical: url },
    openGraph: { url, ...(product.gallery[0] ? { images: [product.gallery[0]] } : {}) },
  };
}

function Details({ title, children, open = false }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="group border-b border-border py-5">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="mt-4 max-w-2xl text-[15px] leading-7 text-muted-foreground">{children}</div>
    </details>
  );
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
  const text = encodeURIComponent(product.name);
  const shareLinks = [
    { label: "WhatsApp", href: `https://wa.me/?text=${text}%20${url}` },
    { label: "Facebook", href: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
    { label: "X", href: `https://twitter.com/intent/tweet?url=${url}&text=${text}` },
    { label: "Email", href: `mailto:?subject=${text}&body=${url}` },
  ];

  const similar = allProducts
    .filter((p) => p.id !== product.id && (!product.category || p.category === product.category))
    .slice(0, 4);

  return (
    <main className="min-h-screen bg-background pb-24 text-foreground lg:pb-0">
      <ShopHeader />

      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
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

      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 lg:px-8">
        <ProductGallery images={product.gallery} name={product.name} />

        <div className="lg:sticky lg:top-28 lg:self-start">
          <h1 className="font-display text-4xl font-medium leading-[1.05] tracking-tight text-balance sm:text-5xl">
            {product.name}
          </h1>
          <div className="mt-6">
            <ProductPurchase product={product} courierFee={settings.courier_fee} pickupAddress={settings.pickup_address} />
          </div>
          <ul className="mt-8 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground" aria-label="Share this product">
            <li className="mr-1">Share</li>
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
      </div>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 lg:px-8" aria-label="Product details">
        <div className="max-w-3xl border-t border-border">
          {product.description && (
            <Details title="About this piece" open>
              <p className="whitespace-pre-line">{product.description}</p>
            </Details>
          )}
          <Details title="Delivery">
            <p>
              Each piece is made to order, so it is ready to send in about {product.lead_time_days} days. Courier delivery
              anywhere in Kenya is a flat KES {settings.courier_fee.toLocaleString("en-KE")}. You can also collect it from
              our office{settings.pickup_address ? ` at ${settings.pickup_address}` : ""} at no charge. We message you when
              it is dispatched, and you can follow every step under Track order.
            </p>
          </Details>
          <Details title="Returns">
            <p>
              Because items are made for you, we cannot take returns for change of mind. If your item arrives faulty, ask for
              a refund or an exchange from Track order within 7 days of delivery.
            </p>
          </Details>
        </div>
      </section>

      <div className="bead-band" aria-hidden />

      {similar.length > 0 && (
        <section className="py-16" aria-labelledby="similar-heading">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <h2 id="similar-heading" className="mb-8 font-display text-3xl font-medium">
              {product.category ? `More ${product.category.toLowerCase()}` : "More from the shop"}
            </h2>
            <ul className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4">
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
