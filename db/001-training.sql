-- F-0004 only. Fresh prefix required. Inspect catalog before resuming a partial run.
create table public.f4_users (
 id uuid primary key default gen_random_uuid(), username text unique not null,
 password_hash text not null, enabled boolean not null default true,
 failures integer not null default 0, retry_at timestamptz,
 revision bigint not null default 0, updated_at timestamptz not null default now()
);
create table public.f4_sessions (
 digest text primary key, owner uuid not null references public.f4_users,
 created_at timestamptz not null default now(), expires timestamptz not null, revoked boolean not null default false
);
create table public.f4_records (
 owner uuid not null references public.f4_users, id text not null,
 kind text not null check(kind in ('library','workout','template','weight')),
 day date, body jsonb not null, updated_at timestamptz not null default now(),
 primary key(owner,id)
);
create index f4_calendar on public.f4_records(owner,kind,day desc);
create index f4_actions on public.f4_records using gin(body jsonb_path_ops);
create table public.f4_receipts (
 owner uuid not null references public.f4_users, request_id uuid not null, fingerprint text not null,
 result jsonb not null, created_at timestamptz not null default now(), primary key(owner,request_id)
);
alter table public.f4_users enable row level security;
revoke all on public.f4_users from public, anon, authenticated;
grant select,insert,update on public.f4_users to service_role;
alter table public.f4_sessions enable row level security;
revoke all on public.f4_sessions from public, anon, authenticated;
grant select,insert,update on public.f4_sessions to service_role;
alter table public.f4_records enable row level security;
revoke all on public.f4_records from public, anon, authenticated;
grant select,insert,update on public.f4_records to service_role;
alter table public.f4_receipts enable row level security;
revoke all on public.f4_receipts from public, anon, authenticated;
grant select,insert,update on public.f4_receipts to service_role;
