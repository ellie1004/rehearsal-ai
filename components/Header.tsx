"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { getSupabase } from "@/lib/supabase";

export default function Header() {
  const { user, loading } = useUser(false);
  const router = useRouter();

  async function signOut() {
    await getSupabase().auth.signOut();
    router.push("/");
  }

  return (
    <header className="border-b border-sand bg-cream/90 backdrop-blur sticky top-0 z-20">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-5 py-3">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap font-black text-ink">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-ink text-sm text-cream">리</span>
          <span>리허설 AI</span>
        </Link>
        <nav className="flex items-center gap-3 whitespace-nowrap text-sm text-ink-soft sm:gap-4">
          <Link href="/practice" className="hover:text-ink">연습하기</Link>
          <Link href="/history" className="hover:text-ink">내 기록</Link>
          <Link href="/pricing" className="hidden hover:text-ink sm:inline">요금제</Link>
          {!loading &&
            (user ? (
              <button onClick={signOut} className="rounded-full border border-ink/20 px-3 py-1 hover:bg-sand">
                로그아웃
              </button>
            ) : (
              <Link href="/login" className="rounded-full bg-ink px-3 py-1 text-cream hover:bg-ink/90">
                로그인
              </Link>
            ))}
        </nav>
      </div>
    </header>
  );
}
