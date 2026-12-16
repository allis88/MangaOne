"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CodeInput from "@/components/CodeInput";
import { ArrowLeftIcon, BookOpenIcon, CheckIcon, ShieldIcon, UploadIcon } from "@/components/icons";
import Logo from "@/components/Logo";
import TwoFactorSetup from "@/components/TwoFactorSetup";
import { errorMessage } from "@/lib/api";
import { HOME, useAuth } from "@/lib/auth";
import type { LoginResponse } from "@/lib/types";
import { btnPrimary, input, label } from "@/lib/ui";

// Demo accounts created by the backend on first start (no 2FA, for quick testing).
const demoAccounts = [
  { role: "Reader", username: "reader", password: "reader123", text: "Read chapters, track progress, organize shelves", Icon: BookOpenIcon },
  { role: "Publisher", username: "publisher", password: "publisher123", text: "Add series and chapters to the catalog", Icon: UploadIcon },
  { role: "Admin", username: "admin", password: "admin123", text: "Manage users and the whole platform", Icon: ShieldIcon },
];

type Step =
  | { kind: "form" }
  | { kind: "verify"; token: string }                                   // log in: enter code
  | { kind: "setup"; token: string; secret: string; otpauthUri: string }; // sign up: scan QR + enter code

export default function LoginPage() {
  const { user, loading, login, register, verifyCode } = useAuth();
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [step, setStep] = useState<Step>({ kind: "form" });
  const [displayName, setDisplayName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Already logged in? Go straight to your dashboard.
  useEffect(() => {
    if (!loading && user) router.replace(HOME);
  }, [loading, user, router]);

  // Decides what happens after any auth call
  function next(response: LoginResponse) {
    setCode("");
    if (response.status === "ok") router.replace(HOME);
    else if (response.status === "2fa_required") setStep({ kind: "verify", token: response.pendingToken });
    else setStep({ kind: "setup", token: response.pendingToken, secret: response.secret, otpauthUri: response.otpauthUri });
  }

  async function run(action: () => Promise<LoginResponse>) {
    setError(null);
    setSubmitting(true);
    try {
      next(await action());
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  function handleForm(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "register") {
      if (password !== confirm) return setError("The passwords don't match.");
      if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password))
        return setError("Use at least 8 characters with both letters and numbers.");
      run(() => register(username, displayName, password));
    } else {
      run(() => login(username, password));
    }
  }

  function handleCode(e: React.FormEvent) {
    e.preventDefault();
    if (step.kind === "form") return;
    run(() => verifyCode(step.token, code));
  }

  function switchMode(target: "login" | "register") {
    setMode(target);
    setError(null);
    setPassword("");
    setConfirm("");
  }

  function backToForm() {
    setStep({ kind: "form" });
    setCode("");
    setError(null);
  }

  const errorBox = error && (
    <p role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300">
      {error}
    </p>
  );

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-accent/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 right-0 h-[28rem] w-[28rem] rounded-full bg-violet-500/15 blur-3xl" />

        <div className="relative">
          <Logo />
        </div>

        <div className="relative max-w-md">
          <h1 className="font-display text-4xl font-bold leading-tight text-white">
            Every chapter, exactly where you left off.
          </h1>
          <p className="mt-4 text-muted">
            Follow all your ongoing series in one place. MangaReader remembers the last page you read, so you can jump right back in.
          </p>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            {["Continue reading from your last page", "Shelves for Reading, Plan to Read and Completed", "Accounts protected with two-factor authentication"].map((text) => (
              <li key={text} className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/20 text-accent-soft">
                  <CheckIcon size={14} />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-muted">© {new Date().getFullYear()} MangaReader</p>
      </aside>

      <main className="flex min-w-0 items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>

          {step.kind === "form" ? (
            <>
              {/* Log in / Create account switch */}
              <div role="tablist" className="mb-8 grid grid-cols-2 rounded-xl border border-line bg-surface p-1">
                {(["login", "register"] as const).map((m) => (
                  <button
                    key={m}
                    role="tab"
                    aria-selected={mode === m}
                    onClick={() => switchMode(m)}
                    className={`rounded-lg py-2 text-sm font-medium transition ${
                      mode === m ? "bg-accent text-white" : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {m === "login" ? "Log in" : "Create account"}
                  </button>
                ))}
              </div>

              <h2 className="font-display text-3xl font-bold text-white">
                {mode === "login" ? "Welcome back" : "Create your account"}
              </h2>
              <p className="mt-2 text-muted">
                {mode === "login" ? "Log in to continue reading." : "Free to join. You'll secure it with your phone in the next step."}
              </p>

              <form onSubmit={handleForm} className="mt-8 space-y-5">
                {mode === "register" && (
                  <div>
                    <label htmlFor="displayName" className={label}>Display name</label>
                    <input id="displayName" autoComplete="name" className={input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} required minLength={2} />
                  </div>
                )}
                <div>
                  <label htmlFor="username" className={label}>Username</label>
                  <input id="username" autoComplete="username" className={input} value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} />
                  {mode === "register" && <p className="mt-1.5 text-xs text-muted">Letters, numbers, dots, dashes and underscores.</p>}
                </div>
                <div>
                  <label htmlFor="password" className={label}>Password</label>
                  <input
                    id="password"
                    type="password"
                    autoComplete={mode === "login" ? "current-password" : "new-password"}
                    className={input}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  {mode === "register" && <p className="mt-1.5 text-xs text-muted">At least 8 characters, with letters and numbers.</p>}
                </div>
                {mode === "register" && (
                  <div>
                    <label htmlFor="confirm" className={label}>Confirm password</label>
                    <input id="confirm" type="password" autoComplete="new-password" className={input} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
                  </div>
                )}

                {errorBox}

                <button type="submit" disabled={submitting} className={`${btnPrimary} w-full py-3`}>
                  {submitting ? "Please wait…" : mode === "login" ? "Log in" : "Continue"}
                </button>
              </form>

              {mode === "login" && (
                <div className="mt-10">
                  <div className="mb-3 flex items-center gap-3 text-xs uppercase tracking-wider text-muted">
                    <span className="h-px flex-1 bg-line" /> Demo accounts <span className="h-px flex-1 bg-line" />
                  </div>
                  <div className="grid gap-2">
                    {demoAccounts.map(({ role, username: u, password: p, text, Icon }) => (
                      <button
                        key={role}
                        type="button"
                        onClick={() => {
                          setUsername(u);
                          setPassword(p);
                          setError(null);
                        }}
                        className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left transition hover:border-accent/60 hover:bg-surface-2"
                      >
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-soft">
                          <Icon size={17} />
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-white">
                            {role} <span className="font-normal text-muted">· {u}</span>
                          </span>
                          <span className="block text-xs text-muted">{text}</span>
                        </span>
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-center text-xs text-muted">Click an account to fill in its login.</p>
                </div>
              )}
            </>
          ) : (
            <>
              <button onClick={backToForm} className="mb-8 inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white">
                <ArrowLeftIcon size={16} /> Back
              </button>

              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent-soft">
                <ShieldIcon size={22} />
              </span>
              <h2 className="mt-5 font-display text-3xl font-bold text-white">
                {step.kind === "setup" ? "Secure your account" : "Two-factor verification"}
              </h2>
              <p className="mt-2 text-muted">
                {step.kind === "setup"
                  ? "Link an authenticator app. You'll need a code from it every time you log in."
                  : "Open your authenticator app and enter the code for MangaReader."}
              </p>

              <form onSubmit={handleCode} className="mt-8 space-y-5">
                {step.kind === "setup" && <TwoFactorSetup secret={step.secret} otpauthUri={step.otpauthUri} />}
                <CodeInput value={code} onChange={setCode} autoFocus={step.kind === "verify"} />
                {errorBox}
                <button type="submit" disabled={submitting || code.length !== 6} className={`${btnPrimary} w-full py-3`}>
                  {submitting ? "Checking…" : step.kind === "setup" ? "Turn on 2FA & continue" : "Verify"}
                </button>
                <p className="text-center text-xs text-muted">The code changes every 30 seconds.</p>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
