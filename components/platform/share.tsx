"use client";

import { Copy, QrCode } from "lucide-react";
import QRCode from "qrcode";
import { useState } from "react";
import { api, type Session } from "../../lib/api";
import { ErrorNote, Modal } from "./kit";

type ShareResult = { kind: "share_code" | "join_code"; code: string; url: string; expiresAt?: number };

/** Opens the same sandbox on a phone: a QR code for the field app (demo) or the farm join link (live). */
export function ShareToPhone({ session }: { session: Session }) {
  const [open, setOpen] = useState(false);
  const [share, setShare] = useState<ShareResult | null>(null);
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function start() {
    setOpen(true);
    setError(null);
    setCopied(false);
    try {
      const result = await api<ShareResult>("/api/share", { token: session.token, body: { role: "worker" } });
      setShare(result);
      setSvg(await QRCode.toString(result.url, { type: "svg", margin: 1, color: { dark: "#102f30", light: "#ffffff" }, errorCorrectionLevel: "M" }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not create a share link.");
    }
  }

  return (
    <>
      <button type="button" className="pf-ghost" onClick={start} aria-label="Open on phone"><QrCode size={16} /> <span className="pf-label">Open on phone</span></button>
      <Modal open={open} onClose={() => setOpen(false)} title={session.workspace.kind === "demo" ? "Open the field app on a phone" : "Invite a field worker"}>
        <ErrorNote message={error} />
        {share && (
          <div className="pf-share">
            {svg && <div className="pf-qr" role="img" aria-label={`QR code for ${share.url}`} dangerouslySetInnerHTML={{ __html: svg }} />}
            <div>
              <p>{share.kind === "share_code"
                ? "Scan with a phone camera to open this sandbox as the field worker. The link expires in 24 hours."
                : "Field workers scan this to create their account and join your farm."}</p>
              <p className="pf-code">{share.code}</p>
              <button type="button" className="pf-ghost" onClick={() => { void navigator.clipboard?.writeText(share.url); setCopied(true); }}>
                <Copy size={15} /> {copied ? "Link copied" : "Copy link"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
