import { Card } from "@/components/ui/card";
import { BackToHome } from "@/components/layout/back-to-home";

export default function TermsPage() {
  const sections = [
    {
      title: "1. About Cosmara Group",
      content:
        "Cosmara Group operates several services under one name: car hire, airport pickups, wedding transport, tours and excursions, and related services. These Terms and Conditions apply to the Group and to every service it offers. Each service also has its own specific terms, shown at booking. Where a service-specific term conflicts with these general terms, the service-specific term applies to that service.",
    },
    {
      title: "2. One Account",
      content:
        "A single Cosmara account gives access to all of our services. You are responsible for keeping your sign-in details secure and for all activity under your account. You must give accurate contact and identity details. We may suspend or close an account that is used for fraud, abuse, or any breach of these terms.",
    },
    {
      title: "3. Prices, Quotes and Payments",
      content:
        "Prices are shown in Kenyan shillings (KES) and include the fees stated at checkout. Some services, such as wedding transport and tours, are quoted individually; a quote is valid for the period stated on it. A booking is confirmed only after payment is received or a written confirmation is issued. Payments are processed through our payment partners, including Paystack and M-Pesa.",
    },
    {
      title: "4. Changes to Bookings",
      content:
        "Changes to dates, locations, group size, or other booking details may change the price and are subject to availability. Each service explains how changes and cancellations work, and the applicable policy is shown before you confirm.",
    },
    {
      title: "5. Personal Information",
      content:
        "We use the personal information you give us to provide and manage your bookings, to communicate with you about them, and to meet our legal obligations. We protect this information and share it only with the service providers needed to deliver your booking, or where the law requires it.",
    },
    {
      title: "6. Car Hire: Eligibility",
      content:
        "By renting a vehicle from Cosmara, you agree to our car hire terms. The driver must be at least 21 years old with a valid driver's license. Some premium vehicles require drivers aged 25 or older. We reserve the right to refuse a rental to anyone who does not meet our requirements or poses a safety risk.",
    },
    {
      title: "7. Car Hire: Vehicle Condition & Inspection",
      content:
        "You must inspect the vehicle before leaving the lot and report any existing damage. You are responsible for all damage to the vehicle during your rental period, including interior and exterior damage. Minor wear and tear are covered, but significant damage may incur repair costs.",
    },
    {
      title: "8. Car Hire: Fuel Policy",
      content:
        "All vehicles are provided with a full tank of fuel. You must return the vehicle with a full tank of fuel. If the vehicle is returned with less fuel, you will be charged for fuel refill at premium rates plus a service fee.",
    },
    {
      title: "9. Car Hire: Mileage & Usage",
      content:
        "Unlimited mileage is included with all Cosmara car hire rentals. However, the vehicle must be used only for lawful purposes. Unauthorized use, off-road driving, or racing is strictly prohibited and may result in additional charges or legal action.",
    },
    {
      title: "10. Car Hire: Insurance & Liability",
      content:
        "You are responsible for maintaining valid insurance coverage on the rental vehicle. We offer optional insurance plans that can be purchased during checkout. Cosmara is not liable for personal injury, loss of belongings, or loss of use of the vehicle.",
    },
    {
      title: "11. Car Hire: Late Returns & Extensions",
      content:
        "Late returns incur additional charges based on your rental agreement. Hourly rates apply for returns up to 24 hours late. Returns beyond 24 hours are charged at the daily rate. Contact support immediately if you anticipate a late return.",
    },
    {
      title: "12. Car Hire: Cancellations",
      content:
        "Car hire cancellations made 24 hours or more before pickup are refunded in full. Cancellations made within 24 hours of pickup may incur a cancellation fee. Confirmed bookings cannot be modified and must be cancelled and rebooked.",
    },
    {
      title: "13. Car Hire: Maintenance & Repairs",
      content:
        "Report any mechanical issues or maintenance concerns immediately. Do not attempt repairs yourself. We provide roadside assistance for mechanical issues. You are responsible for towing costs if damage results from negligent use.",
    },
    {
      title: "14. Car Hire: Traffic Violations & Fines",
      content:
        "You are responsible for all traffic violations, parking tickets, and tolls incurred during your rental period. Cosmara may charge an administrative fee if we pay fines on your behalf. You must pay these fees within 30 days.",
    },
    {
      title: "15. Car Hire: Deposits & Refunds",
      content:
        "A security deposit is required and will be refunded within 10 business days after return if no damage or violations are found. Payment for the rental is due in full at the time of pickup.",
    },
    {
      title: "16. Car Hire: Termination",
      content:
        "Cosmara reserves the right to terminate a car hire agreement immediately if you violate these terms, drive under the influence, or operate the vehicle unsafely. Early termination charges will apply, and you may be held liable for any additional damages.",
    },
    {
      title: "17. Airport Pickups",
      content:
        "Airport pickups are booked with a fare shown upfront, along with the flight details you provide. Please give accurate flight numbers and arrival times. We monitor flights where information is available, but we cannot guarantee pickup times if a flight is delayed or changed. A driver waits for a reasonable time after landing, as set out in the booking details.",
    },
    {
      title: "18. Wedding Transport",
      content:
        "Wedding transport is quoted for your date, route, car numbers, and style. A booking is confirmed once you accept the quote and the required payment or deposit is received. Decorations, colour schemes, and routes are arranged as agreed in writing. Changes to the event date, number of vehicles, or route may change the quote.",
    },
    {
      title: "19. Tours & Excursions",
      content:
        "Tours and excursions are arranged from your itinerary request and confirmed in writing. Schedules may change because of weather, road conditions, park or site closures, or safety concerns; we will tell you as soon as possible and offer a suitable alternative where we can. Participants must follow guide and safety instructions. We recommend that you arrange travel and medical insurance before travelling.",
    },
    {
      title: "20. Gallery & Images",
      content:
        "Photos in our gallery show our vehicles and past events for information only. Vehicles may differ from those shown in the photos. You may not copy, reproduce, or use our images without written permission from Cosmara Group.",
    },
    {
      title: "21. Shop Orders",
      content:
        "Shop products are made to order by our makers, so each product has a lead time shown on its page and nothing is held in stock. Orders are paid in full upfront through Paystack or M-Pesa and are processed once payment is confirmed. Delivery is by courier at the flat fee shown at checkout, or free of charge when you collect from our office. Each order moves through being made, packed, dispatched and delivered or collected, and we will tell you when it is dispatched. Because items are made to order, they cannot be returned for change of mind. If an item arrives faulty, you may ask for a refund or an exchange within 7 days of delivery, and we will decide the resolution after checking the item. Lead times are estimates and may change for reasons outside our control; we will tell you if that happens.",
    },
    {
      title: "22. Liability",
      content:
        "To the extent permitted by law, Cosmara Group is not liable for indirect or consequential losses arising from the use of our services. Our liability for any claim is limited to the amount you paid for the service concerned. Nothing in these terms limits liability that cannot be limited under Kenyan law.",
    },
    {
      title: "23. Changes to These Terms",
      content:
        "Cosmara Group may update these terms. The updated terms take effect when posted on our website. Continued use of our services after an update means you accept the changes.",
    },
  ];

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
              Terms & Conditions
            </h1>
            <p className="text-muted-foreground text-lg max-w-2xl text-balance">
              Please read these terms carefully before booking any Cosmara Group
              service. By booking with Cosmara, you agree to the terms that
              apply to that service.
            </p>
            <p className="text-sm text-muted-foreground mt-4">
              Last updated: December 2026
            </p>
          </div>
        </section>

        {/* Content */}
        <section className="py-12 md:py-20 px-4 sm:px-6 lg:px-8">
          <div className="max-w-4xl mx-auto space-y-6">
            {/* Introduction */}
            <Card className="p-6 md:p-8 shadow-sm">
              <h2 className="text-2xl font-bold text-foreground mb-4">
                Agreement Overview
              </h2>
              <p className="text-muted-foreground leading-relaxed mb-4">
                These Terms and Conditions govern your use of services offered by
                Cosmara Group, including car hire, airport pickups, wedding
                transport, and tours. By completing a booking with Cosmara, you
                are entering into a legally binding agreement. Please ensure you
                understand and accept the terms before confirming your booking.
              </p>
              <p className="text-muted-foreground leading-relaxed">
                Cosmara reserves the right to modify these terms at any time.
                Changes will be effective immediately upon posting to our
                website. Your continued use of our services constitutes
                acceptance of any modifications.
              </p>
            </Card>

            {/* Terms Sections */}
            {sections.map((section, index) => (
              <Card key={index} className="p-6 md:p-8 shadow-sm">
                <h3 className="text-xl font-bold text-foreground mb-3">
                  {section.title}
                </h3>
                <p className="text-muted-foreground leading-relaxed">
                  {section.content}
                </p>
              </Card>
            ))}

            {/* Additional Information */}
            <Card className="p-6 md:p-8 shadow-sm border-accent/20 bg-accent/5">
              <h3 className="text-xl font-bold text-foreground mb-4">
                Contact Information
              </h3>
              <p className="text-muted-foreground mb-3">
                For questions about these terms or any Cosmara Group service, please
                contact:
              </p>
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
