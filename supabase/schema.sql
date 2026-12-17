create table if not exists public.reports (
  id uuid primary key,
  public_data jsonb not null,
  email text not null,
  company_name text not null default '',
  role text not null default '',
  lead_intent text not null default 'report'
    check (lead_intent in ('report', 'meterline-consultation', 'price-drop-alert')),
  created_at timestamptz not null default now()
);

alter table public.reports
  add column if not exists lead_intent text not null default 'report'
  check (lead_intent in ('report', 'meterline-consultation', 'price-drop-alert'));

alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant all on public.reports to service_role;

create table if not exists public.api_rate_limits (
  client_key text not null,
  bucket_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (client_key, bucket_start)
);
create index if not exists api_rate_limits_bucket_start_idx
  on public.api_rate_limits (bucket_start);

create table if not exists public.llm_daily_spend (
  spend_date date primary key,
  reserved_usd numeric(12, 6) not null check (reserved_usd >= 0)
);

alter table public.api_rate_limits enable row level security;
alter table public.llm_daily_spend enable row level security;
revoke all on public.api_rate_limits, public.llm_daily_spend from anon, authenticated;
grant all on public.api_rate_limits, public.llm_daily_spend to service_role;

create or replace function public.consume_api_rate_limit(
  p_client_key text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_bucket timestamptz;
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 then
    return false;
  end if;

  v_bucket := to_timestamp(
    floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds
  );
  delete from public.api_rate_limits
    where bucket_start < now() - interval '1 day';

  insert into public.api_rate_limits (client_key, bucket_start, request_count)
  values (p_client_key, v_bucket, 1)
  on conflict (client_key, bucket_start) do update
    set request_count = public.api_rate_limits.request_count + 1
    where public.api_rate_limits.request_count < p_limit
  returning request_count into v_count;

  return found;
end;
$$;

create or replace function public.reserve_llm_budget(
  p_amount numeric,
  p_daily_limit numeric,
  p_spend_date date
) returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_reserved numeric;
begin
  if p_amount <= 0 or p_daily_limit <= 0 then
    return false;
  end if;

  insert into public.llm_daily_spend (spend_date, reserved_usd)
  values (p_spend_date, p_amount)
  on conflict (spend_date) do update
    set reserved_usd = public.llm_daily_spend.reserved_usd + excluded.reserved_usd
    where public.llm_daily_spend.reserved_usd + excluded.reserved_usd <= p_daily_limit
  returning reserved_usd into v_reserved;

  return found;
end;
$$;

revoke all on function public.consume_api_rate_limit(text, integer, integer) from public, anon, authenticated;
revoke all on function public.reserve_llm_budget(numeric, numeric, date) from public, anon, authenticated;
grant execute on function public.consume_api_rate_limit(text, integer, integer) to service_role;
grant execute on function public.reserve_llm_budget(numeric, numeric, date) to service_role;
