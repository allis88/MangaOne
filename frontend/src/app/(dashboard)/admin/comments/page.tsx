"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { TrashIcon } from "@/components/icons";
import StateMessage from "@/components/StateMessage";
import { deleteComment, errorMessage, getRecentComments } from "@/lib/api";
import type { AdminCommentItem } from "@/lib/types";
import { card } from "@/lib/ui";

export default function AdminCommentsPage() {
  const [items, setItems] = useState<AdminCommentItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const reload = useCallback(async () => {
    try {
      setItems(await getRecentComments(200));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => {
    let active = true;
    getRecentComments(200)
      .then((list) => active && setItems(list))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, []);

  async function remove(c: AdminCommentItem) {
    if (!confirm(`Delete this comment by @${c.username}?`)) return;
    setBusyId(c.id);
    try {
      await deleteComment(c.id);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">The latest comments on the whole site, newest first.</p>
      {error && <StateMessage type="error" message={error} />}

      {!items ? (
        !error && <StateMessage type="loading" message="Loading comments…" />
      ) : items.length === 0 ? (
        <StateMessage type="empty" message="No comments yet." />
      ) : (
        <ul className={`${card} divide-y divide-line`}>
          {items.map((c) => (
            <li key={c.id} className="flex gap-3 p-4">
              <Avatar name={c.displayName} url={c.avatarUrl} />
              <div className="min-w-0 flex-1">
                <p className="text-sm">
                  <span className="font-medium text-white">{c.displayName}</span>{" "}
                  <span className="text-muted">@{c.username} on </span>
                  <Link
                    href={c.chapterId ? `/read/${c.chapterId}` : `/series/${c.seriesId}`}
                    className="text-accent-soft hover:underline"
                  >
                    {c.seriesTitle}{c.chapterNumber ? ` · Ch. ${c.chapterNumber}` : ""}
                  </Link>
                  <span className="text-muted"> · {new Date(c.createdAt).toLocaleString()}</span>
                </p>
                <p className="mt-1 whitespace-pre-line break-words text-slate-200">{c.body}</p>
              </div>
              <button
                onClick={() => remove(c)}
                disabled={busyId === c.id}
                aria-label={`Delete comment by ${c.username}`}
                className="h-9 w-9 shrink-0 rounded-lg text-muted transition hover:bg-surface-2 hover:text-red-300 disabled:opacity-50"
              >
                <TrashIcon size={16} className="mx-auto" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
