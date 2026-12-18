import Link from "next/link";
import { surfaceUrl } from "@/lib/routing/surfaces";

export function ShopFooter() {
  return (
    <footer className="border-t border-border px-4 py-10 text-sm sm:px-6 lg:px-8">
      <nav className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 text-muted-foreground" aria-label="Shop policies">
        <Link href={surfaceUrl("main", "/faq")} className="hover:text-foreground">Delivery and returns</Link>
        <Link href={surfaceUrl("main", "/terms")} className="hover:text-foreground">Terms</Link>
        <Link href={surfaceUrl("main", "/privacy")} className="hover:text-foreground">Privacy</Link>
        <Link href={surfaceUrl("main", "/contact")} className="hover:text-foreground">Contact</Link>
      </nav>
    </footer>
  );
}
