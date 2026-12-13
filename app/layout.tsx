import type { Metadata } from "next";
import "@fontsource-variable/geist/wght.css";
import "./globals.css";
import { productionUrl } from "../lib/site";

const title = "LiwaFlow — Protect every drop. Empower every farm.";
const description = "Explore LiwaFlow’s vision for AI-powered farm management, combining connected sensors, a digital farm twin and field operations to conserve water in Liwa.";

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
