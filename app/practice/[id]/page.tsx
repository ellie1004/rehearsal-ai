import { Suspense } from "react";
import Spinner from "@/components/Spinner";
import InterviewClient from "./InterviewClient";

// 주소의 [id] 값은 접속할 때 정해지므로, 그동안 로딩 표시를 보여 줍니다.
export default function Page() {
  return (
    <Suspense fallback={<div className="grid place-items-center py-24"><Spinner label="면접실을 준비하는 중…" /></div>}>
      <InterviewClient />
    </Suspense>
  );
}
