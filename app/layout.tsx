import type { Metadata } from "next";
import "@fontsource-variable/geist/wght.css";
import "./globals.css";
import { productionUrl } from "../lib/site";

const title = "LiwaFlow — Protect every drop. Empower every farm.";
const description = "Explore a manual-first approach to irrigation maintenance and water conservation for farms in Liwa, Al Dhafra.";

export const metadata: Metadata = {
  metadataBase: new URL(productionUrl),
  title,
  description,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "LiwaFlow",
    url: "/",
    title,
    description,
    images: [{ url: "/images/oasis.webp", alt: "Illustrative date palm plantation beside desert dunes" }],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
