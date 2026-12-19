# 리허설 AI (1단계 MVP)

가상 면접관 3명(친절·보통·압박)과 **텍스트로 면접을 연습**하고, 끝나면 **피드백 리포트**를 받는 웹서비스입니다.

- 화면: Next.js 16 (Vercel에 올릴 예정)
- 로그인·기록·사용 한도: Supabase
- AI 면접관·리포트: Claude API — **Supabase Edge Function(서버)에서만 호출**, 키는 Supabase 비밀 금고에만 보관
- 무료 회원 **월 2회** 제한을 **서버(데이터베이스)에서** 검사
- 결제는 자리만 마련(`lib/payments/toss.ts`, `subscriptions` 표, 요금제 화면)

---

## 폴더 구조 한눈에 보기

```
app/                        화면(페이지)
  page.tsx                  첫 화면(서비스 소개)
  login/                    이메일 로그인 링크 받기
  auth/callback/            메일 링크를 누르면 로그인 마무리
  practice/                 면접관 고르기 + 이번 달 사용 횟수
  practice/[id]/            채팅 면접 (멈추기, 신고 버튼 포함)
  report/[id]/              피드백 리포트 (무료: 요약 / 유료: 전체)
  history/                  내 연습 기록
  pricing/                  요금제 (결제 버튼은 "준비 중")
  privacy/                  개인정보 처리방침 초안
  icon.png, apple-icon.png, favicon.ico     파비콘
  opengraph-image.png, twitter-image.png    카톡·SNS 공유 미리보기 이미지
components/                 머리말·꼬리말·로딩 표시
lib/                        Supabase 연결, 서버 기능 호출, 결제 자리
supabase/
  migrations/…_init.sql     표 설계도 + 보안 규칙 + 사용 한도 검사
  seed.sql                  면접관 3명 성격 카드
  functions/
    start-session/          ① 월 한도 검사 ② 첫 질문 만들기
    chat/                   대화 한 턴 (질문 8개 안팎 후 자동 마무리)
    finish-session/         피드백 리포트 만들기 / 멈추기
    _shared/                Claude 호출(유일한 곳), 공통 안전 규칙
```

---

## 처음 한 번 설치하기 (따라 하기)

### 1. Supabase 프로젝트 만들기
1. https://supabase.com/dashboard 에서 **New project** (지역은 Seoul 추천)
2. 왼쪽 메뉴 **SQL Editor** → `supabase/migrations/20261219000000_init.sql` 내용을 통째로 붙여 넣고 **Run**
3. 이어서 `supabase/seed.sql` 내용을 붙여 넣고 **Run** (면접관 3명이 들어갑니다)

### 2. 로그인 주소 등록
**Authentication → URL Configuration**
- Site URL: 실제 사이트 주소 (처음엔 `http://localhost:3000`)
- Redirect URLs 에 추가: `http://localhost:3000/auth/callback`, 배포 후 `https://내도메인/auth/callback`

### 3. Claude API 키 넣기 (서버 비밀 금고)
**Edge Functions → Secrets** 에서
- `ANTHROPIC_API_KEY` = Claude Console(https://platform.claude.com)에서 만든 키
- (선택) `CLAUDE_MODEL` = 기본값은 `claude-opus-5-5`. 비용을 줄이려면 `claude-sonnet-5-5`

> 키를 `.env.local`이나 코드에 넣지 마세요. 브라우저에서는 절대 보이지 않아야 합니다.

### 4. 서버 기능(Edge Function) 올리기
터미널에서 프로젝트 폴더로 이동한 뒤:
```bash
npx supabase login
npx supabase link --project-ref <프로젝트ID>        # 대시보드 주소 /project/ 뒤의 글자
npx supabase functions deploy start-session chat finish-session
```

### 5. 내 컴퓨터에서 실행해 보기
```bash
cp .env.example .env.local   # 그리고 값 채우기 (Project Settings → API Keys)
npm install
npm run dev                  # http://localhost:3000
```

### 6. Vercel에 배포
Vercel에서 이 저장소를 Import → Environment Variables 에 `.env.example`의 세 값 입력 → Deploy.
배포 주소를 2번(로그인 주소)에도 추가합니다.

---

## 운영 팁

**유료 기능 시험하기 (결제 연동 전)**
Table Editor → `profiles` → 내 줄의 `plan`을 `basic`으로 바꾸면 월 30회 + 전체 리포트가 열립니다.

**한도 숫자 바꾸기**
SQL 함수 `plan_monthly_limit`의 숫자(free 2 / basic 30 / pro 100)만 고치면 됩니다.

**새 면접관 추가하기**
`supabase/seed.sql`의 한 덩어리를 복사해 `id`와 내용을 바꾸고 SQL Editor에서 실행하면, 화면에 바로 나타납니다.
`system_prompt`(성격 카드)는 서버만 읽을 수 있어 사용자에게 보이지 않습니다.

**1회 연습당 AI 비용 재기** (기획서 "출시 전 실측")
SQL Editor에서:
```sql
select count(*) as 연습수,
       round(avg(input_tokens))  as 평균_입력토큰,
       round(avg(output_tokens)) as 평균_출력토큰,
       -- Claude Opus 5.5 기준: 입력 $4 / 출력 $20 (100만 토큰당)
       round(avg(input_tokens) * 4 / 1e6 + avg(output_tokens) * 20 / 1e6, 4) as 평균_달러
from sessions where status = 'finished';
```

**부적절한 답변 신고 보기**: Table Editor → `message_reports`

---

## 보안 설계 요약
- 연습 만들기·대화 저장·리포트 저장은 **서버만** 할 수 있습니다(브라우저 쓰기 권한 회수).
- 모든 표에 행 단위 보안(RLS): 본인 기록만 보입니다.
- 상세 리포트는 데이터베이스가 **유료 요금제일 때만** 내보냅니다.
- 월 한도는 데이터베이스 함수 안에서 잠금을 걸고 세기 때문에, 화면을 조작하거나 버튼을 동시에 눌러도 뚫리지 않습니다.
- 첫 질문을 만들다 AI 오류가 나면 그 시도는 횟수에서 빠집니다.
- 드물게 모델이 답을 거절하면 서버가 대체 모델로 자동 재시도합니다(Claude API의 `fallbacks: "default"`).

## 참고 자료
- Supabase Edge Functions 비밀값: https://supabase.com/docs/guides/functions/secrets
- Supabase 행 단위 보안(RLS): https://supabase.com/docs/guides/database/postgres/row-level-security
- Next.js 메타데이터·OG 이미지: https://nextjs.org/docs/app/api-reference/file-conventions/metadata
- 토스페이먼츠 자동결제(빌링): https://docs.tosspayments.com/guides/v2/billing
- Hattie, J., & Timperley, H. (2007). The power of feedback. *Review of Educational Research, 77*(1), 81–112. — 리포트 구조(잘한 점·고칠 점·다음 단계)의 근거
