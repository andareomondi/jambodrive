import { Metadata } from "next";
import { ChevronDown } from "lucide-react";
import { BackToHome } from "@/components/layout/back-to-home";

export const metadata: Metadata = {
  title: "Cosmara Group FAQs | Car Hire, Airport Pickups, Weddings and Tours in Kenya",
  description:
    "Answers about Cosmara Group's services in Kenya: car hire, airport pickups, wedding transport and tours, plus one account, payments, cancellations and bookings.",
  alternates: {
    canonical: "/faq",
  },
  openGraph: {
    title: "Cosmara Group FAQs | Kenya",
    description:
      "Learn how to book car hire, airport pickups, wedding transport and tours with Cosmara Group in Kenya.",
    url: "https://cosmara.co.ke/faq",
  },
};

const faqs = [
  {
    question: "What is the Cosmara shop?",
    answer:
      "The shop sells handmade goods from Maasai Market makers. Pick a size or colour where options are offered, choose courier delivery or pickup from our office, and pay in full upfront.",
  },
  {
    question: "Are shop items in stock?",
    answer:
      "No. Every item is made to order, so there is no stock to pick from. Each product page shows its lead time, the time we need to make it before it is ready to dispatch.",
  },
  {
    question: "How much does shop delivery cost?",
    answer:
      "Courier delivery to anywhere in Kenya is a flat fee, shown at checkout before you pay. You can also collect your order from our office for no delivery fee.",
  },
  {
    question: "How do I track my shop order?",
    answer:
      "Sign in and open My Orders from the shop. You can see each step of your order, from being made to packed, dispatched and delivered or collected, and the courier tracking number once your order has been dispatched.",
  },
  {
    question: "Can I return a shop item?",
    answer:
      "Items are made to order, so we cannot accept returns for change of mind. If your item arrives faulty, request a refund or exchange from My Orders within 7 days of delivery.",
  },
  {
    question: "What is Cosmara Group?",
    answer:
      "Cosmara Group is a family of services under one name: car hire, airport pickups, wedding transport, tours and excursions, and more to come. Each service has its own page, and one Cosmara account works across all of them.",
  },
  {
    question: "Do I need a separate account for each service?",
    answer:
      "No. Sign in once with your Cosmara account and you can book any of our services, view your bookings, and make payments from one place.",
  },
  {
    question: "How do I pay?",
    answer:
      "We accept card payments and M-Pesa through our secure payment partners. Prices are shown in Kenyan shillings (KES). Some services, such as wedding transport and tours, are quoted individually before you pay.",
  },
  {
    question: "Do I need to pay before my booking is confirmed?",
    answer:
      "Bookings are confirmed once payment is received or a written confirmation is issued. For services that are quoted, your booking is confirmed after you accept the quote and the required payment or deposit is made.",
  },
  {
    question: "How do I book an airport pickup?",
    answer:
      "Choose your airport and destination, enter your flight details and arrival time, and pay the upfront fare. Please give accurate flight information so that our driver can meet you on time. If your flight is delayed, we will try to adjust the pickup, but we cannot guarantee it if the change is too late.",
  },
  {
    question: "What is wedding transport and how do I book it?",
    answer:
      "We provide wedding cars and convoys. Share your date, budget, number of cars, preferred car types, colour scheme and venue, and we will send you a tailored quote. Your booking is confirmed when you accept the quote and the required payment or deposit is made.",
  },
  {
    question: "How do tours and excursions work?",
    answer:
      "Tell us what you would like to see, such as a safari, a coast trip or a day trip, along with your travel date and group size. We will prepare an itinerary and quote. Once you accept it and pay, your tour is confirmed. Schedules can change because of weather or park closures, and we will tell you as soon as possible if they do.",
  },
  {
    question: "Can I change or cancel a tour, wedding or airport booking?",
    answer:
      "Each service shows its own cancellation and change terms before you confirm. Changes to dates, locations or group size may change the price and depend on availability. Contact our support team if you need to change a booking.",
  },
  {
    question: "How do I book a car?",
    answer:
      "Simply browse our car listings, select your desired vehicle, choose your pickup and return dates and locations, then proceed to checkout. You can book online or call our support team for assistance.",
  },
  {
    question: "What documents do I need to rent a car?",
    answer:
      "You will need a valid government-issued ID, a valid driver's license, proof of insurance, and a credit card for the security deposit. International renters may need additional documentation.",
  },
  {
    question: "Can I modify or cancel my car hire booking?",
    answer:
      "You can modify or cancel your booking through your dashboard up to 24 hours before pickup. Cancellations made within 24 hours may incur fees. Confirmed bookings cannot be modified—you would need to cancel and rebook.",
  },
  {
    question: "What is the age requirement for renting a car?",
    answer:
      "You must be at least 21 years old to rent from Cosmara. Some premium vehicles may require you to be 25 years or older. A valid driver's license is required.",
  },
  {
    question: "Do you offer insurance coverage?",
    answer:
      "Yes, we offer comprehensive insurance options including basic coverage, premium coverage with lower deductibles, and additional protection plans. Insurance can be added during the booking process.",
  },
  {
    question: "What if I damage the car during my rental?",
    answer:
      "Minor damages may be covered under your insurance plan. Report any damage immediately to our support team. You may be charged for damages not covered by your insurance plan based on the extent of damage.",
  },
  {
    question: "Can I extend my car rental period?",
    answer:
      "Yes, you can extend your rental period through your dashboard if the vehicle is available. Extensions are subject to availability and may have different pricing. Contact support for assistance with long-term extensions.",
  },
  {
    question: "Is fuel included in the car rental?",
    answer:
      "Rentals include a full tank of fuel. You must return the vehicle with a full tank as well. If the vehicle is returned with less than a full tank, you will be charged for fuel refill at standard rates.",
  },
  {
    question: "What happens if I return the car late?",
    answer:
      "Late returns incur additional charges based on your rental agreement. We charge hourly rates for returns up to 24 hours late, and daily rates for returns beyond that. Contact support if you anticipate a late return.",
  },
  {
    question: "How do I offer my car to Cosmara as a partner?",
    answer:
      "Sign in to your Cosmara account and open the partner application from the Partners page or your account menu. Enter your personal details and the number of cars you want to offer, add the details and at least five photos for each car, then submit your request for review.",
  },
  {
    question: "Who can become a car partner?",
    answer:
      "Anyone aged 18 or older who wants to offer one or more cars for hire through Cosmara. You can save your progress and come back to finish your application at any time.",
  },
  {
    question: "Is my car listed for hire as soon as I apply?",
    answer:
      "No. Every request is reviewed by our team first. Your cars only appear for hire once they are approved, and we email you when we have decided.",
  },
  {
    question: "What photos do I need to provide for my car?",
    answer:
      "At least five clear photos for each car. You can upload JPEG, PNG or WebP files of up to 5MB each. Your application cannot be submitted until every car has its details and at least five photos.",
  },
  {
    question: "How are partner payouts calculated?",
    answer:
      "You set a payout per rented day for each car when you apply. Your partner dashboard shows the estimated payout for each booking, based on the number of days booked. Cosmara sets the rental price customers pay, which can differ from your payout.",
  },
  {
    question: "How will I know when my car is booked?",
    answer:
      "We email you when one of your approved cars is booked, whether the customer chose to pay now or pay later in person. The email shows the car, dates, locations, days and your estimated payout. Renter details are never shared with partners.",
  },
  {
    question: "Can I see the bookings made on my car?",
    answer:
      "Yes. Your partner dashboard lists every booking on your cars, with its dates, status and estimated payout. You can also see how much each car has earned.",
  },
  {
    question: "Can I change or remove a car I have listed?",
    answer:
      "Contact our support team to change or remove a listed car. At the moment changes are handled by our team, not from the partner dashboard, which is view only.",
  },
];

export default function FAQPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1">
        <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <BackToHome />
        </div>
        {/* Hero Section */}
        <section className="py-12 md:py-16 px-4 sm:px-6 lg:px-8 bg-secondary/50">
          <div className="max-w-7xl mx-auto">
            <h1 className="text-3xl md:text-5xl font-bold text-foreground mb-4 text-balance">
              Frequently Asked Questions
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl text-balance">
              Find answers to common questions about Cosmara Group&apos;s services, including car hire, airport pickups, wedding transport and tours. Can&apos;t
              find what you&apos;re looking for? Contact our support team.
            </p>
          </div>
        </section>

        {/* FAQ Content */}
        <section className="py-12 md:py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto">
            <div className="space-y-4">
              {faqs.map((faq, index) => (
                <details
                  key={index}
                  className="group overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-sm hover:shadow-md transition-shadow [&_summary::-webkit-details-marker]:hidden"
                >
                  <summary className="p-6 flex items-center justify-between cursor-pointer list-none outline-none select-none">
                    <h3 className="text-lg font-semibold text-foreground pr-4">
                      {faq.question}
                    </h3>
                    <ChevronDown className="h-5 w-5 text-accent transition-transform duration-300 flex-shrink-0 group-open:rotate-180" />
                  </summary>

                  <div className="px-6 pb-6 border-t border-border">
                    <p className="text-muted-foreground leading-relaxed pt-4">
                      {faq.answer}
                    </p>
                  </div>
                </details>
              ))}
            </div>

            {/* CTA Section */}
            <div className="mt-12 p-8 bg-accent/5 border border-accent/25 rounded-xl">
              <div className="text-center">
                <h3 className="text-2xl font-bold text-foreground mb-3">
                  Still have questions?
                </h3>
                <p className="text-muted-foreground mb-6">
                  Our support team is here to help. Get in touch with us
                  anytime.
                </p>
                <a
                  href="/contact"
                  className="inline-block bg-accent hover:bg-accent/90 text-accent-foreground font-medium px-6 py-2 rounded-md transition-colors"
                >
                  Contact Support
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
