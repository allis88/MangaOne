"use client";

import { useState } from "react";
import { createSeries, errorMessage, updateSeries } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { seriesStatusLabels } from "@/lib/labels";
import type { ApprovalStatus, SeriesInput, SeriesStatus } from "@/lib/types";
import { btnOutline, btnPrimary, input, label } from "@/lib/ui";
import Dialog from "./Dialog";

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved: (result: { id: number; approvalStatus: ApprovalStatus }) => void;
  // Pass these to edit an existing series instead of creating a new one
  seriesId?: number;
  initial?: SeriesInput;
};

const empty: SeriesInput = { title: "", author: "", genre: "", description: "", coverImageUrl: null, status: "ongoing" };

export default function SeriesFormDialog({ open, onClose, onSaved, seriesId, initial }: Props) {
  const { user } = useAuth();
  const [form, setForm] = useState<SeriesInput>(initial ?? empty);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editing = seriesId !== undefined;
  const isAdmin = user?.role === "admin";

  const set = <K extends keyof SeriesInput>(key: K, value: SeriesInput[K]) => setForm((f) => ({ ...f, [key]: value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const body = { ...form, coverImageUrl: form.coverImageUrl?.trim() || null };
    try {
      const result = editing ? await updateSeries(seriesId, body) : await createSeries(body);
      onSaved(result);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title={editing ? "Edit series" : "Submit a new series"} open={open} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {!editing && !isAdmin && (
          <p className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
            New series are reviewed by an admin before readers can see them.
          </p>
        )}
        <div>
          <label htmlFor="series-title" className={label}>Title</label>
          <input id="series-title" className={input} value={form.title} onChange={(e) => set("title", e.target.value)} required minLength={2} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="series-author" className={label}>Author</label>
            <input id="series-author" className={input} value={form.author} onChange={(e) => set("author", e.target.value)} required minLength={2} />
          </div>
          <div>
            <label htmlFor="series-genre" className={label}>Genre</label>
            <input id="series-genre" className={input} value={form.genre} onChange={(e) => set("genre", e.target.value)} placeholder="Action, Seinen…" required minLength={2} />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
          <div>
            <label htmlFor="series-cover" className={label}>Cover image URL <span className="text-muted">(optional)</span></label>
            <input id="series-cover" type="url" className={input} value={form.coverImageUrl ?? ""} onChange={(e) => set("coverImageUrl", e.target.value)} placeholder="https://…" />
          </div>
          <div>
            <label htmlFor="series-status" className={label}>Status</label>
            <select id="series-status" className={input} value={form.status} onChange={(e) => set("status", e.target.value as SeriesStatus)}>
              {(Object.keys(seriesStatusLabels) as SeriesStatus[]).map((s) => (
                <option key={s} value={s}>{seriesStatusLabels[s]}</option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="series-description" className={label}>Description</label>
          <textarea id="series-description" rows={3} className={input} value={form.description} onChange={(e) => set("description", e.target.value)} />
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button disabled={saving} className={btnPrimary}>
            {saving ? "Saving…" : editing ? "Save changes" : isAdmin ? "Publish series" : "Submit for review"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
