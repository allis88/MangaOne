"use client";

import { useEffect, useState } from "react";
import { deleteComment, errorMessage, getComments, postComment } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import Avatar from "./Avatar";
import { roleLabels } from "@/lib/labels";
import type { CommentItem, CommentTarget } from "@/lib/types";
import { btnPrimary, card, input } from "@/lib/ui";
import { TrashIcon } from "./icons";
import Spinner from "./Spinner";

const MAX = 1000;

const roleBadge: Record<string, string> = {
  publisher: "bg-violet-400/10 text-violet-300",
  admin: "bg-amber-400/10 text-amber-300",
};

// "just now", "5 min ago", "3 h ago", "2 days ago", then the date
function timeAgo(iso: string) {
  const seconds = (Date.now() - new Date(iso).getTime()) / 1000;
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)} ${seconds < 2 * 86400 ? "day" : "days"} ago`;
  return new Date(iso).toLocaleDateString();
}

export default function CommentSection({ target, title }: { target: CommentTarget; title: string }) {
  const { user } = useAuth();
  const [comments, setComments] = useState<CommentItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const { kind, id } = target;
  const targetKey = `${kind}-${id}`;

  useEffect(() => {
    let active = true;
    getComments({ kind, id } as CommentTarget)
      .then((list) => {
        if (!active) return;
        setComments(list);
        setLoadError(null);
      })
      .catch((e) => active && setLoadError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [kind, id]);

  async function handlePost(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setError(null);
    setPosting(true);
    try {
      const created = await postComment(target, text);
      setComments((prev) => [created, ...(prev ?? [])]);   // newest first
      setText("");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setPosting(false);
    }
  }

  async function handleDelete(comment: CommentItem) {
    const mine = comment.userId === user?.id;
    if (!confirm(mine ? "Delete your comment?" : `Delete ${comment.displayName}'s comment?`)) return;
    setError(null);
    setDeletingId(comment.id);
    try {
      await deleteComment(comment.id);
      setComments((prev) => prev?.filter((c) => c.id !== comment.id) ?? null);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby={`comments-${targetKey}`}>
      <h2 id={`comments-${targetKey}`} className="flex items-center gap-3 font-display text-2xl font-semibold text-white">
        {title}
        {comments && (
          <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm font-medium text-slate-300">{comments.length}</span>
        )}
      </h2>

      {/* Write a comment */}
      {user && (
        <form onSubmit={handlePost} className={`${card} flex gap-3 p-4`}>
          <Avatar name={user.displayName} url={user.avatarUrl} />
          <div className="min-w-0 flex-1 space-y-2">
            <label htmlFor={`comment-${targetKey}`} className="sr-only">Write a comment</label>
            <textarea
              id={`comment-${targetKey}`}
              rows={3}
              maxLength={MAX}
              placeholder="Share your thoughts… (no spoilers without a warning!)"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className={`${input} resize-y`}
            />
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <div className="flex items-center justify-between">
              <span className={`text-xs ${text.length > MAX - 50 ? "text-amber-300" : "text-muted"}`}>
                {text.length} / {MAX}
              </span>
              <button type="submit" disabled={posting || !text.trim()} className={btnPrimary}>
                {posting ? "Posting…" : "Post comment"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* The list */}
      {loadError ? (
        <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">{loadError}</p>
      ) : !comments ? (
        <Spinner label="Loading comments…" />
      ) : comments.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface/50 px-6 py-8 text-center text-muted">
          No comments yet. Be the first!
        </p>
      ) : (
        <ul className={`${card} divide-y divide-line`}>
          {comments.map((c) => (
            <li key={c.id} className="flex gap-3 p-4">
              <Avatar name={c.displayName} url={c.avatarUrl} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium text-white">{c.displayName}</span>
                  {roleBadge[c.role] && (
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${roleBadge[c.role]}`}>{roleLabels[c.role]}</span>
                  )}
                  <span className="text-xs text-muted" title={new Date(c.createdAt).toLocaleString()}>
                    @{c.username} · {timeAgo(c.createdAt)}
                  </span>
                </div>
                {/* React escapes the text, so HTML in comments is shown as plain text */}
                <p className="mt-1 whitespace-pre-line break-words text-slate-200">{c.body}</p>
              </div>
              {c.canDelete && (
                <button
                  onClick={() => handleDelete(c)}
                  disabled={deletingId === c.id}
                  aria-label={`Delete comment by ${c.displayName}`}
                  className="h-9 w-9 shrink-0 rounded-lg text-muted transition hover:bg-surface-2 hover:text-red-300 disabled:opacity-50"
                >
                  <TrashIcon size={16} className="mx-auto" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
