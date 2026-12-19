// =====================================================================
// 결제 자리 (아직 연동하지 않음)
// 2단계에서 토스페이먼츠 정기결제(빌링)를 붙일 때 이 파일을 채웁니다.
//
// 연동 순서(예정)
//  1. 토스페이먼츠 가맹점 가입 → 클라이언트 키 / 시크릿 키 발급
//  2. 화면: 결제위젯으로 카드 등록 → 빌링키 발급 요청
//  3. 서버(Edge Function "billing"): 시크릿 키로 빌링키 발급·매달 자동 결제 승인
//  4. 결제가 성공하면 subscriptions 표에 기록하고 profiles.plan 을 'basic' 또는 'pro' 로 변경
//  5. 해지·환불도 화면에서 스스로 처리 (기획서 "자동 결제" 원칙)
//
// 참고: https://docs.tosspayments.com/guides/v2/billing
// 시크릿 키는 절대 이 파일(브라우저 코드)에 넣지 않고 Supabase 비밀 금고에만 넣습니다.
// =====================================================================

export type PlanId = "basic" | "pro" | "season";

export const PAYMENTS_ENABLED = false;

export async function startCheckout(plan: PlanId): Promise<never> {
  throw new Error(`결제는 아직 준비 중입니다. (선택한 요금제: ${plan})`);
}
