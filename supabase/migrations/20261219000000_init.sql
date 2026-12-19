-- =====================================================================
-- 리허설 AI 1단계 MVP: 데이터베이스 설계도
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여 넣고 Run 하면 됩니다.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) 회원 정보 (요금제 칸 포함: 결제 자리)
-- ---------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'basic', 'pro')),
  created_at timestamptz not null default now()
);

-- 가입하면 회원 정보 한 줄을 자동으로 만듭니다.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 요금제별 월 연습 한도. 숫자를 바꾸려면 여기만 고치면 됩니다.
create function public.plan_monthly_limit(p_plan text)
returns integer
language sql
immutable
set search_path = ''
as $$
  select case p_plan
    when 'free'  then 2
    when 'basic' then 30
    when 'pro'   then 100   -- 프로도 "공정 사용 한도"를 둡니다
    else 0
  end;
$$;

-- ---------------------------------------------------------------------
-- 2) 면접관 페르소나 (system_prompt 는 서버만 읽을 수 있음)
-- ---------------------------------------------------------------------
create table public.personas (
  id text primary key,
  name text not null,
  role_title text not null,
  difficulty smallint not null check (difficulty between 1 and 3),
  tagline text not null,
  description text not null,
  avatar_emoji text not null default '🙂',
  sort_order integer not null default 0,
  is_active boolean not null default true,
  system_prompt text not null
);

-- ---------------------------------------------------------------------
-- 3) 연습 기록
-- ---------------------------------------------------------------------
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  persona_id text not null references public.personas (id),
  job_role text not null check (char_length(job_role) between 1 and 100),
  status text not null default 'active' check (status in ('active', 'finished', 'stopped')),
  question_count integer not null default 0,
  input_tokens integer not null default 0,   -- 1회당 AI 비용 측정용
  output_tokens integer not null default 0,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
create index sessions_user_created_idx on public.sessions (user_id, created_at desc);

create table public.messages (
  id bigint generated always as identity primary key,
  session_id uuid not null references public.sessions (id) on delete cascade,
  role text not null check (role in ('interviewer', 'candidate')),
  content text not null,
  created_at timestamptz not null default now()
);
create index messages_session_idx on public.messages (session_id, id);

-- ---------------------------------------------------------------------
-- 4) 피드백 리포트: 요약(모두) / 상세(유료 회원만)
-- ---------------------------------------------------------------------
create table public.report_summaries (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  overall_score integer not null check (overall_score between 0 and 100),
  summary text not null,
  strength_titles text[] not null,
  improvement_titles text[] not null,
  created_at timestamptz not null default now()
);

create table public.report_details (
  session_id uuid primary key references public.sessions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  strengths jsonb not null,        -- [{title, detail}]
  improvements jsonb not null,     -- [{title, detail}]
  model_answers jsonb not null,    -- [{question, my_answer, better_answer}]
  next_practice jsonb not null,    -- {persona_id, reason}
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 5) 결제 자리 (토스페이먼츠 연동 전까지 비워 둠)
-- ---------------------------------------------------------------------
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  plan text not null check (plan in ('basic', 'pro', 'season')),
  status text not null check (status in ('active', 'canceled', 'past_due')),
  provider text not null default 'tosspayments',
  provider_customer_key text,
  provider_billing_key text,
  current_period_end timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 6) 부적절한 답변 신고
-- ---------------------------------------------------------------------
create table public.message_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  message_id bigint not null references public.messages (id) on delete cascade,
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

-- =====================================================================
-- 보안: 행 단위 보안(RLS). "본인 것만 보기"가 기본입니다.
-- 연습 만들기·대화 저장·리포트 저장은 서버(Edge Function)만 할 수 있습니다.
-- =====================================================================
alter table public.profiles         enable row level security;
alter table public.personas         enable row level security;
alter table public.sessions         enable row level security;
alter table public.messages         enable row level security;
alter table public.report_summaries enable row level security;
alter table public.report_details   enable row level security;
alter table public.subscriptions    enable row level security;
alter table public.message_reports  enable row level security;

create policy "본인 회원정보 보기" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

create policy "활성 페르소나 보기" on public.personas
  for select to anon, authenticated using (is_active);

create policy "본인 연습 보기" on public.sessions
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "본인 대화 보기" on public.messages
  for select to authenticated using (
    exists (
      select 1 from public.sessions s
      where s.id = session_id and s.user_id = (select auth.uid())
    )
  );

create policy "본인 리포트 요약 보기" on public.report_summaries
  for select to authenticated using ((select auth.uid()) = user_id);

-- 상세 리포트는 본인 + 유료 요금제일 때만 (서버에서 잠금)
create policy "유료 회원만 상세 리포트 보기" on public.report_details
  for select to authenticated using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.plan <> 'free'
    )
  );

create policy "본인 구독 보기" on public.subscriptions
  for select to authenticated using ((select auth.uid()) = user_id);

create policy "본인 대화 신고하기" on public.message_reports
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.messages m
      join public.sessions s on s.id = m.session_id
      where m.id = message_id and s.user_id = (select auth.uid())
    )
  );

-- 페르소나의 비밀 프롬프트(system_prompt)는 화면에서 읽을 수 없게 칸 단위로 막습니다.
revoke select on public.personas from anon, authenticated;
grant select (id, name, role_title, difficulty, tagline, description, avatar_emoji, sort_order, is_active)
  on public.personas to anon, authenticated;

-- 화면(브라우저)에서는 읽기만. 쓰기 권한을 모두 회수합니다.
revoke insert, update, delete on public.profiles, public.personas, public.sessions,
  public.messages, public.report_summaries, public.report_details, public.subscriptions
  from anon, authenticated;
revoke insert, update, delete on public.message_reports from anon;
grant insert (message_id, reason) on public.message_reports to authenticated;

-- =====================================================================
-- 사용 한도 검사 (서버 전용)
-- 이번 달(한국 시간) 연습 횟수를 세고, 한도 안이면 연습을 하나 만듭니다.
-- 같은 사람이 동시에 두 번 눌러도 한 번씩 차례로 세도록 잠금을 겁니다.
-- =====================================================================
create function public.start_practice_session(p_user_id uuid, p_persona_id text, p_job_role text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_used integer;
  v_limit integer;
  v_month_start timestamptz;
  v_session_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text, 0));

  select plan into v_plan from public.profiles where id = p_user_id;
  if v_plan is null then
    raise exception 'NO_PROFILE';
  end if;

  if not exists (select 1 from public.personas where id = p_persona_id and is_active) then
    raise exception 'PERSONA_NOT_FOUND';
  end if;

  v_month_start := date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
  select count(*) into v_used
    from public.sessions
    where user_id = p_user_id and created_at >= v_month_start;

  v_limit := public.plan_monthly_limit(v_plan);
  if v_used >= v_limit then
    raise exception 'LIMIT_REACHED';
  end if;

  insert into public.sessions (user_id, persona_id, job_role)
    values (p_user_id, p_persona_id, p_job_role)
    returning id into v_session_id;

  return v_session_id;
end;
$$;

revoke execute on function public.start_practice_session(uuid, text, text) from public, anon, authenticated;
grant execute on function public.start_practice_session(uuid, text, text) to service_role;

-- 화면에 "이번 달 n/2회" 를 보여 주기 위한 읽기 전용 함수 (본인 것만)
create function public.get_my_usage()
returns table (plan text, used integer, monthly_limit integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.plan,
    (select count(*)::integer from public.sessions s
      where s.user_id = p.id
        and s.created_at >= date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul'),
    public.plan_monthly_limit(p.plan)
  from public.profiles p
  where p.id = (select auth.uid());
$$;

revoke execute on function public.get_my_usage() from public, anon;
grant execute on function public.get_my_usage() to authenticated;

-- 서버가 토큰 사용량을 누적할 때 쓰는 함수
create function public.add_session_usage(p_session_id uuid, p_input integer, p_output integer, p_question_delta integer)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.sessions
     set input_tokens = input_tokens + p_input,
         output_tokens = output_tokens + p_output,
         question_count = question_count + p_question_delta
   where id = p_session_id;
$$;

revoke execute on function public.add_session_usage(uuid, integer, integer, integer) from public, anon, authenticated;
grant execute on function public.add_session_usage(uuid, integer, integer, integer) to service_role;
