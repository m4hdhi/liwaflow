"use client";

import { ArrowLeft, ArrowRight, ChevronDown, Compass, LayoutGrid, LoaderCircle, LogIn, ShieldCheck, Smartphone, UserPlus } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { tourStartKey } from "../../lib/tour";
import { api, ApiError, saveSession, signOut, startDemo, type Role, type Session, type User, type Workspace } from "../../lib/api";
import { ErrorNote, useHydrated, useSession } from "../../components/platform/kit";
import { EntryScene } from "../../components/platform/entry-scene";

type AuthResult = { token: string; user: User; workspace: Workspace };
const destination = (role: Role) => (role === "manager" ? "/app/portal/" : "/app/field/");
const storySteps = ["Watch", "Spot", "Fix", "Prove"];
/** The part of the story each role plays: the manager spots the leak, the worker fixes it. */
const roleStep: Record<Role, number> = { manager: 1, worker: 2 };

export default function PlatformEntry() {
  return <Suspense fallback={null}><Entry /></Suspense>;
}

function Entry() {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const session = useSession();
  const joinCode = params.get("join") ?? "";
  const [mode, setMode] = useState<"login" | "manager" | "worker">(joinCode ? "worker" : "login");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [held, setHeld] = useState(false);

  // The farm story moves on by itself unless the visitor holds it or prefers less motion.
  useEffect(() => {
    if (held || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setStep((step + 1) % storySteps.length), 5000);
    return () => clearTimeout(timer);
  }, [step, held]);

  const preview = (role: Role | null) => { setHeld(role !== null); if (role) setStep(roleStep[role]); };

  async function demo(role: Role) {
    setBusy(role);
    setDemoError(null);
    try {
      await startDemo(role);
      router.push(destination(role));
    } catch (caught) {
      setDemoError(caught instanceof ApiError ? caught.message : "Could not start the demo.");
      setBusy(null);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy("form");
    setError(null);
    try {
      const result = mode === "login"
        ? await api<AuthResult>("/api/auth/login", { body: { email: form.email, password: form.password } })
        : await api<AuthResult>("/api/auth/signup", {
          body: mode === "manager"
            ? { mode, name: form.name, email: form.email, password: form.password, farmName: form.farmName, location: form.location || "Liwa, Al Dhafra", zoneCount: Number(form.zoneCount) || 8, crop: form.crop || "Date palms", inviteCode: form.inviteCode || undefined }
            : { mode, name: form.name, email: form.email, password: form.password, joinCode: form.joinCode },
        });
      const next: Session = { token: result.token, role: result.user.role, user: result.user, workspace: result.workspace };
      saveSession(next);
      router.push(destination(next.role));
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Something went wrong.");
      setBusy(null);
    }
  }

  return (
    <main className="pf-entry">
      <header className="pf-entry-top wrap">
        <Link className="pf-brand" href="/"><Image src="/liwaflow-mark.svg" alt="" width={27} height={36} />Liwa<span>Flow</span></Link>
        <div className="pf-entry-links">
          <Link className="pf-link-light" href="/?tour=1" onClick={() => { try { sessionStorage.setItem(tourStartKey, "home"); } catch { /* Storage blocked: the URL still asks. */ } }}><Compass size={15} /> Take a tour</Link>
          <Link className="pf-link-light" href="/"><ArrowLeft size={15} /> Back to overview</Link>
        </div>
      </header>
      <section className="pf-entry-hero wrap">
        <div className="pf-entry-title">
          <p className="pf-kicker">Live demo · Liwa, Al Dhafra</p>
          <h1>From a possible leak to a <em>verified</em> repair.</h1>
          <ul className="pf-entry-chips" aria-label="About the demo">
            <li className="chip-aqua"><LayoutGrid size={16} />8 fictional zones</li>
            <li className="chip-sun"><ShieldCheck size={16} />Private sandbox, simulated readings</li>
            <li className="chip-coral"><Smartphone size={16} />Field app on your phone</li>
          </ul>
        </div>
        <div className="pf-entry-visual">
          <EntryScene step={step} />
          <ol className="pf-scene-steps" aria-label="Story on the farm">
            {storySteps.map((title, index) => <li key={title}>
              <button type="button" aria-pressed={step === index} onClick={() => { setHeld(true); setStep(index); }}>
                <b>{index + 1}</b>{title}
              </button>
            </li>)}
          </ol>
          <p className="pf-scene-note">3D model of a fictional farm. Values are simulated.</p>
        </div>
        <div className="pf-entry-card">
          {hydrated && session && (
            <div className="pf-continue">
              <p>Signed in as <strong>{session.user.name}</strong> · {session.workspace.farm.name}</p>
              <div className="pf-row">
                <button type="button" className="pf-button" onClick={() => router.push(destination(session.role))}>Continue <ArrowRight size={16} /></button>
                <button type="button" className="pf-ghost" onClick={() => void signOut(session)}>Sign out</button>
              </div>
            </div>
          )}
          <h2>Choose a role</h2>
          <p className="fine">No account needed. Sandboxes expire after 7 days.</p>
          <div className="pf-roles">
            <button type="button" className="pf-role role-manager" onClick={() => demo("manager")} disabled={!!busy}
              onPointerEnter={() => preview("manager")} onPointerLeave={() => preview(null)} onFocus={() => preview("manager")} onBlur={() => preview(null)}>
              <Image src="/images/3d/farm-map.webp" alt="" width={1440} height={900} sizes="(max-width: 1020px) 45vw, 260px" />
              <span><strong>Farm manager</strong><small>Farm twin, alerts, Copilot</small></span>
              <i aria-hidden="true">{busy === "manager" ? <LoaderCircle className="pf-spin" size={18} /> : <ArrowRight size={18} />}</i>
            </button>
            <button type="button" className="pf-role role-worker" onClick={() => demo("worker")} disabled={!!busy}
              onPointerEnter={() => preview("worker")} onPointerLeave={() => preview(null)} onFocus={() => preview("worker")} onBlur={() => preview(null)}>
              <Image src="/images/3d/worker.webp" alt="" width={720} height={600} sizes="(max-width: 1020px) 45vw, 260px" />
              <span><strong>Field worker</strong><small>Tasks, leak checks, repairs</small></span>
              <i aria-hidden="true">{busy === "worker" ? <LoaderCircle className="pf-spin" size={18} /> : <ArrowRight size={18} />}</i>
            </button>
          </div>
          <ErrorNote message={demoError} />

          <details className="pf-account" open={!!joinCode}>
            <summary>Have an account? Sign in or register <ChevronDown size={16} /></summary>
          <div className="pf-tabs" role="tablist" aria-label="Account">
            <button type="button" role="tab" aria-selected={mode === "login"} onClick={() => setMode("login")}><LogIn size={15} /> Sign in</button>
            <button type="button" role="tab" aria-selected={mode === "manager"} onClick={() => setMode("manager")}><UserPlus size={15} /> Register a farm</button>
            <button type="button" role="tab" aria-selected={mode === "worker"} onClick={() => setMode("worker")}><UserPlus size={15} /> Join a farm</button>
          </div>
          <form className="pf-form" onSubmit={submit} key={mode}>
            {mode !== "login" && <label>Your name<input name="name" required maxLength={80} autoComplete="name" /></label>}
            <label>Email<input name="email" type="email" required autoComplete="email" /></label>
            <label>Password<input name="password" type="password" required minLength={mode === "login" ? 1 : 8} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
            {mode === "manager" && <>
              <label>Farm name<input name="farmName" required maxLength={80} /></label>
              <div className="pf-form-row">
                <label>Location<input name="location" placeholder="Liwa, Al Dhafra" maxLength={80} /></label>
                <label>Zones<input name="zoneCount" type="number" min={1} max={26} defaultValue={8} /></label>
              </div>
              <label>Main crop<input name="crop" placeholder="Date palms" maxLength={40} /></label>
              <label>Invite code<input name="inviteCode" autoComplete="off" /><small className="fine">Required while the pilot is invite-only.</small></label>
            </>}
            {mode === "worker" && <label>Farm join code<input name="joinCode" required defaultValue={joinCode} autoComplete="off" /><small className="fine">Ask your farm manager for the code or QR link.</small></label>}
            <ErrorNote message={error} />
            <button className="pf-button" disabled={!!busy}>{busy === "form" ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
            {mode !== "login" && <p className="fine">Live farms start without simulated data: readings come from registered devices or manual entry.</p>}
          </form>
          </details>
        </div>
      </section>
    </main>
  );
}
