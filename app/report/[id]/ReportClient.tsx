"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getSupabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";
import Spinner from "@/components/Spinner";

type Summary = {
  overall_score: number;
  summary: string;
  strength_titles: string[];
  improvement_titles: string[];
  created_at: string;
};
type Item = { title: string; detail: string };
type Details = {
  strengths: Item[];
  improvements: Item[];
  model_answers: { question: string; my_answer: string; better_answer: string }[];
  next_practice: { persona_id: string; reason: string };
};
type SessionInfo = { job_role: string; persona_id: string; persona: { name: string; avatar_emoji: string } | null };

const personaName: Record<string, string> = { kind: "친절한 한서윤", normal: "실무형 박정우", pressure: "압박형 최강혁" };

export default function ReportClient() {
  const { id } = useParams<{ id: string }>();
  const { user, loading } = useUser(true);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [details, setDetails] = useState<Details | null>(null);
  const [info, setInfo] = useState<SessionInfo | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    if (!user || !id) return;
    const supabase = getSupabase();
    (async () => {
      const [{ data: s }, { data: d }, { data: sess }] = await Promise.all([
        supabase.from("report_summaries").select("*").eq("session_id", id).maybeSingle(),
        supabase.from("report_details").select("*").eq("session_id", id).maybeSingle(), // 무료 회원은 서버가 비워서 보냄
        supabase.from("sessions").select("job_role, persona_id, persona:personas(name, avatar_emoji)").eq("id", id).maybeSingle(),
      ]);
      if (!s) {
        setState("missing");
        return;
      }
      setSummary(s as Summary);
      setDetails((d as Details) ?? null);
      setInfo(sess as unknown as SessionInfo);
      setState("ready");
    })();
  }, [user, id]);

  if (loading || !user || state === "loading") {
    return <div className="grid place-items-center py-24"><Spinner label="리포트를 불러오는 중…" /></div>;
  }
  if (state === "missing" || !summary) {
    return (
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <p className="font-bold text-ink">리포트가 아직 없어요.</p>
        <Link href={`/practice/${id}`} className="mt-4 inline-block underline">연습 화면으로 돌아가기</Link>
      </div>
    );
  }

  const locked = !details;

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <p className="text-sm text-ink-soft">
        {info?.persona?.avatar_emoji} {info?.persona?.name} 면접관 · {info?.job_role}
      </p>
      <h1 className="mt-1 text-3xl font-black text-ink">피드백 리포트</h1>

      <section className="mt-6 flex flex-col gap-6 rounded-2xl bg-white p-6 shadow-sm sm:flex-row sm:items-center">
        <div className="grid h-28 w-28 shrink-0 place-items-center rounded-full border-8 border-coral/80">
          <div className="text-center">
            <p className="text-3xl font-black text-ink">{summary.overall_score}</p>
            <p className="text-xs text-ink-soft">/ 100</p>
          </div>
        </div>
        <p className="leading-relaxed text-ink">{summary.summary}</p>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="font-bold text-kind">👍 잘한 점 3가지</h2>
          <ul className="mt-3 space-y-3">
            {(details?.strengths ?? summary.strength_titles.map((t) => ({ title: t, detail: "" }))).map((s, i) => (
              <li key={i}>
                <p className="font-medium text-ink">{s.title}</p>
                {s.detail && <p className="mt-1 text-sm text-ink-soft">{s.detail}</p>}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="font-bold text-coral-dark">🔧 고칠 점 3가지</h2>
          <ul className="mt-3 space-y-3">
            {(details?.improvements ?? summary.improvement_titles.map((t) => ({ title: t, detail: "" }))).map((s, i) => (
              <li key={i}>
                <p className="font-medium text-ink">{s.title}</p>
                {s.detail && <p className="mt-1 text-sm text-ink-soft">{s.detail}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {locked ? (
        <section className="mt-6 rounded-2xl border-2 border-dashed border-coral/60 bg-white p-6 text-center">
          <p className="text-2xl">🔒</p>
          <p className="mt-2 font-bold text-ink">자세한 설명 · &ldquo;이렇게 말했다면&rdquo; 모범 답변 · 다음 연습 추천</p>
          <p className="mt-1 text-sm text-ink-soft">전체 리포트는 유료 회원에게 열려요. 이번 연습의 상세 내용도 함께 보관돼 있어요.</p>
          <Link href="/pricing" className="mt-4 inline-block rounded-full bg-coral px-5 py-2 font-bold text-white">요금제 보기</Link>
        </section>
      ) : (
        <>
          <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
            <h2 className="font-bold text-ink">💬 이렇게 말했다면</h2>
            <div className="mt-4 space-y-5">
              {details.model_answers.map((m, i) => (
                <div key={i} className="border-l-4 border-sand pl-4">
                  <p className="text-sm font-bold text-ink">Q. {m.question}</p>
                  <p className="mt-2 text-sm text-ink-soft"><span className="font-medium">내 답변 요약 · </span>{m.my_answer}</p>
                  <p className="mt-2 rounded-lg bg-cream p-3 text-sm leading-relaxed text-ink">
                    <span className="font-bold text-kind">더 좋은 답변 · </span>{m.better_answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
          <section className="mt-6 rounded-2xl bg-ink p-6 text-cream">
            <h2 className="font-bold">🎯 다음 연습 추천: {personaName[details.next_practice.persona_id] ?? details.next_practice.persona_id} 면접관</h2>
            <p className="mt-2 text-sm text-cream/80">{details.next_practice.reason}</p>
          </section>
        </>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/practice" className="rounded-full bg-coral px-6 py-3 font-bold text-white hover:bg-coral-dark">다시 도전하기</Link>
        <Link href="/history" className="rounded-full border border-ink/20 px-6 py-3 text-ink hover:bg-sand">내 기록 보기</Link>
      </div>
      <p className="mt-6 text-xs text-ink-soft">이 리포트는 연습을 돕기 위한 AI 참고 자료이며, 실제 면접 결과를 예측하거나 보장하지 않습니다.</p>
    </div>
  );
}
