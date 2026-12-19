import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import type { ShopProduct } from "@/lib/services/shop";

export function shopFromPrice(product: ShopProduct) {
  return Math.min(...product.options.map((option) => option.price));
}

function priceLabel(product: ShopProduct) {
  const prices = product.options.map((option) => option.price);
  const from = Math.min(...prices);
  const text = `KES ${from.toLocaleString("en-KE")}`;
  return Math.max(...prices) === from ? text : `From ${text}`;
}

export function ShopProductCard({
  product,
  priority = false,
  large = false,
}: {
  product: ShopProduct;
  priority?: boolean;
  large?: boolean;
}) {
  const [cover, second] = product.gallery;
  const sizes = large
    ? "(min-width: 1024px) 50vw, 100vw"
    : "(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, 50vw";

  return (
    <Link href={`/${product.slug}`} className={`group ${large ? "flex h-full flex-col" : "block"}`}>
      <div className={`relative overflow-hidden rounded-2xl bg-secondary ${large ? "aspect-[4/5] lg:aspect-auto lg:min-h-[32rem] lg:flex-1" : "aspect-[4/5]"}`}>
        {cover ? (
          <AppImage
            src={cover}
            alt={product.name}
            fill
            priority={priority}
            sizes={sizes}
            className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div className="bead-panel absolute inset-0 flex items-center justify-center">
            <ShoppingBag className="h-8 w-8 text-foreground/40" aria-hidden />
          </div>
        )}
        {second && (
          <AppImage
            src={second}
            alt=""
            fill
            sizes={sizes}
            className="object-cover opacity-0 transition-opacity duration-500 group-hover:opacity-100"
          />
        )}
      </div>
      <div className="mt-3 space-y-0.5">
        <h3 className={`font-medium leading-snug text-foreground underline-offset-4 group-hover:underline ${large ? "font-display text-2xl" : "text-[15px]"}`}>
          {product.name}
        </h3>
        <p className="text-sm font-semibold tabular-nums">{priceLabel(product)}</p>
        <p className="text-xs text-muted-foreground">Ready in about {product.lead_time_days} days</p>
      </div>
    </Link>
  );
}
