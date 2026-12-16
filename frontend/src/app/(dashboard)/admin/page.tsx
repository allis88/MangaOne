"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import StateMessage from "@/components/StateMessage";
import { errorMessage, getOverview } from "@/lib/api";
import type { PlatformOverview } from "@/lib/types";
import { card } from "@/lib/ui";

export default function AdminOverviewPage() {
  const [data, setData] = useState<PlatformOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    getOverview()
      .then((d) => active && setData(d))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, []);

  if (error) return <StateMessage type="error" message={error} />;
  if (!data) return <StateMessage type="loading" message="Loading overview…" />;

  const tiles = [
    { label: "Waiting for approval", value: data.pendingSeries, href: "/admin/approvals", tone: data.pendingSeries ? "text-amber-300" : "text-white" },
    { label: "Users", value: data.users, href: "/admin/users", tone: "text-white" },
    { label: "Banned", value: data.banned, href: "/admin/users", tone: data.banned ? "text-red-300" : "text-white" },
    { label: "Series", value: data.series, href: "/admin/manga", tone: "text-white" },
    { label: "Chapters", value: data.chapters, href: "/admin/manga", tone: "text-white" },
    { label: "Comments", value: data.comments, href: "/admin/comments", tone: "text-white" },
  ];

  return (
    <div className="space-y-6">
      {data.pendingSeries > 0 && (
        <Link
          href="/admin/approvals"
          className="flex items-center justify-between rounded-2xl border border-amber-400/30 bg-amber-400/10 px-5 py-4 text-amber-100 transition hover:bg-amber-400/15"
        >
          <span>
            <span className="font-semibold">{data.pendingSeries} series</span> {data.pendingSeries === 1 ? "is" : "are"} waiting for your review.
          </span>
          <span className="text-sm font-medium">Review now →</span>
        </Link>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        {tiles.map((t) => (
          <Link key={t.label} href={t.href} className={`${card} p-5 transition hover:border-surface-3`}>
            <p className="text-sm text-muted">{t.label}</p>
            <p className={`font-display text-3xl font-bold ${t.tone}`}>{t.value}</p>
          </Link>
        ))}
      </div>

      <div className={`${card} p-5`}>
        <h2 className="font-display font-semibold text-white">Accounts by role</h2>
        <p className="mt-1 text-sm text-muted">
          {data.readers} readers · {data.publishers} publishers · {data.admins} admins
        </p>
      </div>
    </div>
  );
}
