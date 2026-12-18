import type { Metadata } from "next";
import Link from "next/link";
import { BackToHome } from "@/components/layout/back-to-home";
import { CartView } from "@/components/shop/cart-view";
import { CartLink } from "@/components/shop/cart-link";
import { ShopFooter } from "@/components/shop/shop-footer";
import { getShopSettings } from "@/lib/services/shop";
import { surfaceUrl } from "@/lib/routing/surfaces";

export const metadata: Metadata = {
  title: "Your cart | Maasai Market Shop | Cosmara Group",
  description: "Review the items in your cart before checking out.",
  robots: { index: false, follow: false },
  alternates: { canonical: surfaceUrl("shop", "/cart") },
};

export default async function CartPage() {
  const settings = await getShopSettings();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
        <nav className="flex items-center gap-5 text-sm font-medium text-muted-foreground" aria-label="Shop help">
          <Link href="/orders" className="hover:text-foreground">Track order</Link>
          <CartLink />
        </nav>
      </div>
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <h1 className="mb-8 font-display text-4xl font-medium tracking-tight">Your cart</h1>
        <CartView courierFee={settings.courier_fee} />
      </section>
      <ShopFooter />
    </main>
  );
}
