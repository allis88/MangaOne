"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/api";
import { btnOutline, input, label } from "@/lib/ui";
import Dialog from "./Dialog";

type Props = {
  title: string;
  description: string;
  fieldLabel: string;
  confirmLabel: string;
  placeholder?: string;
  danger?: boolean;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
};

// Asks for a reason before doing something (rejecting a series, banning a user).
export default function ReasonDialog({ title, description, fieldLabel, confirmLabel, placeholder, danger, onConfirm, onClose }: Props) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onConfirm(reason);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Dialog title={title} open onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-muted">{description}</p>
        <div>
          <label htmlFor="reason" className={label}>{fieldLabel}</label>
          <textarea
            id="reason"
            rows={3}
            autoFocus
            maxLength={500}
            placeholder={placeholder}
            className={input}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            minLength={3}
          />
        </div>
        {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button
            disabled={saving || reason.trim().length < 3}
            className={`inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-medium text-white transition disabled:opacity-50 ${
              danger ? "bg-red-600 hover:bg-red-500" : "bg-accent hover:bg-accent-hover"
            }`}
          >
            {saving ? "Saving…" : confirmLabel}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
