"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { CheckIcon, CopyIcon } from "./icons";

// Shows the QR code (made in the browser, the secret never leaves this page) and the key for typing in manually.
export default function TwoFactorSetup({ secret, otpauthUri }: { secret: string; otpauthUri: string }) {
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(otpauthUri, { margin: 1, width: 200, color: { dark: "#0f1525", light: "#ffffff" } })
      .then((url) => active && setQr(url))
      .catch(() => active && setQr(null));
    return () => {
      active = false;
    };
  }, [otpauthUri]);

  const grouped = secret.match(/.{1,4}/g)?.join(" ") ?? secret;

  async function copy() {
    try {
      await navigator.clipboard.writeText(secret);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked — the key is still visible to type */
    }
  }

  return (
    <div className="space-y-4">
      <ol className="space-y-1.5 text-sm text-slate-300">
        <li><span className="text-accent-soft">1.</span> Open an authenticator app (Google Authenticator, Microsoft Authenticator, Authy…).</li>
        <li><span className="text-accent-soft">2.</span> Scan this QR code, or type in the key below.</li>
        <li><span className="text-accent-soft">3.</span> Enter the 6-digit code the app shows.</li>
      </ol>

      <div className="flex flex-col items-center gap-4 rounded-xl border border-line bg-bg/60 p-5 sm:flex-row">
        <div className="flex h-[168px] w-[168px] shrink-0 items-center justify-center rounded-lg bg-white p-2">
          {qr ? (
            // eslint-disable-next-line @next/next/no-img-element -- generated data URL
            <img src={qr} alt="QR code for your authenticator app" width={152} height={152} />
          ) : (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-accent" />
          )}
        </div>
        <div className="min-w-0 text-center sm:text-left">
          <p className="text-xs uppercase tracking-wider text-muted">Can&apos;t scan? Use this key</p>
          <p className="mt-1.5 break-all font-mono text-sm text-white">{grouped}</p>
          <button
            type="button"
            onClick={copy}
            className="mt-3 inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1 text-xs text-slate-300 hover:bg-surface-2 hover:text-white"
          >
            {copied ? <CheckIcon size={13} /> : <CopyIcon size={13} />}
            {copied ? "Copied" : "Copy key"}
          </button>
        </div>
      </div>
    </div>
  );
}
