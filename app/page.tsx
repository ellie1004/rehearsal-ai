import Link from "next/link";

const steps = [
  { n: "1", title: "면접관 고르기", text: "친절 → 보통 → 압박, 세 단계 중 지금 내 수준에 맞는 상대를 고릅니다." },
  { n: "2", title: "채팅으로 면접", text: "지원 직무를 알려 주면 면접관이 질문 8개 안팎으로 꼬리 질문까지 이어 갑니다." },
  { n: "3", title: "피드백 리포트", text: "강점 3개, 고칠 점 3개, \"이렇게 말했다면\" 모범 답변과 다음 연습 추천을 받습니다." },
];

const personas = [
  { emoji: "😊", level: "친절", color: "bg-kind", name: "한서윤 · 인사팀 파트장형", text: "긴장을 풀어 주며 기본 질문 위주로 묻습니다." },
  { emoji: "🧐", level: "보통", color: "bg-normal", name: "박정우 · 실무 팀장형", text: "\"구체적으로요?\" 근거를 끝까지 묻습니다." },
  { emoji: "😐", level: "압박", color: "bg-pressure", name: "최강혁 · 전략직 임원형", text: "논리의 빈틈을 파고들지만 선은 넘지 않습니다." },
];

export default function Home() {
  return (
    <div className="mx-auto max-w-5xl px-5">
      <section className="py-16 sm:py-24">
        <p className="mb-4 inline-block rounded-full bg-sand px-3 py-1 text-xs font-medium text-ink-soft">
          AI 가상 면접관 연습실
        </p>
        <h1 className="text-4xl font-black leading-tight text-ink sm:text-6xl">
          떨리는 면접,
          <br />
          실전 전에 <span className="text-coral">열 번</span> 먼저.
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ink-soft">
          사람을 섭외하지 않아도, 부끄럽지 않게, 새벽 2시에도. 성격이 다른 세 명의 가상 면접관과 연습하고 바로 피드백을
          받아 보세요.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/practice" className="rounded-full bg-coral px-6 py-3 font-bold text-white shadow-sm hover:bg-coral-dark">
            무료로 연습 시작하기
          </Link>
          <Link href="/pricing" className="rounded-full border border-ink/20 px-6 py-3 font-medium text-ink hover:bg-sand">
            요금제 보기
          </Link>
        </div>
        <p className="mt-3 text-sm text-ink-soft">무료 회원은 한 달에 2번 연습할 수 있어요.</p>
      </section>

      <section className="grid gap-4 pb-16 sm:grid-cols-3">
        {steps.map((s) => (
          <div key={s.n} className="rounded-2xl bg-white p-6 shadow-sm">
            <div className="mb-3 grid h-9 w-9 place-items-center rounded-full bg-ink font-black text-cream">{s.n}</div>
            <h2 className="font-bold text-ink">{s.title}</h2>
            <p className="mt-2 text-sm text-ink-soft">{s.text}</p>
          </div>
        ))}
      </section>

      <section className="pb-24">
        <h2 className="mb-6 text-2xl font-black text-ink">오늘의 면접관</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {personas.map((p) => (
            <div key={p.name} className="rounded-2xl border border-sand bg-white p-6">
              <div className="flex items-center justify-between">
                <span className="text-4xl">{p.emoji}</span>
                <span className={`rounded-full px-3 py-1 text-xs font-bold text-white ${p.color}`}>{p.level}</span>
              </div>
              <p className="mt-4 font-bold text-ink">{p.name}</p>
              <p className="mt-1 text-sm text-ink-soft">{p.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
