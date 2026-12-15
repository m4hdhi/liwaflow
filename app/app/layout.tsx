import type { Metadata, Viewport } from "next";
import "../platform.css";

export const metadata: Metadata = {
  title: "LiwaFlow Platform — farm water intelligence",
  description: "Farmer Portal and Field Assistant for LiwaFlow: live zone telemetry, explainable alerts, field repair verification and an impact ledger.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/app/" },
};

export const viewport: Viewport = { themeColor: "#103b3d", width: "device-width", initialScale: 1 };

export default function PlatformLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <div className="pf-root">{children}</div>;
}
