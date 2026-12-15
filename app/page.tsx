import type { Metadata } from "next";
import { GroupHub } from "@/components/hub/group-hub";

export const metadata: Metadata = {
  title: "Cosmara Group | Car hire, airport transfers, weddings and tours in Kenya",
  description:
    "Cosmara Group brings car hire, airport transfers, wedding transport, tours and more under one account. Explore our services in Nairobi and across Kenya.",
  openGraph: {
    title: "Cosmara Group | One family of services",
    description: "Car hire, airport transfers, wedding transport and tours, all under one account.",
    url: "https://cosmara.co.ke/",
    type: "website",
    images: ["/favicon.ico"],
  },
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  return <GroupHub />;
}
