"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ApprovalBadge from "@/components/ApprovalBadge";
import Cover from "@/components/Cover";
import { CheckIcon, XIcon } from "@/components/icons";
import ReasonDialog from "@/components/ReasonDialog";
import StateMessage from "@/components/StateMessage";
import { approveSeries, errorMessage, getAdminSeries, rejectSeries } from "@/lib/api";
import { formatDate } from "@/lib/labels";
import type { ApprovalStatus, SeriesAdminItem } from "@/lib/types";
import { btnOutline, card } from "@/lib/ui";

const filters: { key: ApprovalStatus; label: string }[] = [
  { key: "pending", label: "Waiting" },
  { key: "rejected", label: "Rejected" },
];

export default function ApprovalsPage() {
  const [status, setStatus] = useState<ApprovalStatus>("pending");
  const [items, setItems] = useState<SeriesAdminItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rejecting, setRejecting] = useState<SeriesAdminItem | null>(null);

  const reload = useCallback(async () => {
    try {
      setItems(await getAdminSeries(status));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [status]);

  useEffect(() => {
    let active = true;
    getAdminSeries(status)
      .then((list) => active && setItems(list))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [status]);

  async function approve(item: SeriesAdminItem) {
    setBusyId(item.id);
    try {
      await approveSeries(item.id);
      setNotice(`"${item.title}" is now published.`);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex gap-2">
        {filters.map((f) => (
          <button
            key={f.key}
            onClick={() => { setStatus(f.key); setItems(null); setNotice(null); }}
            className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
              status === f.key ? "bg-accent/15 text-white" : "text-slate-300 hover:bg-surface hover:text-white"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {notice && <p role="status" className="rounded-lg bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</p>}
      {error && <StateMessage type="error" message={error} />}

      {!items ? (
        !error && <StateMessage type="loading" message="Loading submissions…" />
      ) : items.length === 0 ? (
        <StateMessage type="empty" message={status === "pending" ? "Nothing to review. All caught up! 🎉" : "No rejected series."} />
      ) : (
        <ul className="space-y-4">
          {items.map((s) => (
            <li key={s.id} className={`${card} flex flex-col gap-5 p-5 sm:flex-row`}>
              <Cover url={s.coverImageUrl} title={s.title} className="aspect-[3/4] w-28 shrink-0 self-start rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-display text-xl font-semibold text-white">{s.title}</h2>
                  <ApprovalBadge status={s.approvalStatus} />
                </div>
                <p className="text-sm text-muted">
                  {s.author} · {s.genre} · {s.chapterCount} chapters
                </p>
                <p className="text-sm text-slate-300">{s.description || <span className="text-muted">No description.</span>}</p>
                <p className="text-xs text-muted">
                  Submitted by <span className="text-slate-200">{s.submittedBy ?? "deleted account"}</span> on {formatDate(s.createdAt)}
                </p>
                {s.reviewNote && (
                  <p className="rounded-md border border-red-400/30 bg-red-400/10 px-2.5 py-1.5 text-sm text-red-200">Reason: {s.reviewNote}</p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    onClick={() => approve(s)}
                    disabled={busyId === s.id}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <CheckIcon size={16} /> Approve & publish
                  </button>
                  {s.approvalStatus === "pending" && (
                    <button onClick={() => setRejecting(s)} disabled={busyId === s.id} className={`${btnOutline} hover:border-red-400/50 hover:text-red-300`}>
                      <XIcon size={16} /> Reject
                    </button>
                  )}
                  <Link href={`/series/${s.id}`} className={btnOutline}>Preview</Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {rejecting && (
        <ReasonDialog
          title={`Reject "${rejecting.title}"`}
          description="The publisher will see this reason and can fix the series and send it again."
          fieldLabel="Reason"
          placeholder="e.g. Please add a cover image and a description."
          confirmLabel="Reject"
          danger
          onClose={() => setRejecting(null)}
          onConfirm={async (reason) => {
            await rejectSeries(rejecting.id, reason);
            setNotice(`"${rejecting.title}" was rejected.`);
            await reload();
          }}
        />
      )}
    </div>
  );
}
