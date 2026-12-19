import type { Metadata } from "next";
import { CartView } from "@/components/shop/cart-view";
import { CheckoutSteps } from "@/components/shop/checkout-steps";
import { ShopFooter } from "@/components/shop/shop-footer";
import { ShopHeader } from "@/components/shop/shop-header";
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
      <ShopHeader />
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <CheckoutSteps current={1} />
        <h1 className="mb-8 font-display text-4xl font-medium tracking-tight sm:text-5xl">Your cart</h1>
        <CartView courierFee={settings.courier_fee} />
      </section>
      <ShopFooter />
    </main>
  );
}
