"use client";

import { Check, ChevronDown, LoaderCircle, LogIn, Pencil, Plus, Sprout, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  activateFarm, ApiError, dismissFarmNotice, farmNoticeSnapshot, farmsSnapshot, renameSavedFarm, signIn, startDemo, subscribeSession,
  type Session,
} from "../../lib/api";
import { farmLabel, MAX_LABEL, parseFarms, type FarmEntry } from "../../lib/farms";
import { ErrorNote, Modal, useNow } from "./kit";

export function useFarms(): FarmEntry[] {
  const raw = useSyncExternalStore(subscribeSession, farmsSnapshot, () => null);
  return useMemo(() => parseFarms(raw), [raw]);
}

const useFarmNotice = () => useSyncExternalStore(subscribeSession, farmNoticeSnapshot, () => null);

function describeFarm(entry: FarmEntry, now: number) {
  const role = entry.role === "manager" ? "Manager" : "Field worker";
  if (entry.workspace.kind !== "demo") return `Farm account · ${role}`;
  const days = entry.workspace.expiresAt ? Math.max(0, Math.ceil((entry.workspace.expiresAt - now) / 86_400_000)) : null;
  return `Demo sandbox · ${role}${days != null ? ` · expires in ${days} d` : ""}`;
}

/** The current farm in the portal header, with a menu to switch farm, rename it or add another one. */
export function FarmSwitcher({ session }: { session: Session }) {
  const farms = useFarms();
  const notice = useFarmNotice();
  const now = useNow();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const current = farms.find(entry => entry.workspace.id === session.workspace.id);
  const label = current ? farmLabel(current) : session.workspace.farm.name;
  const ordered = [...farms].sort((a, b) => a.addedAt - b.addedAt);

  function close(focusButton = false) {
    setOpen(false);
    setEditing(null);
    if (focusButton) button.current?.focus();
  }

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLElement>("[aria-current='true'], button")?.focus();
    const outside = (event: PointerEvent) => { if (!wrapper.current?.contains(event.target as Node)) { setOpen(false); setEditing(null); } };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function choose(entry: FarmEntry) {
    close();
    if (entry.workspace.id !== session.workspace.id) activateFarm(entry.workspace.id);
  }

  async function addDemo() {
    setBusy(true);
    setError(null);
    try {
      await startDemo("manager");
      close();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not start another demo farm.");
    } finally { setBusy(false); }
  }

  // After renaming, put focus back on that farm's rename button so keyboard users keep their place.
  const refocus = useRef<string | null>(null);
  function stopEditing(id: string) {
    refocus.current = id;
    setEditing(null);
  }
  useEffect(() => {
    if (editing !== null || !refocus.current) return;
    panel.current?.querySelector<HTMLElement>(`[data-rename="${CSS.escape(refocus.current)}"]`)?.focus();
    refocus.current = null;
  }, [editing]);

  function saveName(entry: FarmEntry) {
    renameSavedFarm(entry.workspace.id, draft);
    stopEditing(entry.workspace.id);
  }

  return (
    <div className="pf-farm" ref={wrapper} onKeyDown={event => { if (event.key === "Escape" && open && !editing) { event.stopPropagation(); close(true); } }}>
      <button ref={button} type="button" className="pf-farm-button" aria-expanded={open} aria-controls={panelId} aria-haspopup="true" onClick={() => (open ? close() : setOpen(true))}>
        <Sprout size={17} aria-hidden="true" />
        <span className="pf-farm-name"><strong>{label}</strong><small>{session.workspace.farm.location}</small></span>
        <span className="sr-only">, switch farm</span>
        <ChevronDown size={16} aria-hidden="true" className="pf-farm-caret" />
      </button>
      {notice && (
        <p className="pf-farm-notice" role="status">{notice} <button type="button" className="pf-icon-button" aria-label="Dismiss" onClick={dismissFarmNotice}><X size={14} /></button></p>
      )}
      <div id={panelId} ref={panel} className="pf-farm-panel" hidden={!open}>
        <p className="pf-farm-heading">Your farms</p>
        <ul className="pf-farm-list">
          {ordered.map(entry => {
            const active = entry.workspace.id === session.workspace.id;
            const name = farmLabel(entry);
            return (
              <li key={entry.workspace.id}>
                {editing === entry.workspace.id ? (
                  <form className="pf-farm-rename" onSubmit={event => { event.preventDefault(); saveName(entry); }}>
                    <input aria-label={`New name for ${name}`} value={draft} maxLength={MAX_LABEL} autoFocus placeholder={entry.workspace.kind === "demo" ? `Demo farm ${entry.number ?? 1}` : entry.workspace.farm.name}
                      onChange={event => setDraft(event.target.value)}
                      onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); stopEditing(entry.workspace.id); } }} />
                    <button type="submit" className="pf-icon-button" aria-label="Save name"><Check size={16} /></button>
                    <button type="button" className="pf-icon-button" aria-label="Cancel renaming" onClick={() => stopEditing(entry.workspace.id)}><X size={16} /></button>
                  </form>
                ) : (
                  <div className="pf-farm-row">
                    <button type="button" className="pf-farm-option" aria-current={active ? "true" : undefined} onClick={() => choose(entry)}>
                      <span className="pf-farm-check" aria-hidden="true">{active && <Check size={15} />}</span>
                      <span><strong>{name}</strong><small>{describeFarm(entry, now)}</small></span>
                    </button>
                    <button type="button" className="pf-icon-button" data-rename={entry.workspace.id} aria-label={`Rename ${name}`} onClick={() => { setEditing(entry.workspace.id); setDraft(entry.label ?? ""); }}><Pencil size={15} /></button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <p className="pf-farm-heading">Add a farm</p>
        <div className="pf-farm-add">
          <button type="button" className="pf-farm-option" onClick={addDemo} disabled={busy}>
            <span className="pf-farm-check" aria-hidden="true">{busy ? <LoaderCircle size={15} className="pf-spin" /> : <Plus size={15} />}</span>
            <span><strong>{busy ? "Starting a demo farm…" : "Start another demo farm"}</strong><small>A new private sandbox with simulated telemetry</small></span>
          </button>
          <button type="button" className="pf-farm-option" onClick={() => { close(); setSignInOpen(true); }}>
            <span className="pf-farm-check" aria-hidden="true"><LogIn size={15} /></span>
            <span><strong>Sign in to another farm</strong><small>Use the email and password of that farm account</small></span>
          </button>
        </div>
        <ErrorNote message={error} />
        <p className="fine pf-farm-foot">Farms and names are remembered in this browser only. Signing out removes only the current farm.</p>
      </div>
      <Modal open={signInOpen} onClose={() => setSignInOpen(false)} title="Sign in to another farm">
        <SignInForm onDone={() => setSignInOpen(false)} />
      </Modal>
    </div>
  );
}

function SignInForm({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      await signIn(String(form.get("email")), String(form.get("password")));
      onDone();
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Could not sign in.");
      setBusy(false);
    }
  }
  return (
    <form className="pf-form" onSubmit={submit}>
      <p className="fine">The farm is added to your list and opens right away. Your other farms stay signed in.</p>
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
      <ErrorNote message={error} />
      <button className="pf-button" disabled={busy}>{busy ? "Signing in…" : "Sign in and open the farm"}</button>
    </form>
  );
}
