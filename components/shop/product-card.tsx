import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import type { ShopProduct } from "@/lib/services/shop";

export function shopFromPrice(product: ShopProduct) {
  return Math.min(...product.options.map((option) => option.price));
}

export function ShopProductCard({ product }: { product: ShopProduct }) {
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
          <span className="font-semibold tabular-nums">From KES {shopFromPrice(product).toLocaleString("en-KE")}</span>
          <span className="text-muted-foreground">{product.lead_time_days} days</span>
        </div>
      </div>
    </Link>
  );
}
