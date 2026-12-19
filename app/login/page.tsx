"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [error, setError] = useState("");

  async function sendLink(e: React.FormEvent) {
    e.preventDefault();
    setStatus("sending");
    setError("");
    const next = new URLSearchParams(window.location.search).get("next") ?? "/practice";
    const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/practice";
    const { error } = await getSupabase().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeNext)}` },
    });
    if (error) {
      setStatus("error");
      setError("메일을 보내지 못했어요. 주소를 확인하거나 잠시 뒤 다시 시도해 주세요.");
      return;
    }
    setStatus("sent");
  }

  return (
    <div className="mx-auto max-w-md px-5 py-20">
      <h1 className="text-3xl font-black text-ink">로그인 / 회원가입</h1>
      <p className="mt-3 text-ink-soft">
        이메일 주소만 입력하면 로그인 링크를 보내 드려요. 비밀번호는 필요 없고, 처음이면 자동으로 가입됩니다.
      </p>

      {status === "sent" ? (
        <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
          <p className="font-bold text-ink">📬 메일함을 확인해 주세요</p>
          <p className="mt-2 text-sm text-ink-soft">
            <strong>{email}</strong> 로 보낸 링크를 누르면 바로 연습 화면으로 이동해요. 메일이 안 보이면 스팸함도 확인해
            주세요. 링크는 이 브라우저에서 열어야 합니다.
          </p>
        </div>
      ) : (
        <form onSubmit={sendLink} className="mt-8 space-y-3">
          <label className="block text-sm font-medium text-ink" htmlFor="email">이메일</label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-ink/20 bg-white px-4 py-3 outline-none focus:border-coral"
          />
          <button
            type="submit"
            disabled={status === "sending"}
            className="w-full rounded-xl bg-coral py-3 font-bold text-white hover:bg-coral-dark disabled:opacity-60"
          >
            {status === "sending" ? "보내는 중…" : "로그인 링크 받기"}
          </button>
          {error && <p className="text-sm text-pressure">{error}</p>}
          <p className="pt-2 text-xs text-ink-soft">
            가입하면 <a href="/privacy" className="underline">개인정보 처리방침</a>에 동의하는 것으로 봅니다.
          </p>
        </form>
      )}
    </div>
  );
}
