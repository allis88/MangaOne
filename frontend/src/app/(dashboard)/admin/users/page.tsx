"use client";

import { useCallback, useEffect, useState } from "react";
import Avatar from "@/components/Avatar";
import { SearchIcon, TrashIcon } from "@/components/icons";
import ReasonDialog from "@/components/ReasonDialog";
import StateMessage from "@/components/StateMessage";
import { banUser, deleteUser, errorMessage, getUsers, setUserRole, unbanUser } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, roleLabels } from "@/lib/labels";
import type { AdminUserItem, Role } from "@/lib/types";
import { btnOutline, card, input } from "@/lib/ui";

export default function AdminUsersPage() {
  const { user: me } = useAuth();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [users, setUsers] = useState<AdminUserItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [banning, setBanning] = useState<AdminUserItem | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const reload = useCallback(async () => {
    try {
      setUsers(await getUsers(query));
      setError(null);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [query]);

  useEffect(() => {
    let active = true;
    getUsers(query)
      .then((list) => active && setUsers(list))
      .catch((e) => active && setError(errorMessage(e)));
    return () => {
      active = false;
    };
  }, [query]);

  async function run(id: number, action: () => Promise<unknown>, message: string) {
    setBusyId(id);
    setError(null);
    try {
      await action();
      setNotice(message);
      await reload();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  function remove(u: AdminUserItem) {
    if (!confirm(`Delete @${u.username} permanently? Their shelves, progress and comments are deleted too. This can't be undone.`)) return;
    run(u.id, () => deleteUser(u.id), `@${u.username} was deleted.`);
  }

  return (
    <div className="space-y-5">
      <div className="relative max-w-md">
        <SearchIcon size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <label htmlFor="user-search" className="sr-only">Search users</label>
        <input
          id="user-search"
          type="search"
          placeholder="Search username or name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={`${input} pl-10`}
        />
      </div>

      {notice && <p role="status" className="rounded-lg bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{notice}</p>}
      {error && <StateMessage type="error" message={error} />}

      {!users ? (
        !error && <StateMessage type="loading" message="Loading users…" />
      ) : users.length === 0 ? (
        <StateMessage type="empty" message="No users found." />
      ) : (
        <ul className={`${card} divide-y divide-line`}>
          {users.map((u) => {
            const isMe = u.id === me?.id;
            const busy = busyId === u.id;
            return (
              <li key={u.id} className={`flex flex-col gap-4 p-4 lg:flex-row lg:items-center ${u.isBanned ? "bg-red-500/5" : ""}`}>
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <Avatar name={u.displayName} url={u.avatarUrl} />
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-white">
                      {u.displayName}
                      {isMe && <span className="rounded-full bg-surface-3 px-2 py-0.5 text-[11px] text-slate-300">You</span>}
                      {u.isBanned && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[11px] font-medium text-red-300">Banned</span>}
                      {u.twoFactorEnabled && <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] text-emerald-300">2FA</span>}
                    </p>
                    <p className="text-xs text-muted">
                      @{u.username} · joined {formatDate(u.createdAt)} · {u.seriesCount} series · {u.commentCount} comments
                    </p>
                    {u.isBanned && u.banReason && <p className="text-xs text-red-300">Reason: {u.banReason}</p>}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor={`role-${u.id}`} className="sr-only">Role for {u.username}</label>
                  <select
                    id={`role-${u.id}`}
                    value={u.role}
                    disabled={isMe || busy}
                    onChange={(e) => {
                      const role = e.target.value as Role;
                      run(u.id, () => setUserRole(u.id, role), `@${u.username} is now ${roleLabels[role].toLowerCase()}.`);
                    }}
                    className="h-10 rounded-lg border border-line bg-bg/60 pl-3 text-sm text-slate-100 disabled:opacity-50"
                  >
                    {(Object.keys(roleLabels) as Role[]).map((r) => (
                      <option key={r} value={r}>{roleLabels[r]}</option>
                    ))}
                  </select>
                  {u.isBanned ? (
                    <button onClick={() => run(u.id, () => unbanUser(u.id), `@${u.username} was unbanned.`)} disabled={busy} className={btnOutline}>
                      Unban
                    </button>
                  ) : (
                    <button
                      onClick={() => setBanning(u)}
                      disabled={isMe || busy}
                      className={`${btnOutline} hover:border-amber-400/50 hover:text-amber-300`}
                    >
                      Ban
                    </button>
                  )}
                  <button
                    onClick={() => remove(u)}
                    disabled={isMe || busy}
                    aria-label={`Delete ${u.username}`}
                    className={`${btnOutline} hover:border-red-400/50 hover:text-red-300`}
                  >
                    <TrashIcon size={16} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <p className="text-xs text-muted">
        Bans and role changes take effect immediately, even if the person is logged in. You can&apos;t change your own account here.
      </p>

      {banning && (
        <ReasonDialog
          title={`Ban @${banning.username}`}
          description="They are logged out right away and can't log in until you unban them. They'll see this reason."
          fieldLabel="Reason"
          placeholder="e.g. Spam in comments"
          confirmLabel="Ban user"
          danger
          onClose={() => setBanning(null)}
          onConfirm={async (reason) => {
            await banUser(banning.id, reason);
            setNotice(`@${banning.username} was banned.`);
            await reload();
          }}
        />
      )}
    </div>
  );
}
