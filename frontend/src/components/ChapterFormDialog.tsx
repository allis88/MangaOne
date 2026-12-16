"use client";

import { useState } from "react";
import { addChapter, errorMessage } from "@/lib/api";
import { btnOutline, btnPrimary, input, label } from "@/lib/ui";
import Dialog from "./Dialog";

type Props = {
  seriesId: number;
  nextNumber: number;
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
};

export default function ChapterFormDialog({ seriesId, nextNumber, open, onClose, onCreated }: Props) {
  const [chapterNumber, setChapterNumber] = useState(String(nextNumber));
  const [title, setTitle] = useState("");
  const [pages, setPages] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // One image link per line
  const pageUrls = pages.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await addChapter(seriesId, { chapterNumber: Number(chapterNumber), title, pageUrls });
      setTitle(""); setPages(""); setChapterNumber(String(Number(chapterNumber) + 1));
      onCreated();
      onClose();
    } catch (err) {
      setError(errorMessage(err));   // e.g. duplicate chapter number or no pages -> 400 from the API
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog title="Add chapter" open={open} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[120px_1fr]">
          <div>
            <label htmlFor="chapter-number" className={label}>Number</label>
            <input id="chapter-number" type="number" min={1} className={input} value={chapterNumber} onChange={(e) => setChapterNumber(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="chapter-title" className={label}>Title</label>
            <input id="chapter-title" className={input} value={title} onChange={(e) => setTitle(e.target.value)} required />
          </div>
        </div>
        <div>
          <label htmlFor="chapter-pages" className={label}>Page image links <span className="text-muted">(one per line)</span></label>
          <textarea
            id="chapter-pages"
            rows={6}
            className={`${input} font-mono text-xs`}
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            placeholder={"https://example.com/page-1.jpg\nhttps://example.com/page-2.jpg"}
          />
          <p className="mt-1.5 text-xs text-muted">{pageUrls.length} {pageUrls.length === 1 ? "page" : "pages"}</p>
        </div>

        {error && <p role="alert" className="rounded-lg bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</p>}

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className={btnOutline}>Cancel</button>
          <button disabled={saving} className={btnPrimary}>{saving ? "Saving…" : "Add chapter"}</button>
        </div>
      </form>
    </Dialog>
  );
}
