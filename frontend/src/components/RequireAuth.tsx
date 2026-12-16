"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { HOME, useAuth } from "@/lib/auth";
import type { Role } from "@/lib/types";
import Spinner from "./Spinner";

// Shows children only for logged-in users with an allowed role.
// Not logged in -> /login. Wrong role -> that role's own dashboard.
// (The API checks roles too — this only decides what the browser shows.)
export default function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const allowed = !!user && (!roles || roles.includes(user.role));

  useEffect(() => {
    if (loading) return;
    if (!user) router.replace("/login");
    else if (!allowed) router.replace(HOME);
  }, [loading, user, allowed, router]);

  if (!allowed) return <Spinner />;
  return <>{children}</>;
}
