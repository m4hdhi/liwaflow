"use client";

import { ClipboardCheck, LayoutDashboard, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { startDemo, type Role } from "../lib/api";
import { homeTour, homeWelcome } from "../lib/tour";
import { endTour, GuidedTour } from "./tour";

/** The home page tour. Its last step opens the same demos as the buttons on /app/. */
export function HomeTour() {
  return <GuidedTour id="home" steps={homeTour} welcome={homeWelcome} offer offerAfter='.story-stage[data-drawn="true"]' finale={<DemoButtons />} />;
}

function DemoButtons() {
  const router = useRouter();
  const [busy, setBusy] = useState<Role | null>(null);
  const [failed, setFailed] = useState(false);

  async function open(role: Role) {
    setBusy(role);
    setFailed(false);
    try {
      await startDemo(role);
      endTour("home");
      router.push(role === "manager" ? "/app/portal/" : "/app/field/");
    } catch {
      setBusy(null);
      setFailed(true);
    }
  }

  return (
    <div className="tour-demo">
      <button type="button" className="tour-demo-button" onClick={() => void open("manager")} disabled={!!busy}>
        {busy === "manager" ? <LoaderCircle className="tour-spin" size={18} /> : <LayoutDashboard size={18} />} Farm manager demo
      </button>
      <button type="button" className="tour-demo-button" onClick={() => void open("worker")} disabled={!!busy}>
        {busy === "worker" ? <LoaderCircle className="tour-spin" size={18} /> : <ClipboardCheck size={18} />} Field worker demo
      </button>
      {failed && <p className="tour-error" role="alert">The demo could not start here. <Link href="/app/" onClick={() => endTour("home")}>Open the demo page</Link></p>}
    </div>
  );
}
