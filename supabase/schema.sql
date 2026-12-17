-- StrateGia by Gia — Supabase Free-Tier Schema with Strict Zero-Trust Row-Level Security (RLS)
-- Guarantees User A can NEVER read, update, or delete User B's resumes, jobs, or strategy cards.

create table if not exists public.user_workspaces (
  user_id uuid primary key references auth.users(id) on delete cascade,
  resume_json jsonb not null default '{}'::jsonb,
  jobs_json jsonb not null default '[]'::jsonb,
  packets_json jsonb not null default '{}'::jsonb,
  tracker_json jsonb not null default '[]'::jsonb,
  strategy_cards_json jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.daily_ai_quotas (
  user_id uuid not null references auth.users(id) on delete cascade,
  quota_date date not null default current_date,
  credits_used integer not null default 0 check (credits_used >= 0),
  primary key (user_id, quota_date)
);

alter table public.user_workspaces enable row level security;
alter table public.daily_ai_quotas enable row level security;

create policy "Users can read only their own workspace"
  on public.user_workspaces for select
  using (auth.uid() = user_id);

create policy "Users can upsert only their own workspace"
  on public.user_workspaces for insert
  with check (auth.uid() = user_id);

create policy "Users can update only their own workspace"
  on public.user_workspaces for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users can read only their own quota"
  on public.daily_ai_quotas for select
  using (auth.uid() = user_id);

create policy "Users can update only their own quota"
  on public.daily_ai_quotas for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
