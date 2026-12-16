"use client";

import { useRef, useState } from "react";
import Avatar from "@/components/Avatar";
import { ShieldIcon, TrashIcon, UploadIcon } from "@/components/icons";
import { changePassword, errorMessage, removeAvatar, updateProfile, uploadAvatar } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate, roleColors, roleLabels } from "@/lib/labels";
import { btnOutline, btnPrimary, card, input, label } from "@/lib/ui";

type Status = { kind: "ok" | "error"; text: string } | null;

function Message({ status }: { status: Status }) {
  if (!status) return null;
  return (
    <p
      role={status.kind === "error" ? "alert" : "status"}
      className={`rounded-lg px-3 py-2 text-sm ${status.kind === "error" ? "bg-red-500/10 text-red-300" : "bg-emerald-500/10 text-emerald-300"}`}
    >
      {status.text}
    </p>
  );
}

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const fileRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState(user?.displayName ?? "");
  const [bio, setBio] = useState(user?.bio ?? "");
  const [profileStatus, setProfileStatus] = useState<Status>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [avatarStatus, setAvatarStatus] = useState<Status>(null);
  const [uploading, setUploading] = useState(false);

  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [passwordStatus, setPasswordStatus] = useState<Status>(null);
  const [savingPassword, setSavingPassword] = useState(false);

  if (!user) return null;

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileStatus(null);
    setSavingProfile(true);
    try {
      setUser(await updateProfile(displayName, bio));
      setProfileStatus({ kind: "ok", text: "Profile saved." });
    } catch (err) {
      setProfileStatus({ kind: "error", text: errorMessage(err) });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";   // allow choosing the same file again
    if (!file) return;
    setAvatarStatus(null);
    if (file.size > 2 * 1024 * 1024) return setAvatarStatus({ kind: "error", text: "The picture can be at most 2 MB." });
    setUploading(true);
    try {
      setUser(await uploadAvatar(file));
      setAvatarStatus({ kind: "ok", text: "Profile picture updated." });
    } catch (err) {
      setAvatarStatus({ kind: "error", text: errorMessage(err) });
    } finally {
      setUploading(false);
    }
  }

  async function handleRemove() {
    setAvatarStatus(null);
    setUploading(true);
    try {
      setUser(await removeAvatar());
      setAvatarStatus({ kind: "ok", text: "Profile picture removed." });
    } catch (err) {
      setAvatarStatus({ kind: "error", text: errorMessage(err) });
    } finally {
      setUploading(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordStatus(null);
    if (next !== confirm) return setPasswordStatus({ kind: "error", text: "The new passwords don't match." });
    setSavingPassword(true);
    try {
      await changePassword(current, next);
      setCurrent(""); setNext(""); setConfirm("");
      setPasswordStatus({ kind: "ok", text: "Password changed." });
    } catch (err) {
      setPasswordStatus({ kind: "error", text: errorMessage(err) });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="font-display text-3xl font-bold text-white">Profile & settings</h1>

      {/* Picture + account info */}
      <section className={`${card} flex flex-col gap-6 p-6 sm:flex-row sm:items-center`}>
        <Avatar name={user.displayName} url={user.avatarUrl} size="lg" />
        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="font-display text-2xl font-semibold text-white">{user.displayName}</p>
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
              @{user.username}
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${roleColors[user.role]}`}>{roleLabels[user.role]}</span>
              <span>· Joined {formatDate(user.createdAt)}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="hidden" onChange={handleFile} />
            <button onClick={() => fileRef.current?.click()} disabled={uploading} className={btnPrimary}>
              <UploadIcon size={16} /> {uploading ? "Uploading…" : "Upload picture"}
            </button>
            {user.avatarUrl && (
              <button onClick={handleRemove} disabled={uploading} className={btnOutline}>
                <TrashIcon size={16} /> Remove
              </button>
            )}
          </div>
          <p className="text-xs text-muted">PNG, JPG, GIF or WebP, max 2 MB.</p>
          <Message status={avatarStatus} />
        </div>
      </section>

      {/* Name + bio */}
      <form onSubmit={saveProfile} className={`${card} space-y-4 p-6`}>
        <h2 className="font-display text-xl font-semibold text-white">Public profile</h2>
        <div>
          <label htmlFor="displayName" className={label}>Display name</label>
          <input id="displayName" className={input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required minLength={2} maxLength={50} />
          <p className="mt-1.5 text-xs text-muted">Shown on your comments. Your username (@{user.username}) can&apos;t be changed.</p>
        </div>
        <div>
          <label htmlFor="bio" className={label}>Bio</label>
          <textarea id="bio" rows={3} maxLength={300} className={input} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Favorite genres, what you're reading…" />
          <p className="mt-1.5 text-xs text-muted">{bio.length} / 300</p>
        </div>
        <Message status={profileStatus} />
        <div className="flex justify-end">
          <button disabled={savingProfile} className={btnPrimary}>{savingProfile ? "Saving…" : "Save profile"}</button>
        </div>
      </form>

      {/* Password */}
      <form onSubmit={savePassword} className={`${card} space-y-4 p-6`}>
        <h2 className="font-display text-xl font-semibold text-white">Change password</h2>
        <div>
          <label htmlFor="current" className={label}>Current password</label>
          <input id="current" type="password" autoComplete="current-password" className={input} value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new" className={label}>New password</label>
            <input id="new" type="password" autoComplete="new-password" className={input} value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          </div>
          <div>
            <label htmlFor="confirm" className={label}>Confirm new password</label>
            <input id="confirm" type="password" autoComplete="new-password" className={input} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
        </div>
        <p className="text-xs text-muted">At least 8 characters, with letters and numbers.</p>
        <Message status={passwordStatus} />
        <div className="flex justify-end">
          <button disabled={savingPassword} className={btnPrimary}>{savingPassword ? "Saving…" : "Change password"}</button>
        </div>
      </form>

      {/* Security */}
      <section className={`${card} flex items-center gap-4 p-6`}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/15 text-accent-soft">
          <ShieldIcon size={20} />
        </span>
        <div>
          <h2 className="font-display font-semibold text-white">Two-factor authentication</h2>
          <p className="text-sm text-muted">
            {user.twoFactorEnabled ? "On — you need a code from your authenticator app to log in." : "Off for this account."}
          </p>
        </div>
      </section>
    </div>
  );
}
