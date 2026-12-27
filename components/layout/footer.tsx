import Link from "next/link";
import { Mail, Phone, MapPin } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { surfaceUrl } from "@/lib/routing/surfaces";

export function Footer() {
  const currentYear = 2026;

  return (
    <footer className="bg-secondary border-t border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6 mb-8">
          {/* Company Info */}
          <div className="sm:col-span-2 lg:col-span-1">
            <div className="flex items-center gap-2 mb-4">
              <AppImage
                src="/favicon.ico"
                alt="Cosmara Logo"
                width={32}
                height={32}
                className="w-8 h-8 rounded-full"
              />
              <span className="font-bold text-lg text-foreground">Cosmara</span>
            </div>
            <p className="text-muted-foreground text-sm">
              One Family of Services from Car Rentals, Chauffeur Services,
              Airport Transfers, Wedding Events, Tours and Excursions. We are
              committed to providing exceptional service and unforgettable
              experiences.
            </p>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-semibold text-foreground mb-4">Quick Links</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href={surfaceUrl("main")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Back to Homepage"
                >
                  Home
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("cars")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="View our cars"
                >
                  Browse Cars
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("gallery")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="View our catalogue"
                >
                  Gallery
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("main", "/partners")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Offer your car to Cosmara and earn a daily payout"
                >
                  Become a car partner
                </Link>
              </li>
              <li>
                {/* Auth-protected routes shouldn't prefetch automatically */}
                <Link
                  href="/dashboard"
                  prefetch={false}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="View Profile"
                >
                  Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* Services */}
          <div>
            <h3 className="font-semibold text-foreground mb-4">Services</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href={surfaceUrl("cars", "/?service=self-chauffeured")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Self Drive"
                >
                  Self Drive
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("cars", "/?service=chauffeured")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Get Personal Driver"
                >
                  Chauffeured
                </Link>
              </li>

              <li>
                <Link
                  href={surfaceUrl("airport")}
                  prefetch={true}
                  className="text-muted-foreground hover:text-accent transition-colors cursor-not-allowed"
                  title="Airport Transfers"
                >
                  Airport Transfers
                </Link>
              </li>

              <li>
                <Link
                  href={surfaceUrl("weddings")}
                  prefetch={true}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Planning your wedding? We can help"
                >
                  Wedding Events
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("tours")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Explore tours and excursions"
                >
                  Tours and excursions
                </Link>
              </li>
            </ul>
          </div>

          {/* Support */}
          <div>
            <h3 className="font-semibold text-foreground mb-4">Support</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link
                  href={surfaceUrl("main", "/faq")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Frequently Asked Questions"
                >
                  FAQ
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("main", "/contact")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Reach out to Us"
                >
                  Contact Us
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("main", "/terms")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Terms and Conditions"
                >
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link
                  href={surfaceUrl("main", "/privacy")}
                  className="text-muted-foreground hover:text-accent transition-colors"
                  title="Privacy Policy"
                >
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>

          {/* Contact Info */}
          <div>
            <h3 className="font-semibold text-foreground mb-4">Contact</h3>
            <ul className="space-y-3 text-sm">
              <li className="flex gap-2 items-start text-muted-foreground">
                <Phone className="w-4 h-4 mt-1 flex-shrink-0" />
                <span>
                  <a
                    href="tel:+254758500943"
                    className="hover:text-accent transition-colors"
                  >
                    +254 758 500943
                  </a>
                </span>
              </li>
              <li className="flex gap-2 items-start text-muted-foreground">
                <Mail className="w-4 h-4 mt-1 flex-shrink-0" />
                <span>
                  <a
                    href="mailto:cosmaragroup@gmail.com"
                    className="hover:text-accent transition-colors"
                  >
                    cosmaragroup@gmail.com{" "}
                  </a>
                </span>
              </li>
              <li className="flex gap-2 items-start text-muted-foreground">
                <MapPin className="w-4 h-4 mt-1 flex-shrink-0" />
                <span>Nairobi, Kenya</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-border pt-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-muted-foreground">
            <p>&copy; {currentYear} Cosmara. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <ThemeSwitcher />
              <Link
                href="/privacy"
                className="hover:text-accent transition-colors"
              >
                Privacy Policy
              </Link>
              <Link
                href="/terms"
                className="hover:text-accent transition-colors"
              >
                Terms of Service
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
