"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase";
import { callFunction } from "@/lib/api";
import { useUser } from "@/lib/useUser";
import type { ChatMessage, Persona } from "@/lib/types";
import Spinner from "@/components/Spinner";

const MAX_ANSWER = 1500;

type SessionRow = {
  id: string;
  job_role: string;
  status: "active" | "finished" | "stopped";
  question_count: number;
  persona: Pick<Persona, "name" | "avatar_emoji" | "role_title"> | null;
};

export default function InterviewClient() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useUser(true);
  const [session, setSession] = useState<SessionRow | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [answer, setAnswer] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user || !id) return;
    const supabase = getSupabase();
    (async () => {
      const { data: s } = await supabase
        .from("sessions")
        .select("id, job_role, status, question_count, persona:personas(name, avatar_emoji, role_title)")
        .eq("id", id)
        .maybeSingle();
      if (!s) {
        setNotFound(true);
        return;
      }
      setSession(s as unknown as SessionRow);
      if (s.status === "finished") router.replace(`/report/${id}`);
      if (s.question_count > 8) setDone(true);
      const { data: m } = await supabase
        .from("messages")
        .select("id, role, content")
        .eq("session_id", id)
        .order("id");
      setMessages((m as ChatMessage[]) ?? []);
    })();
  }, [user, id, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function send() {
    const text = answer.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    const result = await callFunction<{ messages: ChatMessage[]; done: boolean }>("chat", { sessionId: id, answer: text });
    setSending(false);
    if (!result.ok) {
      if (result.code === "INTERVIEW_DONE") setDone(true);
      setError(result.message);
      return;
    }
    setMessages((prev) => [...prev, ...result.data.messages]);
    setAnswer("");
    if (result.data.done) setDone(true);
  }

  async function finish(stop: boolean) {
    setFinishing(true);
    setError("");
    const result = await callFunction<{ ok: boolean; hasReport: boolean }>("finish-session", { sessionId: id, stop });
    if (!result.ok) {
      setFinishing(false);
      setError(result.message);
      return;
    }
    router.push(result.data.hasReport ? `/report/${id}` : "/history");
  }

  async function report(messageId: number) {
    const reason = window.prompt("어떤 점이 불편했나요? (선택)") ?? "";
    const { error } = await getSupabase().from("message_reports").insert({ message_id: messageId, reason: reason.slice(0, 500) });
    setError(error ? "신고를 접수하지 못했어요." : "신고가 접수됐어요. 확인 후 개선하겠습니다.");
  }

  if (loading || !user) return <div className="grid place-items-center py-24"><Spinner /></div>;
  if (notFound) {
    return (
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <p className="font-bold text-ink">연습 기록을 찾을 수 없어요.</p>
        <Link href="/practice" className="mt-4 inline-block underline">새 연습 시작하기</Link>
      </div>
    );
  }
  if (!session) return <div className="grid place-items-center py-24"><Spinner label="면접실을 준비하는 중…" /></div>;

  const answered = messages.filter((m) => m.role === "candidate").length;
  const closed = session.status !== "active";

  return (
    <div className="mx-auto flex max-w-3xl flex-col px-5 py-6" style={{ minHeight: "calc(100vh - 140px)" }}>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="text-3xl">{session.persona?.avatar_emoji}</span>
          <div>
            <p className="font-bold text-ink">{session.persona?.name} 면접관</p>
            <p className="text-xs text-ink-soft">{session.job_role} · 답변 {answered}개</p>
          </div>
        </div>
        {!closed && (
          <button
            onClick={() => finish(true)}
            disabled={finishing}
            className="rounded-full border border-ink/20 px-3 py-1 text-sm text-ink-soft hover:bg-sand"
            title="리포트 없이 지금 바로 그만둡니다"
          >
            멈추기
          </button>
        )}
      </div>

      <div className="flex-1 space-y-4 py-6">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === "candidate" ? "justify-end" : "justify-start"}`}>
            <div className="max-w-[85%]">
              <div
                className={`whitespace-pre-wrap rounded-2xl px-4 py-3 leading-relaxed ${
                  m.role === "candidate" ? "bg-ink text-cream rounded-br-sm" : "bg-white text-ink shadow-sm rounded-bl-sm"
                }`}
              >
                {m.content}
              </div>
              {m.role === "interviewer" && (
                <button onClick={() => report(m.id)} className="mt-1 text-[11px] text-ink-soft/70 hover:text-pressure">
                  부적절한 답변 신고
                </button>
              )}
            </div>
          </div>
        ))}
        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl bg-white px-4 py-3 shadow-sm"><Spinner label="면접관이 생각하는 중…" /></div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {error && <p className="mb-2 text-sm text-pressure">{error}</p>}

      {closed ? (
        <div className="rounded-2xl bg-white p-5 text-center shadow-sm">
          <p className="text-ink">이 연습은 종료됐어요.</p>
          <Link href="/practice" className="mt-3 inline-block rounded-full bg-coral px-5 py-2 font-bold text-white">새로 연습하기</Link>
        </div>
      ) : done ? (
        <div className="rounded-2xl bg-white p-5 text-center shadow-sm">
          <p className="font-bold text-ink">면접이 끝났어요. 수고하셨습니다!</p>
          <button
            onClick={() => finish(false)}
            disabled={finishing}
            className="mt-3 rounded-full bg-coral px-6 py-3 font-bold text-white hover:bg-coral-dark disabled:opacity-60"
          >
            {finishing ? "리포트를 쓰는 중… (30초 정도 걸려요)" : "피드백 리포트 받기"}
          </button>
        </div>
      ) : (
        <div className="sticky bottom-4 rounded-2xl bg-white p-3 shadow-md">
          <textarea
            value={answer}
            onChange={(e) => setAnswer(e.target.value.slice(0, MAX_ANSWER))}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
            }}
            rows={3}
            placeholder="실제 면접처럼 답변을 써 보세요. (Ctrl/⌘ + Enter 로 보내기)"
            className="w-full resize-none rounded-xl px-3 py-2 outline-none"
            disabled={sending || finishing}
          />
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-xs text-ink-soft">{answer.length}/{MAX_ANSWER}</span>
            <div className="flex gap-2">
              {answered > 0 && (
                <button
                  onClick={() => finish(false)}
                  disabled={sending || finishing}
                  className="rounded-full border border-ink/20 px-4 py-2 text-sm text-ink hover:bg-sand disabled:opacity-50"
                >
                  {finishing ? "리포트 쓰는 중…" : "여기까지 하고 리포트 받기"}
                </button>
              )}
              <button
                onClick={send}
                disabled={sending || finishing || !answer.trim()}
                className="rounded-full bg-coral px-5 py-2 text-sm font-bold text-white hover:bg-coral-dark disabled:opacity-50"
              >
                답변 보내기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
