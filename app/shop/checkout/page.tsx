import type { Metadata } from "next";
import { CartCheckout } from "@/components/shop/cart-checkout";
import { ShopFooter } from "@/components/shop/shop-footer";
import { ShopHeader } from "@/components/shop/shop-header";
import { getShopSettings } from "@/lib/services/shop";
import { surfaceUrl } from "@/lib/routing/surfaces";

export const metadata: Metadata = {
  title: "Checkout | Maasai Market Shop | Cosmara Group",
  description: "Pay for your cart and place your order.",
  robots: { index: false, follow: false },
  alternates: { canonical: surfaceUrl("shop", "/checkout") },
};

export default async function CheckoutPage() {
  const settings = await getShopSettings();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <ShopHeader />
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <CartCheckout courierFee={settings.courier_fee} pickupAddress={settings.pickup_address} />
      </section>
      <ShopFooter />
    </main>
  );
}
