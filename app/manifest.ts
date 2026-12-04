import type { MetadataRoute } from "next";

/** Web app manifest: lets the site be installed to a phone or desktop home screen. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Cosmara Car Hire",
    short_name: "Cosmara",
    description:
      "Book affordable car hire in Nairobi, arrange airport pickups and request wedding transport.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FAF9F5",
    theme_color: "#D07D50",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Browse cars", short_name: "Cars", url: "/cars" },
      { name: "Airport pickup", short_name: "Airport", url: "/airport-pickup" },
    ],
  };
}
