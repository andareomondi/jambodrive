import type { Metadata } from "next";
import { Card } from "@/components/ui/card";
import { BackToHome } from "@/components/layout/back-to-home";

export const metadata: Metadata = {
  title: "Privacy Policy | Cosmara Group",
  description:
    "How Cosmara Group collects, uses, stores and protects your personal information across car hire, airport pickups, wedding transport, tours and the Cosmara shop.",
};

const LAST_UPDATED = "December 2026";

const sections: { title: string; paragraphs: string[] }[] = [
  {
    title: "1. Who we are",
    paragraphs: [
      "Cosmara Group operates car hire, airport pickups, wedding transport, tours and the Cosmara shop in Kenya under the Cosmara name. This policy explains how Cosmara Group, as the data controller, handles personal information when you use our website, create an account, make a booking or contact us.",
      "If you have questions about this policy or your data, contact cosmaragroup@gmail.com.",
    ],
  },
  {
    title: "2. Information we collect",
    paragraphs: [
      "Account details: your name, email address, phone number and password. Your password is handled by our sign-in provider; we never see it in plain text. If you sign in with Google, we receive the name and email address on your Google account and do not receive your Google password.",
      "Booking details: the vehicle or service you chose, pickup and return dates and locations, the number of passengers or vehicles, any extras you select, and the price and payment status.",
      "Shop orders: the products, sizes or colours you chose, the name and phone number of the person collecting or receiving the order, and, for courier delivery, the town and address to deliver to. We also keep the order's progress, any tracking number, and any return request you make.",
      "Payment details: your phone number when you pay by M-Pesa, and the payment reference and amount returned by our payment processor. We do not store card numbers. Card details are entered on the payment processor's own page.",
      "Reviews and enquiries: the rating, review text, wedding or tour request details, and any messages you send through our contact form.",
      "Technical information: basic device and browser details needed to keep the site working and secure.",
    ],
  },
  {
    title: "3. How we use your information",
    paragraphs: [
      "We use your information to create and manage your account, take and deliver your bookings, take payment, send receipts and booking updates, respond to your enquiries, publish approved reviews, keep the site secure and prevent abuse, and meet our legal and accounting obligations.",
      "Our team receives an internal email for each booking, payment and enquiry so that we can act on it. These emails contain the details needed to serve you.",
    ],
  },
  {
    title: "4. Who we share it with",
    paragraphs: [
      "We share information only with the service providers we need to run the site and deliver your service:",
      "Supabase, which hosts our database and sign-in system. Paystack, which processes payments. Resend, which sends our emails. Cloudflare Turnstile, which checks that forms are filled in by people rather than automated tools. Our drivers, facilitators and vehicle partners, but only the details needed for your trip. Courier companies, for shop orders sent by courier: they receive the recipient's name, phone number and delivery address.",
      "We do not sell your personal information. We may disclose information where the law requires it.",
    ],
  },
  {
    title: "5. Cookies and information stored on your device",
    paragraphs: [
      "Sign-in: we set session cookies so that you stay signed in. These are needed for the site to work.",
      "Booking progress: if you start a booking and sign in part way through, we keep your entries in your browser's local storage for up to seven days so you can continue. This stays on your device and can be cleared at any time from your browser settings.",
      "Analytics and tags: our site uses Google Tag Manager. Where any tag sets cookies that are not needed for the site to work, we will ask for your consent before it runs and you can refuse it without losing access to our services.",
    ],
  },
  {
    title: "6. How long we keep it",
    paragraphs: [
      "We keep booking and payment records for as long as needed to serve you and to meet our tax, accounting and legal obligations. Account details are kept while your account is active. Enquiries and contact messages are kept only as long as needed to respond and follow up.",
      "You can ask us to delete your account. Some records must be kept for legal reasons, and we will tell you if that applies.",
    ],
  },
  {
    title: "7. Keeping your information safe",
    paragraphs: [
      "We limit access to personal information to staff who need it for their work, protect data in transit with encryption, and restrict database access by user role. No system is completely secure, so please keep your sign-in details private and tell us straight away if you think your account has been used without your permission.",
    ],
  },
  {
    title: "8. Your rights",
    paragraphs: [
      "Under the Kenya Data Protection Act, 2019, you have the right to access the personal information we hold about you, ask us to correct it, ask us to delete it in certain cases, object to certain uses, and withdraw consent where we rely on it.",
      "To exercise these rights, email cosmaragroup@gmail.com. We will respond within a reasonable time. If you are not satisfied with our response, you can complain to the Office of the Data Protection Commissioner in Kenya.",
    ],
  },
  {
    title: "9. Children",
    paragraphs: [
      "Our services are for adults who can enter into a contract. Please do not give us information about anyone under 18 unless you are their parent or guardian and are arranging a service for them.",
    ],
  },
  {
    title: "10. Changes to this policy",
    paragraphs: [
      "We may update this policy from time to time. The version on this page is the current one, and the date at the top shows when it was last changed. For significant changes we will tell registered customers by email.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <BackToHome />
        </div>

        <section className="py-12 md:py-16 px-4 sm:px-6 lg:px-8 bg-secondary/50">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-4 text-balance">
              Privacy Policy
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl text-balance">
              What we collect when you book with Cosmara Group, why we need it,
              who we share it with, and what you can ask us to do with it.
            </p>
            <p className="text-sm text-muted-foreground mt-4">
              Last updated: {LAST_UPDATED}
            </p>
          </div>
        </section>

        <section className="py-12 md:py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto space-y-6">
            {sections.map((section) => (
              <Card key={section.title} className="p-6 md:p-8 shadow-sm">
                <h2 className="text-xl font-bold text-foreground mb-3">
                  {section.title}
                </h2>
                <div className="space-y-3">
                  {section.paragraphs.map((text) => (
                    <p
                      key={text}
                      className="text-muted-foreground leading-relaxed"
                    >
                      {text}
                    </p>
                  ))}
                </div>
              </Card>
            ))}

            <Card className="p-6 md:p-8 shadow-sm border-accent/20 bg-accent/5">
              <h2 className="text-xl font-bold text-foreground mb-4">
                Contact us about your data
              </h2>
              <div className="space-y-2 text-muted-foreground">
                <p>
                  <span className="font-medium text-foreground">Email:</span>{" "}
                  cosmaragroup@gmail.com
                </p>
                <p>
                  <span className="font-medium text-foreground">Phone:</span>{" "}
                  +254 758 500943
                </p>
                <p>
                  <span className="font-medium text-foreground">Address:</span>{" "}
                  Nairobi, Kenya
                </p>
              </div>
            </Card>
          </div>
        </section>
      </main>
    </div>
  );
}
