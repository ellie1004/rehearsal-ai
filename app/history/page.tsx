"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";
import { useUser } from "@/lib/useUser";
import Spinner from "@/components/Spinner";

type Row = {
  id: string;
  job_role: string;
  status: "active" | "finished" | "stopped";
  created_at: string;
  persona: { name: string; avatar_emoji: string } | null;
  report: { overall_score: number } | null;
};

const statusLabel = { active: "진행 중", finished: "리포트 완료", stopped: "중간에 멈춤" };

export default function HistoryPage() {
  const { user, loading } = useUser(true);
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    if (!user) return;
    getSupabase()
      .from("sessions")
      .select("id, job_role, status, created_at, persona:personas(name, avatar_emoji), report:report_summaries(overall_score)")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => setRows((data as unknown as Row[]) ?? []));
  }, [user]);

  if (loading || !user || rows === null) return <div className="grid place-items-center py-24"><Spinner /></div>;

  return (
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="text-3xl font-black text-ink">내 연습 기록</h1>
      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-8 text-center shadow-sm">
          <p className="text-ink-soft">아직 연습 기록이 없어요.</p>
          <Link href="/practice" className="mt-4 inline-block rounded-full bg-coral px-5 py-2 font-bold text-white">첫 연습 시작하기</Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {rows.map((r) => {
            const href = r.status === "finished" ? `/report/${r.id}` : `/practice/${r.id}`;
            return (
              <li key={r.id}>
                <Link href={href} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm hover:shadow-md">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{r.persona?.avatar_emoji}</span>
                    <div>
                      <p className="font-medium text-ink">{r.persona?.name} · {r.job_role}</p>
                      <p className="text-xs text-ink-soft">
                        {new Date(r.created_at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })} · {statusLabel[r.status]}
                      </p>
                    </div>
                  </div>
                  {r.report && <span className="text-xl font-black text-coral">{r.report.overall_score}점</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
