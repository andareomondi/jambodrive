import Link from "next/link";
import { CartLink } from "@/components/shop/cart-link";

/** The shop's own bar under the site navbar: where you are, your orders and your cart. */
export function ShopHeader() {
  return (
    <header className="border-b border-border bg-background">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="font-display text-xl font-medium tracking-tight text-foreground">
          Maasai Market Shop
        </Link>
        <nav className="flex items-center gap-5 text-sm font-medium text-muted-foreground" aria-label="Shop">
          <Link href="/orders" className="hover:text-foreground">Track order</Link>
          <CartLink />
        </nav>
      </div>
    </header>
  );
}
