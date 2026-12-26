import Link from "next/link";
import type { Metadata } from "next";
import { CalendarCheck, Camera, CircleDollarSign, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { BackToHome } from "@/components/layout/back-to-home";
import { surfaceUrl } from "@/lib/routing/surfaces";

const PAGE_URL = surfaceUrl("main", "/partners");

export const metadata: Metadata = {
  title: "Offer Your Car for Hire in Kenya | Cosmara Car Partners",
  description:
    "Earn a daily payout by offering your car to Cosmara Group for hire in Kenya. We handle bookings, pricing and payments. Apply online in minutes.",
  keywords: [
    "offer my car for hire Kenya",
    "car rental partner Kenya",
    "earn money from my car Nairobi",
    "car hire partnership Kenya",
    "list my car for rent Kenya",
  ],
  alternates: { canonical: PAGE_URL },
  robots: { index: true, follow: true },
  openGraph: {
    title: "Earn from your car with Cosmara Car Partners",
    description: "Offer your car to Cosmara Group for hire in Kenya and earn a payout for every day it is rented.",
    url: PAGE_URL,
  },
};

const steps = [
  {
    icon: Camera,
    title: "Tell us about your car",
    body: "Add your car's make, model, year, type and features, with at least five clear photos of it.",
  },
  {
    icon: ShieldCheck,
    title: "We review every request",
    body: "Our team checks your details and photos. Your car is only listed for hire once it is approved.",
  },
  {
    icon: CalendarCheck,
    title: "We bring the bookings",
    body: "Customers book your car through Cosmara. You can follow every booking in your partner dashboard.",
  },
  {
    icon: CircleDollarSign,
    title: "Get paid per rented day",
    body: "You earn your agreed payout for each day your car is hired, shown clearly in your dashboard.",
  },
];

const faqs = [
  {
    question: "Who can offer a car?",
    answer:
      "Anyone aged 18 or older with a car to offer. You can offer one car or several, and you sign in with a Cosmara account to apply.",
  },
  {
    question: "Is my car listed straight away?",
    answer:
      "No. Every request is reviewed by our team first. Your car only appears for hire once it is approved, and you get an email when we decide.",
  },
  {
    question: "What photos do I need?",
    answer:
      "At least five clear photos of each car. You can upload JPEG, PNG or WebP files up to 5MB each, and your progress is saved so you can add them later.",
  },
  {
    question: "How do I track my earnings?",
    answer:
      "Your partner dashboard shows each car, its bookings, and your estimated payout for confirmed, completed and pending bookings.",
  },
];

const serviceJsonLd = {
  "@context": "https://schema.org",
  "@type": "Service",
  name: "Car partner programme",
  serviceType: "Car hire partnership",
  description:
    "Offer your car to Cosmara Group for hire in Kenya and earn a payout for every day it is rented.",
  url: PAGE_URL,
  provider: {
    "@type": "Organization",
    name: "Cosmara Group",
    url: surfaceUrl("main"),
  },
  areaServed: { "@type": "Country", name: "Kenya" },
};

const breadcrumbJsonLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: surfaceUrl("main") },
    { "@type": "ListItem", position: 2, name: "Car partners", item: PAGE_URL },
  ],
};

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((faq) => ({
    "@type": "Question",
    name: faq.question,
    acceptedAnswer: { "@type": "Answer", text: faq.answer },
  })),
};

export default function PartnersPage() {
  return (
    <main className="mx-auto w-full max-w-5xl space-y-16 px-4 py-8 sm:px-6 lg:px-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(serviceJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <BackToHome />

      <section className="space-y-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Cosmara Car Partners</p>
        <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">Earn from the car you already own</h1>
        <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
          Offer your car to Cosmara Group for hire in Kenya. We find the customers, handle the bookings, and pay you for every
          day your car is rented.
        </p>
        <div className="flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Button asChild size="lg">
            <Link href="/dashboard/partner/apply">Apply to become a partner</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/dashboard/partner">Partner dashboard</Link>
          </Button>
        </div>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold">How it works</h2>
        <ol className="grid gap-4 sm:grid-cols-2">
          {steps.map((step, index) => (
            <Card key={step.title} className="p-6 space-y-2">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <step.icon className="h-4 w-4" />
                </span>
                <h3 className="font-semibold">
                  {index + 1}. {step.title}
                </h3>
              </div>
              <p className="text-sm text-muted-foreground">{step.body}</p>
            </Card>
          ))}
        </ol>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold">Before you apply</h2>
        <ul className="list-disc space-y-2 pl-6 text-muted-foreground">
          <li>You must be 18 or older to offer a car.</li>
          <li>Each car needs its details and at least five clear photos.</li>
          <li>You agree to our review. Nothing is listed for hire until it is approved.</li>
        </ul>
      </section>

      <section className="space-y-6">
        <h2 className="text-2xl font-semibold">Questions</h2>
        <div className="space-y-4">
          {faqs.map((faq) => (
            <details key={faq.question} className="rounded-lg border p-4">
              <summary className="cursor-pointer font-medium">{faq.question}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border p-8 text-center space-y-4">
        <h2 className="text-2xl font-semibold">Ready to put your car to work?</h2>
        <p className="text-muted-foreground">Applying takes a few minutes. You can save and come back at any time.</p>
        <Button asChild size="lg">
          <Link href="/dashboard/partner/apply">Start your application</Link>
        </Button>
      </section>
    </main>
  );
}
