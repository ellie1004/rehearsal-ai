"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import Spinner from "@/components/Spinner";

// 메일의 로그인 링크를 누르면 이 화면으로 와서 로그인을 마무리합니다.
export default function AuthCallbackPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const supabase = getSupabase();
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next") ?? "/practice";
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/practice";

    const done = () => router.replace(safeNext);

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (session && (event === "SIGNED_IN" || event === "INITIAL_SESSION")) done();
    });

    const timer = setTimeout(async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) done();
      else setFailed(true);
    }, 4000);

    return () => {
      clearTimeout(timer);
      sub.subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div className="mx-auto grid max-w-md place-items-center px-5 py-24 text-center">
      {failed ? (
        <div>
          <p className="font-bold text-ink">로그인을 마치지 못했어요.</p>
          <p className="mt-2 text-sm text-ink-soft">
            링크가 만료됐거나 다른 브라우저에서 열었을 수 있어요. 로그인 링크를 다시 받아 주세요.
          </p>
          <a href="/login" className="mt-6 inline-block rounded-full bg-ink px-5 py-2 text-cream">다시 로그인하기</a>
        </div>
      ) : (
        <Spinner label="로그인하는 중이에요…" />
      )}
    </div>
  );
}
