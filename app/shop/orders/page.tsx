import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackToHome } from "@/components/layout/back-to-home";
import { OrderCard } from "@/components/shop/order-card";
import { getCustomerShopOrders } from "@/lib/services/shop";
import { createClient } from "@/lib/supabase/server";
import { surfaceUrl } from "@/lib/routing/surfaces";

export const metadata: Metadata = {
  title: "Your shop orders | Cosmara Group",
  robots: { index: false, follow: false },
  alternates: { canonical: surfaceUrl("shop", "/orders") },
};

export default async function ShopOrdersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const back = surfaceUrl("shop", "/orders");
    redirect(surfaceUrl("main", `/auth/login?returnUrl=${encodeURIComponent(back)}`));
  }

  const orders = await getCustomerShopOrders();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="mx-auto w-full max-w-4xl px-4 pt-6 sm:px-6 lg:px-8">
        <BackToHome />
      </div>
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-4xl font-medium tracking-tight">Your orders</h1>
            <p className="mt-2 text-muted-foreground">Follow each order from making to delivery.</p>
          </div>
          <Link href="/" className="text-sm font-semibold text-accent underline underline-offset-4">
            Keep shopping
          </Link>
        </div>

        {orders.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-border p-10 text-center text-muted-foreground">
            You have not placed a shop order yet.
          </p>
        ) : (
          orders.map((order) => <OrderCard key={order.id} order={order} />)
        )}
      </div>
    </main>
  );
}
