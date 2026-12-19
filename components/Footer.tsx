import Link from "next/link";

export default function Footer() {
  return (
    <footer className="border-t border-sand py-8 text-xs text-ink-soft">
      <div className="mx-auto flex max-w-5xl flex-col gap-2 px-5 sm:flex-row sm:justify-between">
        <p>
          리허설 AI는 면접 <strong>연습 도구</strong>입니다. 실제 기업의 면접과 같거나 합격을 보장하지 않습니다.
        </p>
        <div className="flex gap-4">
          <Link href="/privacy" className="hover:text-ink">개인정보 처리방침</Link>
          <Link href="/pricing" className="hover:text-ink">요금제</Link>
        </div>
      </div>
    </footer>
  );
}
