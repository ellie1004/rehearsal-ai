"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { callFunction } from "@/lib/api";
import { useUser } from "@/lib/useUser";
import { DIFFICULTY_LABEL, PLAN_LABEL, type ChatMessage, type Persona, type Usage } from "@/lib/types";
import Spinner from "@/components/Spinner";

const levelColor: Record<number, string> = { 1: "bg-kind", 2: "bg-normal", 3: "bg-pressure" };

export default function PracticePage() {
  const { user, loading } = useUser(true);
  const router = useRouter();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [selected, setSelected] = useState<string>("kind");
  const [jobRole, setJobRole] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [limitReached, setLimitReached] = useState(false);

  useEffect(() => {
    if (!user) return;
    const supabase = getSupabase();
    supabase
      .from("personas")
      .select("id, name, role_title, difficulty, tagline, description, avatar_emoji, sort_order")
      .order("sort_order")
      .then(({ data }) => setPersonas((data as Persona[]) ?? []));
    supabase.rpc("get_my_usage").then(({ data }) => {
      const row = Array.isArray(data) ? data[0] : null;
      if (row) setUsage(row as Usage);
    });
  }, [user]);

  async function start() {
    setError("");
    if (!jobRole.trim()) {
      setError("지원 직무를 한 줄로 적어 주세요. 예: IT 기업 마케팅 직무 2차 면접");
      return;
    }
    setStarting(true);
    const result = await callFunction<{ sessionId: string; message: ChatMessage }>("start-session", {
      personaId: selected,
      jobRole: jobRole.trim(),
    });
    if (result.ok) {
      router.push(`/practice/${result.data.sessionId}`);
      return;
    }
    setStarting(false);
    if (result.code === "LIMIT_REACHED") setLimitReached(true);
    else setError(result.message);
  }

  if (loading || !user) return <div className="grid place-items-center py-24"><Spinner /></div>;

  const remaining = usage ? Math.max(0, usage.monthly_limit - usage.used) : null;
  const chosen = personas.find((p) => p.id === selected);

  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black text-ink">누구와 연습할까요?</h1>
          <p className="mt-2 text-ink-soft">처음이라면 &lsquo;친절&rsquo;부터, 실전이 가까우면 &lsquo;압박&rsquo;으로 올려 보세요.</p>
        </div>
        {usage && (
          <div className="rounded-xl bg-white px-4 py-2 text-sm shadow-sm">
            <span className="text-ink-soft">{PLAN_LABEL[usage.plan]} 회원 · 이번 달 </span>
            <strong className="text-ink">{usage.used}/{usage.monthly_limit}회</strong>
            <span className="text-ink-soft"> 사용</span>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {personas.map((p) => (
          <button
            key={p.id}
            onClick={() => setSelected(p.id)}
            className={`rounded-2xl border-2 bg-white p-6 text-left transition ${
              selected === p.id ? "border-coral shadow-md" : "border-transparent shadow-sm hover:border-sand"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-4xl">{p.avatar_emoji}</span>
              <span className={`rounded-full px-3 py-1 text-xs font-bold text-white ${levelColor[p.difficulty]}`}>
                {DIFFICULTY_LABEL[p.difficulty]}
              </span>
            </div>
            <p className="mt-4 text-lg font-bold text-ink">{p.name}</p>
            <p className="text-xs text-ink-soft">{p.role_title}</p>
            <p className="mt-3 text-sm font-medium text-ink">{p.tagline}</p>
            <p className="mt-1 text-sm text-ink-soft">{p.description}</p>
          </button>
        ))}
      </div>

      <div className="mt-8 rounded-2xl bg-white p-6 shadow-sm">
        <label htmlFor="job" className="block font-bold text-ink">어떤 면접을 준비하나요?</label>
        <p className="mt-1 text-sm text-ink-soft">
          회사 이름 대신 업종과 직무로 적어 주세요. 실명, 연락처 같은 개인정보는 적지 마세요.
        </p>
        <input
          id="job"
          value={jobRole}
          maxLength={100}
          onChange={(e) => setJobRole(e.target.value)}
          placeholder="예: IT 기업 마케팅 직무 2차 면접"
          className="mt-3 w-full rounded-xl border border-ink/20 px-4 py-3 outline-none focus:border-coral"
        />
        {chosen?.difficulty === 3 && (
          <p className="mt-3 rounded-lg bg-pressure/10 px-3 py-2 text-sm text-pressure">
            압박 면접관은 날카롭게 반박해요. 힘들면 언제든 &lsquo;멈추기&rsquo;를 누르면 됩니다.
          </p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <button
            onClick={start}
            disabled={starting || remaining === 0}
            className="rounded-full bg-coral px-6 py-3 font-bold text-white hover:bg-coral-dark disabled:opacity-50"
          >
            {starting ? "면접관이 들어오는 중…" : "면접 시작하기"}
          </button>
          {remaining !== null && <span className="text-sm text-ink-soft">이번 달 남은 연습: {remaining}회</span>}
        </div>
        {error && <p className="mt-3 text-sm text-pressure">{error}</p>}
      </div>

      {(limitReached || remaining === 0) && (
        <div className="mt-6 rounded-2xl border-2 border-coral bg-white p-6">
          <p className="font-bold text-ink">이번 달 무료 연습 2회를 모두 사용했어요.</p>
          <p className="mt-1 text-sm text-ink-soft">
            다음 달 1일(한국 시간)에 다시 채워져요. 더 연습하고 싶다면 유료 요금제를 확인해 보세요.
          </p>
          <Link href="/pricing" className="mt-4 inline-block rounded-full bg-ink px-5 py-2 text-sm text-cream">
            요금제 보기
          </Link>
        </div>
      )}
    </div>
  );
}
