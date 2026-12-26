import { getCars } from "@/lib/services/cars";
import { ServiceLanding } from "@/components/services/service-landing";
import type { AirportPickupRate } from "@/types";

const kes = (amount: number) => `KSh ${amount.toLocaleString("en-KE")}`;

/** Car hire. The panel shows live fleet numbers; it drops rows it cannot fill. */
export async function CarsLanding() {
  let available = 0;
  let from: number | null = null;

  try {
    const cars = (await getCars()).filter((car) => car.available);
    available = cars.length;
    const prices = cars.map((car) => car.price).filter((price) => price > 0);
    from = prices.length > 0 ? Math.min(...prices) : null;
  } catch (error) {
    console.error("[CarsLanding] could not load fleet numbers:", error);
  }

  const rows = [
    ...(available > 0
      ? [{ label: "Cars available now", value: String(available) }]
      : []),
    ...(from !== null ? [{ label: "Daily rates from", value: kes(from) }] : []),
  ];

  return (
    <ServiceLanding
      title="Hire the right car, by the day."
      promise="Browse economy, SUV, executive and safari vehicles, choose your dates, and pay securely online."
      hero={{
        src: "/hero/car1.webp",
        alt: "A white Mercedes driving along a tree-lined road",
        position: "center 60%",
      }}
      cta="Browse the fleet"
      panel={{
        heading: "Today's fleet",
        rows,
        note: "Self-drive and chauffeured vehicles.",
      }}
      stepsHeading="Three steps from choosing to driving away"
      steps={[
        {
          title: "Pick a car",
          body: "Compare daily rates and open any car to see its photos and details.",
        },
        {
          title: "Choose dates and places",
          body: "Set your pickup and return dates and locations. The total updates as you go.",
        },
        {
          title: "Pay securely online",
          body: "Pay through Paystack, including M-Pesa, and your booking is confirmed.",
        },
      ]}
      highlights={[
        {
          title: "Economy to premium, in one fleet",
          body: "Compact economy cars, SUVs, executive saloons and luxury 4x4s, each with photos and a daily rate.",
          photo: {
            src: "/car/12.jpeg",
            alt: "A grey Range Rover in a showroom",
            position: "center 40%",
          },
        },
        {
          title: "Self-drive, or with a driver",
          body: "Hire a car to drive yourself, or ask for a chauffeured vehicle for the day.",
          photo: {
            src: "/car/31.jpeg",
            alt: "A dark grey Mercedes G-Class parked on a hillside track",
          },
        },
      ]}
      closing={{
        heading: "Ready to choose?",
        body: "See what's available for your dates.",
      }}
    />
  );
}

/** Airport pickups. The panel lists real configured fares. */
export function AirportLanding({ rates }: { rates: AirportPickupRate[] }) {
  const cheapest = [...rates]
    .sort((a, b) => a.fare_amount - b.fare_amount)
    .slice(0, 4);

  return (
    <ServiceLanding
      title="Airport pickups with the fare agreed upfront."
      promise="Choose your airport and destination, give us your flight details, and pay by M-Pesa. Punctual transfers from JKIA and other airports."
      hero={{
        src: "/service/airport-jkia-sign.jpg",
        alt: "The Jomo Kenyatta International Airport sign over the arrivals road",
        position: "center 45%",
      }}
      cta="Book a pickup"
      panel={{
        heading: "Set fares",
        rows: cheapest.map((rate) => ({
          label: `${rate.airport_code} to ${rate.destination}`,
          value: kes(rate.fare_amount),
        })),
        note:
          cheapest.length === 0
            ? "Airport routes are being updated. Check back soon."
            : "Every route has a set fare, shown before you pay.",
      }}
      stepsHeading="Book your pickup in three steps"
      steps={[
        {
          title: "Choose your route",
          body: "Pick your airport and destination. The fare for that route is shown before you pay.",
        },
        {
          title: "Add your flight",
          body: "Enter your flight number and arrival time so your pickup is planned around it.",
        },
        {
          title: "Pay with M-Pesa",
          body: "Confirm the request and pay with an M-Pesa STK push.",
        },
      ]}
      highlights={[
        {
          title: "A fare you can see first",
          body: "Each route has a set fare. You see it before you pay, so there is nothing to work out on arrival.",
          photo: {
            src: "/service/airport-jkia-gate.jpg",
            alt: "The JKIA terminal entrance lit up at night",
            position: "center 40%",
          },
        },
        {
          title: "Planned around your flight",
          body: "Your flight number and arrival time stay with your request, so your pickup matches when you land.",
          photo: {
            src: "/service/airport-lounge.jpg",
            alt: "A coffee and travel magazine on a table by a window with a plane taking off",
            position: "center",
          },
        },
      ]}
      closing={{
        heading: "Landing soon?",
        body: "Sign in to your Cosmara account, then submit your pickup request.",
      }}
    />
  );
}

/** Wedding transport. No prices: every wedding is quoted by the team. */
export function WeddingsLanding() {
  return (
    <ServiceLanding
      title="Wedding cars, planned around your day."
      promise="Share your date, budget and style, and receive a tailored wedding transport quote."
      hero={{
        src: "/service/wedding-beach-rings.jpg",
        alt: "Two gold wedding rings on the sand at sunset",
        position: "center 60%",
      }}
      cta="Request a quote"
      panel={{
        heading: "What we'll ask for",
        rows: [
          { label: "Event date" },
          { label: "Number of cars" },
          { label: "Budget range" },
          { label: "Colours and styling" },
        ],
        note: "Submitting the form doesn't reserve vehicles or confirm a booking.",
      }}
      stepsHeading="From first idea to a quote in your inbox"
      steps={[
        {
          title: "Your day",
          body: "Tell us the event date, how many cars you need and your budget range.",
        },
        {
          title: "Your style",
          body: "Choose preferred vehicles and share your colour scheme and styling notes.",
        },
        {
          title: "Your quote",
          body: "Our events and fleet team check availability for your date and send a tailored quote.",
        },
      ]}
      highlights={[
        {
          title: "Dressed for the occasion",
          body: "Share your colour scheme and styling notes with the request, and our team plans the cars around them.",
          photo: {
            src: "/service/wedding-bouquet-rings.jpg",
            alt: "Two gold wedding rings resting on a white rose bouquet",
            position: "center 45%",
          },
        },
        {
          title: "One car or a full convoy",
          body: "Request a single car or a whole convoy. Tell us how many you need and what you want to spend.",
          photo: {
            src: "/car/19.jpeg",
            alt: "A black Range Rover decorated with flowers and ribbon",
          },
        },
      ]}
      closing={{
        heading: "Start your wedding transport request",
        body: "It takes a few minutes. Our team checks availability for your date before anything is confirmed.",
      }}
    />
  );
}

/** Tours. Sits on the dark page the tours client already uses. */
export function ToursLanding() {
  return (
    <ServiceLanding
      tone="dark"
      title="Kenya, planned around you."
      promise="Discover Kenya with tailored safari, coast and day-trip ideas, and request an itinerary."
      hero={{
        src: "/tours/maasai-mara.jpg",
        alt: "A Maasai Mara sunset over the savannah",
        position: "center 55%",
      }}
      cta="Explore tours"
      panel={{
        heading: "Where we can take you",
        rows: [
          { label: "Maasai Mara", value: "Safari" },
          { label: "Amboseli", value: "Safari" },
          { label: "Diani", value: "Coast" },
          { label: "Mount Kenya", value: "Nature" },
        ],
      }}
      stepsHeading="From an idea to an itinerary"
      steps={[
        {
          title: "Browse the ideas",
          body: "Look through safari, coast, nature and day-trip inspiration.",
        },
        {
          title: "Tell us your dates",
          body: "Send your travel date and group size.",
        },
        {
          title: "Get an itinerary and quote",
          body: "We reply with an itinerary and a quote for your dates.",
        },
      ]}
      highlights={[
        {
          title: "Safari, coast and day trips",
          body: "From wildlife safaris to coast escapes, there is a trip for every kind of Kenya getaway.",
          photo: {
            src: "/tours/amboseli.jpg",
            alt: "An acacia tree against an Amboseli sunset",
            position: "center 60%",
          },
        },
        {
          title: "Planned for your group",
          body: "Tours are shaped around your group and your dates, not a fixed departure.",
          photo: {
            src: "/tours/diani.jpg",
            alt: "Waves rolling onto the Diani coast",
            position: "center 55%",
          },
        },
      ]}
      closing={{
        heading: "Ready for your Kenya trip?",
        body: "Request an itinerary and a quote for your dates.",
      }}
    />
  );
}
