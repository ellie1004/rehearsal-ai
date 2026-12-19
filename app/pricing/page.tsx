import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "요금제" };

// 가격은 기획서의 "출시 전 검증할 가정치"입니다. 결제 연동 전까지 버튼은 "준비 중"으로 둡니다.
const plans = [
  { id: "free", name: "무료 체험", price: "0원", period: "", items: ["월 2회 텍스트 연습", "요약 리포트(점수·총평·강점/고칠 점 제목)"], cta: "지금 쓰는 중" },
  { id: "basic", name: "베이직", price: "9,900원", period: "/ 월", items: ["월 30회 텍스트 연습", "전체 리포트 + 모범 답변", "다음 연습 추천"], cta: "준비 중", highlight: true },
  { id: "pro", name: "프로", price: "19,900원", period: "/ 월", items: ["베이직의 모든 기능", "자기소개서 맞춤 질문 (예정)", "음성 연습 · 성장 대시보드 (2단계)"], cta: "준비 중" },
  { id: "season", name: "시즌권", price: "39,000원", period: "/ 3개월", items: ["프로 3개월", "공채 시즌에 한 번 결제"], cta: "준비 중" },
];

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-5xl px-5 py-12">
      <h1 className="text-3xl font-black text-ink">요금제</h1>
      <p className="mt-2 text-ink-soft">유료 요금제는 곧 열려요. 지금은 무료로 월 2회 연습할 수 있습니다.</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {plans.map((p) => (
          <div key={p.id} className={`flex flex-col rounded-2xl bg-white p-6 shadow-sm ${p.highlight ? "ring-2 ring-coral" : ""}`}>
            <p className="font-bold text-ink">{p.name}</p>
            <p className="mt-3">
              <span className="text-2xl font-black text-ink">{p.price}</span>
              <span className="text-sm text-ink-soft"> {p.period}</span>
            </p>
            <ul className="mt-4 flex-1 space-y-2 text-sm text-ink-soft">
              {p.items.map((i) => <li key={i}>✓ {i}</li>)}
            </ul>
            {/* 결제 자리: lib/payments/toss.ts 의 startCheckout() 을 연결할 버튼 */}
            <button disabled className="mt-6 cursor-not-allowed rounded-full bg-sand py-2 text-sm font-medium text-ink-soft">
              {p.cta}
            </button>
          </div>
        ))}
      </div>
      <p className="mt-8 text-sm text-ink-soft">
        기관(대학 취업센터·교대·사범대·영업 조직) 단체 이용은 별도로 문의해 주세요. <Link href="/" className="underline">처음으로</Link>
      </p>
    </div>
  );
}
