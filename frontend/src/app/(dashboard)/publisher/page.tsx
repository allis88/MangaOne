"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import ApprovalBadge from "@/components/ApprovalBadge";
import Cover from "@/components/Cover";
import { BookOpenIcon, PlusIcon, TrashIcon } from "@/components/icons";
import RequireAuth from "@/components/RequireAuth";
import SeriesFormDialog from "@/components/SeriesFormDialog";
import StateMessage from "@/components/StateMessage";
import { deleteSeries, errorMessage, getMySeries, getPublisherOverview } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/labels";
import type { PublisherOverview, SeriesAdminItem } from "@/lib/types";
import { btnOutline, btnPrimary, card } from "@/lib/ui";

export default function PublisherPage() {
  return (
    <RequireAuth roles={["publisher", "admin"]}>
      <PublisherDashboard />
    </RequireAuth>
  );
}

function Stat({ label, value, tone = "text-white" }: { label: string; value: number; tone?: string }) {
  return (
    <div className={`${card} p-4`}>
      <p className="text-sm text-muted">{label}</p>
      <p className={`font-display text-2xl font-bold ${tone}`}>{value}</p>
    </div>
  );
}

function PublisherDashboard() {
  const { user } = useAuth();
  const [series, setSeries] = useState<SeriesAdminItem[] | null>(null);
  const [overview, setOverview] = useState<PublisherOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<SeriesAdminItem | null>(null);

  const reload = useCallback(async () => {
    try {
      const [list, stats] = await Promise.all([getMySeries(), getPublisherOverview()]);
      setSeries(list);
      setOverview(stats);
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([getMySeries(), getPublisherOverview()])
      .then(([list, stats]) => {
        if (!active) return;
        setSeries(list);
        setOverview(stats);
      })
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, []);

  // The avatar menu links to /publisher#submit -> open the form
  useEffect(() => {
    const check = () => {
      if (window.location.hash === "#submit") {
        setShowForm(true);
        history.replaceState(null, "", "/publisher");
      }
    };
    const timer = setTimeout(check, 0);
    window.addEventListener("hashchange", check);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("hashchange", check);
    };
  }, []);

  async function handleDelete(item: SeriesAdminItem) {
    if (!confirm(`Delete "${item.title}" with all its chapters and comments? This can't be undone.`)) return;
    try {
      await deleteSeries(item.id);
      setNotice(`"${item.title}" was deleted.`);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-accent-soft">Publisher dashboard</p>
          <h1 className="mt-1 font-display text-3xl font-bold text-white">Your series</h1>
          <p className="mt-1 text-muted">
            {user?.role === "admin"
              ? "As an admin, your series are published right away."
              : "New series are checked by an admin before readers can see them."}
          </p>
        </div>
        <button onClick={() => setShowForm(true)} className={btnPrimary}>
          <PlusIcon size={16} /> Submit a series
        </button>
      </div>

      {overview && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Stat label="Published" value={overview.approved} tone="text-emerald-300" />
          <Stat label="Waiting for review" value={overview.pending} tone="text-amber-300" />
          <Stat label="Readers" value={overview.readers} />
          <Stat label="Comments" value={overview.comments} />
        </div>
      )}

      {notice && <p role="status" className="rounded-lg bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</p>}
      {error && <StateMessage type="error" message={error} />}

      {!series ? (
        !error && <StateMessage type="loading" message="Loading your series…" />
      ) : series.length === 0 ? (
        <StateMessage type="empty" message="You haven't submitted any series yet." />
      ) : (
        <ul className={`${card} divide-y divide-line`}>
          {series.map((s) => (
            <li key={s.id} className="flex flex-col gap-4 p-4 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <Cover url={s.coverImageUrl} title={s.title} className="aspect-[3/4] w-14 shrink-0 rounded-md" />
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-display font-semibold text-white">{s.title}</p>
                    <ApprovalBadge status={s.approvalStatus} />
                  </div>
                  <p className="text-sm text-muted">
                    {s.genre} · {s.chapterCount} chapters · {s.readers} readers · {s.favorites} ★ · {s.comments} comments
                  </p>
                  <p className="text-xs text-muted">Submitted {formatDate(s.createdAt)}</p>
                  {s.approvalStatus === "rejected" && s.reviewNote && (
                    <p className="rounded-md border border-red-400/30 bg-red-400/10 px-2.5 py-1.5 text-sm text-red-200">
                      <span className="font-medium">Admin: </span>{s.reviewNote} — edit the series to send it back for review.
                    </p>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                <Link href={`/series/${s.id}`} className={btnOutline}>
                  <BookOpenIcon size={16} /> Open
                </Link>
                <button onClick={() => setEditing(s)} className={btnOutline}>Edit</button>
                <button onClick={() => handleDelete(s)} aria-label={`Delete ${s.title}`} className={`${btnOutline} hover:border-red-400/50 hover:text-red-300`}>
                  <TrashIcon size={16} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {showForm && (
        <SeriesFormDialog
          open
          onClose={() => setShowForm(false)}
          onSaved={(r) => {
            setNotice(r.approvalStatus === "pending" ? "Submitted! An admin will review it soon." : "Published!");
            reload();
          }}
        />
      )}

      {editing && (
        <SeriesFormDialog
          open
          seriesId={editing.id}
          initial={{
            title: editing.title, author: editing.author, genre: editing.genre, description: editing.description,
            coverImageUrl: editing.coverImageUrl, status: editing.status,
          }}
          onClose={() => setEditing(null)}
          onSaved={(r) => {
            setNotice(r.approvalStatus === "pending" && editing.approvalStatus === "rejected"
              ? "Saved and sent back for review."
              : "Changes saved.");
            reload();
          }}
        />
      )}
    </div>
  );
}
