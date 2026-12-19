import type { Metadata } from "next";

export const metadata: Metadata = { title: "개인정보 처리방침" };

// 초안입니다. 출시 전에 반드시 전문가(변호사 등) 검토를 받아 주세요.
export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-12 text-ink">
      <h1 className="text-3xl font-black">개인정보 처리방침 (초안)</h1>
      <p className="mt-2 rounded-lg bg-sand px-3 py-2 text-sm">⚠️ 출시 전 전문가 검토가 필요한 초안입니다.</p>
      <div className="mt-6 space-y-6 text-sm leading-relaxed text-ink-soft">
        <section>
          <h2 className="font-bold text-ink">1. 수집하는 정보</h2>
          <p>로그인용 이메일 주소, 연습 중 입력한 지원 직무와 답변 내용, 피드백 리포트, 이용 횟수.</p>
        </section>
        <section>
          <h2 className="font-bold text-ink">2. 이용 목적</h2>
          <p>면접 연습 대화와 피드백 리포트 제공, 요금제별 이용 한도 관리, 서비스 개선.</p>
        </section>
        <section>
          <h2 className="font-bold text-ink">3. 처리 위탁</h2>
          <p>
            데이터 보관과 로그인: Supabase / AI 대화·리포트 생성: Anthropic(Claude API). 답변 내용은 AI 응답을 만들기
            위해 전송됩니다.
          </p>
        </section>
        <section>
          <h2 className="font-bold text-ink">4. 입력하지 말아야 할 정보</h2>
          <p>실명, 연락처, 주민등록번호, 건강 정보 등 민감한 개인정보와 다른 사람의 정보는 입력하지 마세요.</p>
        </section>
        <section>
          <h2 className="font-bold text-ink">5. 보관과 삭제</h2>
          <p>회원 탈퇴를 요청하면 연습 기록과 리포트를 함께 삭제합니다. 보관 기간은 출시 전 확정합니다.</p>
        </section>
      </div>
    </div>
  );
}
