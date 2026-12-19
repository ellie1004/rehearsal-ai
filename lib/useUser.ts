"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { getSupabase } from "./supabase";

// 로그인한 사용자 정보를 가져옵니다. required=true 이면 로그인하지 않은 사람을 로그인 화면으로 보냅니다.
export function useUser(required = false) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getSupabase();
    let active = true;

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const current = data.session?.user ?? null;
      setUser(current);
      setLoading(false);
      if (required && !current) {
        router.replace(`/login?next=${encodeURIComponent(window.location.pathname)}`);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [required, router]);

  return { user, loading };
}
