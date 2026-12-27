import type { Metadata, Viewport } from "next";
import { surfaceUrl } from "@/lib/routing/surfaces";
import { listedServices } from "@/lib/platform/registry";
import Script from "next/script";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { Navbar } from "@/components/layout/navbar";
import { Footer } from "@/components/layout/footer";
import "./globals.css";
import { FloatingSupport } from "@/components/home/floating-support";
import AuthProvider from "@/components/auth/auth-provider";
import { RouteProgress } from "@/components/layout/route-progress";
import { CommandBar } from "@/components/layout/command-bar";
import { BusinessContextBar } from "@/components/layout/business-context-bar";
import { SlowNetworkNotice } from "@/components/layout/slow-network-notice";

// export const dynamic = "force-dynamic";

const manrope = Manrope({
  variable: "--font-manrope",
  display: "swap",
  subsets: ["latin"],
});

const cormorant = Cormorant_Garamond({
  variable: "--font-display",
  display: "swap",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const GROUP_DESCRIPTION =
  "Cosmara Group brings car hire, airport transfers, wedding transport, tours and more under one account.";

const groupServices = listedServices().map((service) => ({
  "@type": "Organization",
  name: `Cosmara ${service.name}`,
  url: surfaceUrl(service.key),
}));

export const metadata: Metadata = {
  title: {
    default: "Cosmara Group | Car hire, airport transfers, weddings and tours in Kenya",
    template: "%s | Cosmara",
  },
  description: GROUP_DESCRIPTION,
  keywords: [
    "car hire Nairobi",
    "car rental Kenya",
    "affordable car hire Nairobi",
    "cheap car hire Nairobi",
    "affordable car rental Kenya",
    "low cost car hire Nairobi",
    "luxury car hire Nairobi",
    "premium car rental Kenya",
    "SUV hire Nairobi",
    "economy car hire Nairobi",
    "safari car hire Kenya",
    "wedding car hire Nairobi",
    "wedding transport Kenya",
    "wedding transport quote Nairobi",
    "wedding cars Nairobi",
    "Cosmara car hire",
    "airport pickup Nairobi",
    "airport pickup Kenya",
    "JKIA airport transfer",
    "airport transfer Nairobi",
    "Nairobi airport transfer booking",
    "JKIA car hire",
    "premium car hire Nairobi",
    "car rental Nairobi",
    "car hire Nairobi Kenya",
    "car hire Kenya",
  ],
  metadataBase: new URL("https://cosmara.co.ke"),
  openGraph: {
    title: "Cosmara Group | Car hire, airport transfers, weddings and tours in Kenya",
    description: GROUP_DESCRIPTION,
    url: "https://cosmara.co.ke",
    siteName: "Cosmara",
    locale: "en_KE",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Cosmara Group | Car hire, airport transfers, weddings and tours in Kenya",
    description: GROUP_DESCRIPTION,
    images: ["/hero/car1.webp"],
  },
  robots: {
    index: true,
    follow: true,
  },
  applicationName: "Cosmara",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#D07D50",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${manrope.variable} ${cormorant.variable} font-sans antialiased min-h-screen`}
      >
        <Script id="gtm" strategy="afterInteractive">
          {`
            (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
            new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
            j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
            'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','GTM-WRQ2CX3F');
          `}
        </Script>

        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-WRQ2CX3F"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>

        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "Organization",
              "@id": "https://cosmara.co.ke/#organization",
              name: "Cosmara Group",
              url: "https://cosmara.co.ke",
              logo: "https://cosmara.co.ke/favicon.ico",
              description: GROUP_DESCRIPTION,
              telephone: "+254758500943",
              email: "cosmaragroup@gmail.com",
              address: {
                "@type": "PostalAddress",
                addressLocality: "Nairobi",
                addressCountry: "KE",
              },
              areaServed: { "@type": "Country", name: "Kenya" },
              subOrganization: groupServices,
            }).replace(/</g, "\\u003c"),
          }}
        />

        <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
          <AuthProvider>
            <a
              href="#main-content"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-foreground"
            >
              Skip to content
            </a>
            <RouteProgress />
            <Navbar />
            {children}
            <CommandBar />
            <SlowNetworkNotice />
            <FloatingSupport />
            <Footer />
            <Toaster
              richColors
              closeButton
              position="top-right"
              expand
              visibleToasts={3}
              duration={4200}
            />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
