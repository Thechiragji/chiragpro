create table if not exists public.cpm_orders (
 order_id text primary key, user_id uuid not null references auth.users(id) on delete restrict,
 amount integer not null check(amount=19900), currency text not null check(currency='INR'),
 payment_id text unique, status text not null default 'created' check(status in ('created','paid','refunded')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists cpm_orders_user on public.cpm_orders(user_id,status);
alter table public.cpm_orders enable row level security;
revoke all on public.cpm_orders from anon,authenticated;
grant select,insert,update on public.cpm_orders to service_role;
create table if not exists public.cpm_events (
 id bigint generated always as identity primary key,
 name text not null check(name in ('visit','first_play','upgrade_view','checkout_started','purchase','record','session_saved','export','login')),
 source text not null check(length(source)<=40), created_at timestamptz not null default now()
);
alter table public.cpm_events enable row level security;
revoke all on public.cpm_events from anon,authenticated;
grant insert,select on public.cpm_events to service_role;
grant usage,select on sequence public.cpm_events_id_seq to service_role;
create or replace view public.cpm_daily_metrics with (security_invoker=true) as select date_trunc('day',created_at)::date as day,source,name,count(*) as events from public.cpm_events group by 1,2,3;
revoke all on public.cpm_daily_metrics from anon,authenticated;
grant select on public.cpm_daily_metrics to service_role;