"use client";

import { input } from "@/lib/ui";

type Props = { value: string; onChange: (code: string) => void; autoFocus?: boolean };

// One field for the 6-digit code. autoComplete="one-time-code" lets phones fill it in.
export default function CodeInput({ value, onChange, autoFocus }: Props) {
  return (
    <div>
      <label htmlFor="otp" className="mb-1.5 block text-sm font-medium text-slate-300">
        6-digit code
      </label>
      <input
        id="otp"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        autoFocus={autoFocus}
        placeholder="000000"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))}
        className={`${input} text-center font-mono text-2xl tracking-[0.5em]`}
        required
      />
    </div>
  );
}
