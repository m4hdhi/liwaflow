import type { Metadata } from "next";
import "@fontsource-variable/archivo/wdth.css";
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
    images: [{ url: "/images/share.jpg", width: 1200, height: 630, alt: "LiwaFlow: Protect every drop. Illustration of a leaking pipe on a date farm at dawn" }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" data-scroll-behavior="smooth"><body>{children}</body></html>;
}
