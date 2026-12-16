"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Spinner from "@/components/Spinner";
import { HOME, useAuth } from "@/lib/auth";

// "/" just sends you to the right place: the manga page, or the login page.
export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) router.replace(user ? HOME : "/login");
  }, [loading, user, router]);

  return <Spinner />;
}
