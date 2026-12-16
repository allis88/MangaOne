"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { getOverview } from "@/lib/api";
import { HOME, useAuth } from "@/lib/auth";
import { roleColors, roleLabels } from "@/lib/labels";
import Avatar from "./Avatar";
import { BookOpenIcon, ChartIcon, CheckIcon, ClockIcon, LogOutIcon, ShieldIcon, UploadIcon, UsersIcon } from "./icons";
import Logo from "./Logo";

type MenuLink = { href: string; label: string; Icon: typeof BookOpenIcon; badge?: number };

export default function AppHeader() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);
  const isAdmin = user?.role === "admin";

  // Admins see how many series are waiting for approval (refreshed whenever the menu opens)
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    getOverview()
      .then((o) => active && setPending(o.pendingSeries))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin, open]);

  // Close the menu when clicking outside it or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!user) return null;

  async function handleLogout() {
    setOpen(false);
    await logout();
    router.replace("/login");
  }

  const general: MenuLink[] = [
    { href: "/profile", label: "Profile & settings", Icon: UsersIcon },
    { href: "/library", label: "Library", Icon: BookOpenIcon },
    { href: "/history", label: "Reading history", Icon: ClockIcon },
  ];
  const publisherLinks: MenuLink[] = [
    { href: "/publisher", label: "Publisher dashboard", Icon: ChartIcon },
    { href: "/publisher#submit", label: "Submit a series", Icon: UploadIcon },
  ];
  const adminLinks: MenuLink[] = [
    { href: "/admin", label: "Admin overview", Icon: ShieldIcon },
    { href: "/admin/approvals", label: "Approvals", Icon: CheckIcon, badge: pending },
    { href: "/admin/users", label: "Users & bans", Icon: UsersIcon },
    { href: "/admin/manga", label: "All manga", Icon: BookOpenIcon },
    { href: "/admin/comments", label: "Comments", Icon: ChartIcon },
  ];

  const section = (title: string, links: MenuLink[]) => (
    <div className="border-b border-line py-1.5">
      <p className="px-4 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{title}</p>
      {links.map(({ href, label, Icon, badge }) => (
        <Link
          key={href}
          href={href}
          role="menuitem"
          onClick={() => setOpen(false)}
          className="flex items-center gap-2.5 px-4 py-2 text-sm text-slate-200 hover:bg-surface-2"
        >
          <Icon size={16} /> <span className="flex-1">{label}</span>
          {!!badge && <span className="rounded-full bg-amber-400 px-1.5 text-xs font-bold text-black">{badge}</span>}
        </Link>
      ))}
    </div>
  );

  return (
    <header className="sticky top-0 z-30 border-b border-line/70 bg-bg/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Logo href={HOME} />

        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setOpen((o) => !o)}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label="Account menu"
            className="relative rounded-full ring-offset-2 ring-offset-bg transition hover:ring-2 hover:ring-accent"
          >
            <Avatar name={user.displayName} url={user.avatarUrl} />
            {isAdmin && pending > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-400 px-1 text-[11px] font-bold text-black">
                {pending}
              </span>
            )}
          </button>

          {open && (
            <div
              role="menu"
              className="absolute right-0 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-surface shadow-2xl shadow-black/40"
            >
              <div className="flex items-center gap-3 border-b border-line px-4 py-3">
                <Avatar name={user.displayName} url={user.avatarUrl} />
                <div className="min-w-0">
                  <p className="truncate font-medium text-white">{user.displayName}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted">
                    @{user.username}
                    <span className={`rounded-full px-1.5 py-px text-[10px] font-medium ${roleColors[user.role]}`}>
                      {roleLabels[user.role]}
                    </span>
                  </p>
                </div>
              </div>

              {section("You", general)}
              {(user.role === "publisher" || isAdmin) && section("Publishing", publisherLinks)}
              {isAdmin && section("Admin", adminLinks)}

              <button
                role="menuitem"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-slate-200 hover:bg-surface-2"
              >
                <LogOutIcon size={16} /> Log out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
