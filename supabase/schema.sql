-- Finara Database Schema
-- Run this in Supabase SQL Editor

-- Enable UUID extension
create extension if not exists "pgcrypto";

-- transactions
create table if not exists transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  amount bigint not null,
  type text check (type in ('income', 'expense')) not null,
  category text not null,
  note text,
  date date not null default current_date,
  source text check (source in ('chat', 'manual')),
  created_at timestamptz default now(),
  deleted_at timestamptz
);
alter table transactions enable row level security;
create policy "users own transactions" on transactions
  for all using (auth.uid() = user_id);

-- budgets
create table if not exists budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  category text not null,
  limit_amount bigint not null,
  month text not null,
  source text check (source in ('chat', 'manual')),
  created_at timestamptz default now(),
  deleted_at timestamptz,
  unique(user_id, category, month)
);
alter table budgets enable row level security;
create policy "users own budgets" on budgets
  for all using (auth.uid() = user_id);

-- goals
create table if not exists goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  name text not null,
  target_amount bigint not null,
  current_amount bigint default 0,
  deadline date,
  source text check (source in ('chat', 'manual')),
  created_at timestamptz default now(),
  deleted_at timestamptz
);
alter table goals enable row level security;
create policy "users own goals" on goals
  for all using (auth.uid() = user_id);

-- debts
create table if not exists debts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  person text not null,
  amount bigint not null,
  type text check (type in ('owe', 'lent')) not null,
  note text,
  settled boolean default false,
  settled_at timestamptz,
  source text check (source in ('chat', 'manual')),
  created_at timestamptz default now()
);
alter table debts enable row level security;
create policy "users own debts" on debts
  for all using (auth.uid() = user_id);

-- chat_history
create table if not exists chat_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users not null,
  session_id uuid not null default gen_random_uuid(),
  role text check (role in ('user', 'assistant', 'tool_call', 'tool')) not null,
  content text not null default '',
  tool_calls_json jsonb,
  tool_call_id text,
  created_at timestamptz default now(),
  deleted_at timestamptz
);
-- Migration for existing deployments (run in Supabase SQL Editor if table already exists):
-- ALTER TABLE chat_history ALTER COLUMN content SET DEFAULT '';
-- ALTER TABLE chat_history DROP CONSTRAINT IF EXISTS chat_history_role_check;
-- ALTER TABLE chat_history ADD CONSTRAINT chat_history_role_check CHECK (role IN ('user','assistant','tool_call','tool'));
-- ALTER TABLE chat_history ADD COLUMN IF NOT EXISTS tool_calls_json JSONB;
-- ALTER TABLE chat_history ADD COLUMN IF NOT EXISTS tool_call_id TEXT;
alter table chat_history enable row level security;
create policy "users own chat_history" on chat_history
  for all using (auth.uid() = user_id);

-- Migration: add session_id to existing deployments
-- Run this separately in Supabase SQL Editor if table already exists:
-- ALTER TABLE chat_history ADD COLUMN IF NOT EXISTS session_id uuid NOT NULL DEFAULT gen_random_uuid();
-- CREATE INDEX IF NOT EXISTS idx_chat_history_session ON chat_history(user_id, session_id, created_at ASC);

-- assets
create table if not exists assets (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users not null,
  name        text not null,
  type        text not null check (type in ('bank', 'investment', 'property', 'vehicle', 'other')),
  institution text,
  value       bigint not null default 0,
  note        text,
  source      text check (source in ('chat', 'manual')),
  created_at  timestamptz default now(),
  updated_at  timestamptz default now(),
  deleted_at  timestamptz
);
alter table assets enable row level security;
create policy "users own assets" on assets
  for all using (auth.uid() = user_id);

-- asset_value_logs
create table if not exists asset_value_logs (
  id          uuid primary key default gen_random_uuid(),
  asset_id    uuid references assets(id) on delete cascade,
  user_id     uuid not null,
  old_value   bigint not null,
  new_value   bigint not null,
  note        text,
  created_at  timestamptz default now()
);
alter table asset_value_logs enable row level security;
create policy "users own asset_value_logs" on asset_value_logs
  for all using (auth.uid() = user_id);

-- dashboard_insights
create table if not exists dashboard_insights (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid references auth.users not null,
  month        text not null,
  insights     jsonb not null,
  generated_at timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
alter table dashboard_insights enable row level security;
create policy "users own dashboard_insights" on dashboard_insights
  for all using (auth.uid() = user_id);

-- Trigger: auto-update assets.updated_at
create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create or replace trigger assets_updated_at
  before update on assets
  for each row execute function update_updated_at_column();

-- Indexes for performance
create index if not exists idx_transactions_user_date on transactions(user_id, date desc);
create index if not exists idx_transactions_user_type on transactions(user_id, type);
create index if not exists idx_budgets_user_month on budgets(user_id, month);
create index if not exists idx_goals_user on goals(user_id, created_at desc);
create index if not exists idx_debts_user_settled on debts(user_id, settled);
create index if not exists idx_chat_history_user on chat_history(user_id, created_at desc);
create index if not exists idx_chat_history_session on chat_history(user_id, session_id, created_at asc);
create index if not exists idx_assets_user on assets(user_id, type, name);
create index if not exists idx_asset_logs_asset on asset_value_logs(asset_id, created_at desc);
create index if not exists idx_dashboard_insights_user_month on dashboard_insights(user_id, month, generated_at desc);

-- Soft-delete partial indexes (migration 002)
create index if not exists idx_transactions_not_deleted on transactions(user_id, deleted_at) where deleted_at is null;
create index if not exists idx_goals_not_deleted        on goals(user_id, deleted_at)        where deleted_at is null;
create index if not exists idx_assets_not_deleted       on assets(user_id, deleted_at)       where deleted_at is null;
create index if not exists idx_chat_not_deleted         on chat_history(user_id, deleted_at) where deleted_at is null;

-- Finara AI Engine V2 (migration 005)
alter table public.transactions add column if not exists receipt_key text;
alter table public.transactions add column if not exists movement text not null default 'ordinary'
  check (movement in ('ordinary', 'transfer', 'asset_purchase', 'debt_principal'));
create unique index if not exists transactions_unique_receipt on public.transactions (user_id, receipt_key)
  where receipt_key is not null and deleted_at is null;

-- Request receipts and confirmation plans are isolated to the authenticated user.
create table if not exists public.chat_engine_turns (
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null,
  request_id uuid not null,
  input_key text not null,
  outcome jsonb not null,
  pending jsonb,
  navigation text,
  created_at timestamptz not null default clock_timestamp(),
  primary key (user_id, session_id, request_id)
);
alter table public.chat_engine_turns enable row level security;
create policy "users own chat engine turns" on public.chat_engine_turns
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.chat_engine_turns to authenticated;
create index if not exists chat_engine_pending on public.chat_engine_turns (user_id, session_id, created_at desc)
  where pending is not null;

create table if not exists public.transaction_category_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  description text not null,
  category text not null,
  type text not null check (type in ('income', 'expense')),
  unique (user_id, description, type)
);
alter table public.transaction_category_preferences enable row level security;
create policy "users own category preferences" on public.transaction_category_preferences
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant select, insert, update on public.transaction_category_preferences to authenticated;

-- The row changes, operation IDs and request receipt share one PostgreSQL transaction.
create or replace function public.commit_finara_turn(
  p_session uuid, p_request uuid, p_input_key text, p_operations jsonb,
  p_mode text, p_reply text, p_source text default 'chat', p_navigation text default null, p_reads jsonb default '[]'
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  previous public.chat_engine_turns%rowtype;
  op jsonb;
  args jsonb;
  tool text;
  row_id uuid;
  row_data jsonb;
  before_data jsonb;
  undo_entry jsonb;
  action text;
  receipts jsonb := '[]';
  result jsonb;
  month_start date;
  spent numeric;
  receipt_index integer;
  committed_budget jsonb;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_mode is null or p_mode not in ('execute', 'propose', 'confirm', 'cancel')
    or p_source is null or p_source not in ('chat', 'manual')
    or p_input_key is null or length(p_input_key) > 128
    or p_reply is null or length(p_reply) > 20000
    or jsonb_typeof(p_operations) is distinct from 'array'
    or jsonb_array_length(p_operations) > 20
    or jsonb_typeof(p_reads) is distinct from 'array' or jsonb_array_length(p_reads) > 24 then
    raise exception 'Invalid financial plan' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || ':' || p_session::text, 0));
  select * into previous from public.chat_engine_turns
    where user_id = owner_id and session_id = p_session and request_id = p_request;
  if found then
    if previous.input_key <> p_input_key then raise exception 'Request ID already used' using errcode = '22023'; end if;
    return previous.outcome || jsonb_build_object('replayed', true);
  end if;

  if p_mode in ('confirm', 'cancel') then
    select * into previous from public.chat_engine_turns
      where user_id = owner_id and session_id = p_session and pending is not null
        and created_at > clock_timestamp() - interval '20 minutes'
      order by created_at desc limit 1;
    if not found then
      p_operations := '[]';
      p_reply := 'Tidak ada tindakan yang menunggu konfirmasi.';
    elsif p_mode = 'confirm' then
      p_operations := previous.pending;
      p_reads := previous.outcome->'reads';
    else
      p_operations := '[]';
    end if;
  end if;

  -- Any new action replaces the prior confirmation, so an old "yes" cannot
  -- reapply it after a later request in the same session.
  if p_mode <> 'execute' or jsonb_array_length(p_operations) > 0 then
    update public.chat_engine_turns set pending = null
      where user_id = owner_id and session_id = p_session and pending is not null;
  end if;

  if p_mode <> 'propose' then
    for op in select value from jsonb_array_elements(p_operations) loop
      args := op->'args';
      tool := op->>'name';
      row_id := (args->>'id')::uuid;
      row_data := null;
      before_data := null;
      action := 'created';

      case tool
      when 'add_transaction' then
        insert into public.transactions as t (user_id, amount, type, category, note, date, source, receipt_key, movement)
          values (owner_id, (args->>'amount')::bigint, args->>'type', args->>'category',
            args->>'note', coalesce((args->>'date')::date, (now() at time zone 'Asia/Jakarta')::date), p_source, args->>'receipt_key', coalesce(args->>'movement', 'ordinary'))
          returning to_jsonb(t) into row_data;
      when 'update_transaction', 'delete_transaction' then
        select to_jsonb(t) into before_data from public.transactions t
          where t.id = row_id and t.user_id = owner_id and t.deleted_at is null for update;
        if before_data is null or (op ? 'expected' and before_data is distinct from op->'expected') then
          raise exception 'Transaction missing or changed' using errcode = 'P0002';
        end if;
        if tool = 'delete_transaction' then
          action := 'deleted';
          update public.transactions t set deleted_at = clock_timestamp()
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        else
          action := 'updated';
          update public.transactions t set
            amount = coalesce((args->>'amount')::bigint, t.amount),
            type = coalesce(args->>'type', t.type),
            category = coalesce(args->>'category', t.category),
            note = case when args ? 'note' then args->>'note' else t.note end,
            movement = coalesce(args->>'movement', t.movement),
            date = coalesce((args->>'date')::date, t.date)
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        end if;
      when 'undo_transaction' then
        select entry into undo_entry
          from public.chat_engine_turns h cross join lateral jsonb_array_elements(h.outcome->'receipts') entry
          where h.user_id = owner_id and h.session_id = p_session and entry->>'operation_id' = row_id::text
            and entry->>'tool' in ('add_transaction', 'update_transaction', 'delete_transaction');
        if undo_entry is null then raise exception 'Operation not found' using errcode = 'P0002'; end if;
        row_id := (undo_entry->'row'->>'id')::uuid;
        select to_jsonb(t) into before_data from public.transactions t
          where t.id = row_id and t.user_id = owner_id for update;
        if before_data is distinct from undo_entry->'row' then
          raise exception 'Transaction changed since operation' using errcode = 'P0002';
        end if;
        if undo_entry->>'tool' = 'add_transaction' then
          action := 'deleted';
          update public.transactions t set deleted_at = clock_timestamp()
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        else
          action := 'updated';
          update public.transactions t set
            amount = (undo_entry->'before'->>'amount')::bigint, type = undo_entry->'before'->>'type',
            category = undo_entry->'before'->>'category', note = undo_entry->'before'->>'note',
            movement = undo_entry->'before'->>'movement',
            date = (undo_entry->'before'->>'date')::date, deleted_at = null
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        end if;
      when 'set_budget' then
        insert into public.budgets as b (user_id, category, limit_amount, month, source)
          values (owner_id, args->>'category', (args->>'limit_amount')::bigint, args->>'month', p_source)
          on conflict (user_id, category, month) do nothing returning to_jsonb(b) into row_data;
        if row_data is null then
          action := 'updated';
          update public.budgets b set limit_amount = (args->>'limit_amount')::bigint, deleted_at = null
            where b.user_id = owner_id and b.category = args->>'category' and b.month = args->>'month'
            returning to_jsonb(b) into row_data;
        end if;
      when 'delete_budget' then
        action := 'deleted';
        update public.budgets b set deleted_at = clock_timestamp()
          where b.id = row_id and b.user_id = owner_id and b.deleted_at is null returning to_jsonb(b) into row_data;
      when 'add_goal' then
        insert into public.goals as g (user_id, name, target_amount, deadline, source)
          values (owner_id, args->>'name', (args->>'target_amount')::bigint, (args->>'deadline')::date, p_source)
          returning to_jsonb(g) into row_data;
      when 'delete_goal' then
        action := 'deleted';
        update public.goals g set deleted_at = clock_timestamp()
          where g.id = row_id and g.user_id = owner_id and g.deleted_at is null returning to_jsonb(g) into row_data;
      when 'deposit_goal' then
        action := 'updated';
        select to_jsonb(g) into before_data from public.goals g
          where g.id = row_id and g.user_id = owner_id and g.deleted_at is null for update;
        update public.goals g set current_amount = coalesce(g.current_amount, 0) + (args->>'amount')::bigint
          where g.id = row_id and g.user_id = owner_id and g.deleted_at is null returning to_jsonb(g) into row_data;
      when 'add_debt' then
        insert into public.debts as d (user_id, person, amount, type, note, source)
          values (owner_id, args->>'person', (args->>'amount')::bigint, args->>'type', args->>'note', p_source)
          returning to_jsonb(d) into row_data;
      when 'settle_debt' then
        action := 'updated';
        update public.debts d set settled = true, settled_at = clock_timestamp()
          where d.id = row_id and d.user_id = owner_id and d.settled is not true
            and (not (op ? 'expected') or to_jsonb(d) = op->'expected') returning to_jsonb(d) into row_data;
      when 'add_asset' then
        insert into public.assets as a (user_id, name, type, value, institution, note, source)
          values (owner_id, args->>'name', args->>'type', (args->>'value')::bigint, args->>'institution', args->>'note', p_source)
          returning to_jsonb(a) into row_data;
      when 'update_asset_value', 'update_asset', 'delete_asset' then
        select to_jsonb(a) into before_data from public.assets a
          where a.id = row_id and a.user_id = owner_id and a.deleted_at is null for update;
        if before_data is null or (op ? 'expected' and before_data is distinct from op->'expected') then
          raise exception 'Asset missing or changed' using errcode = 'P0002';
        end if;
        if tool = 'delete_asset' then
          action := 'deleted';
          update public.assets a set deleted_at = clock_timestamp()
            where a.id = row_id and a.user_id = owner_id returning to_jsonb(a) into row_data;
        else
          action := 'updated';
          update public.assets a set
            value = coalesce((args->>'value')::bigint, a.value),
            name = coalesce(args->>'name', a.name),
            institution = coalesce(args->>'institution', a.institution),
            note = case when tool = 'update_asset' and args ? 'note' then args->>'note' else a.note end
            where a.id = row_id and a.user_id = owner_id returning to_jsonb(a) into row_data;
          if before_data->'value' is distinct from row_data->'value' then
            insert into public.asset_value_logs (asset_id, user_id, old_value, new_value, note)
              values (row_id, owner_id, (before_data->>'value')::bigint, (row_data->>'value')::bigint, case when tool = 'update_asset' then args->>'log_note' else args->>'note' end);
          end if;
        end if;
      when 'remember_category' then
        action := 'updated';
        insert into public.transaction_category_preferences as p (user_id, description, type, category)
          values (owner_id, lower(args->>'description'), args->>'type', args->>'category')
          on conflict (user_id, description, type) do update set category = excluded.category
          returning to_jsonb(p) into row_data;
      else raise exception 'Unknown operation' using errcode = '22023';
      end case;
      if row_data is null then raise exception 'Active record not found' using errcode = 'P0002'; end if;
      receipts := receipts || jsonb_build_array(jsonb_build_object(
        'operation_id', gen_random_uuid(), 'tool', tool, 'action', action, 'row', row_data, 'before', before_data, 'expected_args', args
      ));
    end loop;
  end if;

  for receipt_index in 0..jsonb_array_length(receipts) - 1 loop
    if receipts->receipt_index->>'tool' <> 'set_budget' then continue; end if;
    committed_budget := receipts->receipt_index->'row';
    month_start := (committed_budget->>'month' || '-01')::date;
    select coalesce(sum(t.amount), 0) into spent from public.transactions t
      where t.user_id = owner_id and t.deleted_at is null and t.type = 'expense' and t.movement = 'ordinary'
        and t.category = committed_budget->>'category' and t.date >= month_start and t.date < month_start + interval '1 month';
    receipts := jsonb_set(receipts, array[receipt_index::text, 'row', 'used'], to_jsonb(spent));
  end loop;

  result := jsonb_build_object('reply', p_reply, 'receipts', receipts,
    'planned_count', jsonb_array_length(p_operations), 'reads', p_reads, 'pending', p_mode = 'propose');
  insert into public.chat_engine_turns (user_id, session_id, request_id, input_key, outcome, pending, navigation)
    values (owner_id, p_session, p_request, p_input_key, result,
      case when p_mode = 'propose' then p_operations end, p_navigation);
  return result;
end;
$$;
revoke all on function public.commit_finara_turn(uuid, uuid, text, jsonb, text, text, text, text, jsonb) from public;
grant execute on function public.commit_finara_turn(uuid, uuid, text, jsonb, text, text, text, text, jsonb) to authenticated;

create or replace function public.delete_finara_session(p_session uuid) returns void
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || ':' || p_session::text, 0));
  update public.chat_history set deleted_at = clock_timestamp()
    where user_id = owner_id and session_id = p_session and deleted_at is null;
  update public.chat_engine_turns set pending = null
    where user_id = owner_id and session_id = p_session and pending is not null;
end;
$$;
revoke all on function public.delete_finara_session(uuid) from public;
grant execute on function public.delete_finara_session(uuid) to authenticated;
-- Asset maintenance (migration 006)
alter table public.assets
  add column purchased_on date,
  add column purchase_price bigint check (purchase_price >= 0);

create unique index assets_owner_id on public.assets (user_id, id);
create unique index transactions_owner_id on public.transactions (user_id, id);

create table public.asset_maintenance (
  id uuid primary key,
  user_id uuid not null,
  asset_id uuid not null,
  transaction_id uuid not null,
  category text not null check (category ~ '^[a-z_]{1,40}$'),
  provider text check (length(provider) <= 120),
  odometer integer check (odometer >= 0),
  request_key text not null,
  unlinked_at timestamptz,
  foreign key (user_id, asset_id) references public.assets (user_id, id) on delete cascade,
  foreign key (user_id, transaction_id) references public.transactions (user_id, id) on delete cascade
);

alter table public.asset_maintenance enable row level security;
create policy "users own asset maintenance" on public.asset_maintenance
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.asset_maintenance from anon, authenticated;
grant select, insert on public.asset_maintenance to authenticated;
grant update (unlinked_at) on public.asset_maintenance to authenticated;

create unique index asset_maintenance_active_transaction on public.asset_maintenance (user_id, transaction_id)
  where unlinked_at is null;
create index asset_maintenance_by_asset on public.asset_maintenance (user_id, asset_id)
  where unlinked_at is null;

create function public.unlink_deleted_asset_maintenance() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  update public.asset_maintenance set unlinked_at = new.deleted_at
    where user_id = new.user_id and asset_id = new.id and unlinked_at is null;
  return new;
end;
$$;
create trigger unlink_deleted_asset_maintenance
  after update of deleted_at on public.assets
  for each row when (old.deleted_at is null and new.deleted_at is not null)
  execute function public.unlink_deleted_asset_maintenance();

create function public.record_asset_maintenance(
  p_asset_id uuid, p_category text, p_request_id uuid, p_request_key text,
  p_transaction_id uuid, p_expense jsonb, p_provider text default null, p_odometer integer default null
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  existing public.asset_maintenance%rowtype;
  expense_id uuid := p_transaction_id;
  outcome jsonb;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if (p_transaction_id is null) = (p_expense is null) then
    raise exception 'Choose an existing expense or provide a new one' using errcode = '22023';
  end if;

  perform 1 from public.assets a
    where a.user_id = owner_id and a.id = p_asset_id and a.deleted_at is null
      and a.type in ('property', 'vehicle', 'other') for update;
  if not found then raise exception 'Asset not found' using errcode = 'P0002'; end if;

  select * into existing from public.asset_maintenance m
    where m.user_id = owner_id and m.id = p_request_id;
  if found then
    if existing.asset_id <> p_asset_id or existing.request_key <> p_request_key then
      raise exception 'Request ID already used' using errcode = '22023';
    end if;
    return existing.id;
  end if;

  if p_expense is not null then
    if coalesce((p_expense->>'amount')::bigint, 0) <= 0 then
      raise exception 'Maintenance amount must be positive' using errcode = '22023';
    end if;
    outcome := public.commit_finara_turn(p_request_id, p_request_id, p_request_key,
      jsonb_build_array(jsonb_build_object('name', 'add_transaction', 'args',
        jsonb_build_object('type', 'expense', 'amount', p_expense->'amount',
          'category', p_expense->'category', 'note', p_expense->'note', 'date', p_expense->'date'))),
      'execute', '', 'manual');
    expense_id := (outcome #>> '{receipts,0,row,id}')::uuid;
  else
    perform 1 from public.transactions t
      where t.user_id = owner_id and t.id = expense_id and t.deleted_at is null
        and t.type = 'expense' and t.movement = 'ordinary' and t.amount > 0 for update;
    if not found then raise exception 'Expense not found' using errcode = 'P0002'; end if;
  end if;

  insert into public.asset_maintenance (id, user_id, asset_id, transaction_id, category, provider, odometer, request_key)
    values (p_request_id, owner_id, p_asset_id, expense_id, p_category, p_provider, p_odometer, p_request_key);
  return p_request_id;
end;
$$;
revoke all on function public.record_asset_maintenance(uuid, text, uuid, text, uuid, jsonb, text, integer) from public;
grant execute on function public.record_asset_maintenance(uuid, text, uuid, text, uuid, jsonb, text, integer) to authenticated;

create function public.get_asset_maintenance(
  p_asset_id uuid, p_offset integer, p_available boolean, p_query text
) returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  asset record;
  entries jsonb;
  total bigint;
begin
  select a.purchased_on, a.purchase_price into asset from public.assets a
    where a.user_id = owner_id and a.id = p_asset_id and a.deleted_at is null
      and a.type in ('property', 'vehicle', 'other');
  if not found then raise exception 'Asset not found' using errcode = 'P0002'; end if;

  if p_available then
    select coalesce(jsonb_agg(e order by e.date desc, e.transaction_id desc), '[]'::jsonb) into entries
    from (
      select t.id as transaction_id, t.note, t.amount, t.date, t.category
      from public.transactions t
      where t.user_id = owner_id and t.deleted_at is null and t.type = 'expense'
        and t.movement = 'ordinary' and t.amount > 0
        and not exists (select 1 from public.asset_maintenance m
          where m.user_id = owner_id and m.transaction_id = t.id and m.unlinked_at is null)
        and strpos(lower(concat_ws(' ', t.note, t.category, t.date, t.amount)), lower(p_query)) > 0
      order by t.date desc, t.id desc
      limit 31 offset p_offset
    ) e;
    return jsonb_build_object('entries', entries);
  end if;

  with history as (
    select m.id, m.category, m.provider, m.odometer, t.id as transaction_id, t.note, t.amount, t.date,
      t.category as expense_category
    from public.asset_maintenance m
    join public.transactions t on t.user_id = m.user_id and t.id = m.transaction_id
    where m.user_id = owner_id and m.asset_id = p_asset_id and m.unlinked_at is null
      and t.deleted_at is null and t.type = 'expense' and t.movement = 'ordinary' and t.amount > 0
  ), page as (
    select * from history order by date desc, transaction_id desc limit 31 offset p_offset
  )
  select (select coalesce(jsonb_agg(p order by p.date desc, p.transaction_id desc), '[]'::jsonb) from page p),
    coalesce(sum(h.amount) filter (where asset.purchased_on is null or h.date >= asset.purchased_on), 0)
  into entries, total from history h;

  return jsonb_build_object('entries', entries, 'total', total,
    'purchased_on', asset.purchased_on, 'purchase_price', asset.purchase_price);
end;
$$;
revoke all on function public.get_asset_maintenance(uuid, integer, boolean, text) from public;
grant execute on function public.get_asset_maintenance(uuid, integer, boolean, text) to authenticated;
-- Chat asset maintenance (migration 007)
create function public.write_asset_maintenance(
  p_asset_id uuid, p_category text, p_request_id uuid, p_request_key text,
  p_transaction_id uuid, p_expense jsonb, p_provider text, p_odometer integer,
  p_source text, p_expected_expense jsonb
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  asset_type text;
  existing public.asset_maintenance%rowtype;
  expense_id uuid := p_transaction_id;
  expense_row jsonb;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if (p_transaction_id is null) = (p_expense is null) or p_source not in ('chat', 'manual') or p_source is null then
    raise exception 'Invalid maintenance request' using errcode = '22023';
  end if;

  select a.type into asset_type from public.assets a
    where a.user_id = owner_id and a.id = p_asset_id and a.deleted_at is null
      and a.type in ('property', 'vehicle', 'other') for update;
  if not found then raise exception 'Asset not found' using errcode = 'P0002'; end if;
  if p_odometer is not null and asset_type <> 'vehicle' then
    raise exception 'Odometer requires a vehicle' using errcode = '22023';
  end if;

  select * into existing from public.asset_maintenance m
    where m.user_id = owner_id and m.id = p_request_id;
  if found then
    if existing.asset_id <> p_asset_id or existing.request_key <> p_request_key then
      raise exception 'Request ID already used' using errcode = '22023';
    end if;
    return existing.id;
  end if;

  if p_expense is not null then
    if coalesce((p_expense->>'amount')::bigint, 0) <= 0
       or coalesce(length(trim(p_expense->>'note')), 0) = 0
       or (p_expense->>'date')::date > (now() at time zone 'Asia/Jakarta')::date then
      raise exception 'Invalid maintenance expense' using errcode = '22023';
    end if;
    insert into public.transactions (user_id, amount, type, category, note, date, source)
      values (owner_id, (p_expense->>'amount')::bigint, 'expense',
        case asset_type when 'vehicle' then 'Transportasi' when 'property' then 'Rumah' else 'Lainnya' end,
        p_expense->>'note', coalesce((p_expense->>'date')::date, (now() at time zone 'Asia/Jakarta')::date), p_source)
      returning id into expense_id;
  else
    select to_jsonb(t) into expense_row from public.transactions t
      where t.user_id = owner_id and t.id = expense_id and t.deleted_at is null
        and t.type = 'expense' and t.movement = 'ordinary' and t.amount > 0 for update;
    if not found or (p_expected_expense is not null and expense_row is distinct from p_expected_expense) then
      raise exception 'Expense missing or changed' using errcode = 'P0002';
    end if;
    if exists (select 1 from public.asset_maintenance m
      where m.user_id = owner_id and m.transaction_id = expense_id and m.unlinked_at is null) then
      raise exception 'Expense already linked' using errcode = 'P0409';
    end if;
  end if;

  insert into public.asset_maintenance (id, user_id, asset_id, transaction_id, category, provider, odometer, request_key)
    values (p_request_id, owner_id, p_asset_id, expense_id, p_category, p_provider, p_odometer, p_request_key);
  return p_request_id;
end;
$$;
revoke all on function public.write_asset_maintenance(uuid, text, uuid, text, uuid, jsonb, text, integer, text, jsonb) from public;
grant execute on function public.write_asset_maintenance(uuid, text, uuid, text, uuid, jsonb, text, integer, text, jsonb) to authenticated;

create or replace function public.record_asset_maintenance(
  p_asset_id uuid, p_category text, p_request_id uuid, p_request_key text,
  p_transaction_id uuid, p_expense jsonb, p_provider text default null, p_odometer integer default null
) returns uuid
language sql security invoker set search_path = ''
as $$
  select public.write_asset_maintenance(p_asset_id, p_category, p_request_id, p_request_key,
    p_transaction_id, p_expense, p_provider, p_odometer, 'manual', null);
$$;

create or replace function public.commit_finara_turn(
  p_session uuid, p_request uuid, p_input_key text, p_operations jsonb,
  p_mode text, p_reply text, p_source text default 'chat', p_navigation text default null, p_reads jsonb default '[]'
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  previous public.chat_engine_turns%rowtype;
  op jsonb;
  args jsonb;
  tool text;
  row_id uuid;
  row_data jsonb;
  before_data jsonb;
  undo_entry jsonb;
  action text;
  receipts jsonb := '[]';
  result jsonb;
  month_start date;
  spent numeric;
  receipt_index integer;
  committed_budget jsonb;
begin
  if owner_id is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if p_mode is null or p_mode not in ('execute', 'propose', 'confirm', 'cancel')
    or p_source is null or p_source not in ('chat', 'manual')
    or p_input_key is null or length(p_input_key) > 128
    or p_reply is null or length(p_reply) > 20000
    or jsonb_typeof(p_operations) is distinct from 'array'
    or jsonb_array_length(p_operations) > 20
    or jsonb_typeof(p_reads) is distinct from 'array' or jsonb_array_length(p_reads) > 24 then
    raise exception 'Invalid financial plan' using errcode = '22023';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(owner_id::text || ':' || p_session::text, 0));
  select * into previous from public.chat_engine_turns
    where user_id = owner_id and session_id = p_session and request_id = p_request;
  if found then
    if previous.input_key <> p_input_key then raise exception 'Request ID already used' using errcode = '22023'; end if;
    return previous.outcome || jsonb_build_object('replayed', true);
  end if;

  if p_mode in ('confirm', 'cancel') then
    select * into previous from public.chat_engine_turns
      where user_id = owner_id and session_id = p_session and pending is not null
        and created_at > clock_timestamp() - interval '20 minutes'
      order by created_at desc limit 1;
    if not found then
      p_operations := '[]';
      p_reply := 'Tidak ada tindakan yang menunggu konfirmasi.';
    elsif p_mode = 'confirm' then
      p_operations := previous.pending;
      p_reads := previous.outcome->'reads';
    else
      p_operations := '[]';
    end if;
  end if;

  -- Any new action replaces the prior confirmation, so an old "yes" cannot
  -- reapply it after a later request in the same session.
  if p_mode <> 'execute' or jsonb_array_length(p_operations) > 0 then
    update public.chat_engine_turns set pending = null
      where user_id = owner_id and session_id = p_session and pending is not null;
  end if;

  if p_mode <> 'propose' then
    for op in select value from jsonb_array_elements(p_operations) loop
      args := op->'args';
      tool := op->>'name';
      row_id := (args->>'id')::uuid;
      row_data := null;
      before_data := null;
      action := 'created';

      case tool
      when 'add_transaction' then
        insert into public.transactions as t (user_id, amount, type, category, note, date, source, receipt_key, movement)
          values (owner_id, (args->>'amount')::bigint, args->>'type', args->>'category',
            args->>'note', coalesce((args->>'date')::date, (now() at time zone 'Asia/Jakarta')::date), p_source, args->>'receipt_key', coalesce(args->>'movement', 'ordinary'))
          returning to_jsonb(t) into row_data;
      when 'update_transaction', 'delete_transaction' then
        select to_jsonb(t) into before_data from public.transactions t
          where t.id = row_id and t.user_id = owner_id and t.deleted_at is null for update;
        if before_data is null or (op ? 'expected' and before_data is distinct from op->'expected') then
          raise exception 'Transaction missing or changed' using errcode = 'P0002';
        end if;
        if tool = 'delete_transaction' then
          action := 'deleted';
          update public.transactions t set deleted_at = clock_timestamp()
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        else
          action := 'updated';
          update public.transactions t set
            amount = coalesce((args->>'amount')::bigint, t.amount),
            type = coalesce(args->>'type', t.type),
            category = coalesce(args->>'category', t.category),
            note = case when args ? 'note' then args->>'note' else t.note end,
            movement = coalesce(args->>'movement', t.movement),
            date = coalesce((args->>'date')::date, t.date)
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        end if;
      when 'undo_transaction' then
        select entry into undo_entry
          from public.chat_engine_turns h cross join lateral jsonb_array_elements(h.outcome->'receipts') entry
          where h.user_id = owner_id and h.session_id = p_session and entry->>'operation_id' = row_id::text
            and entry->>'tool' in ('add_transaction', 'update_transaction', 'delete_transaction');
        if undo_entry is null then raise exception 'Operation not found' using errcode = 'P0002'; end if;
        row_id := (undo_entry->'row'->>'id')::uuid;
        select to_jsonb(t) into before_data from public.transactions t
          where t.id = row_id and t.user_id = owner_id for update;
        if before_data is distinct from undo_entry->'row' then
          raise exception 'Transaction changed since operation' using errcode = 'P0002';
        end if;
        if undo_entry->>'tool' = 'add_transaction' then
          action := 'deleted';
          update public.transactions t set deleted_at = clock_timestamp()
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        else
          action := 'updated';
          update public.transactions t set
            amount = (undo_entry->'before'->>'amount')::bigint, type = undo_entry->'before'->>'type',
            category = undo_entry->'before'->>'category', note = undo_entry->'before'->>'note',
            movement = undo_entry->'before'->>'movement',
            date = (undo_entry->'before'->>'date')::date, deleted_at = null
            where t.id = row_id and t.user_id = owner_id returning to_jsonb(t) into row_data;
        end if;
      when 'set_budget' then
        insert into public.budgets as b (user_id, category, limit_amount, month, source)
          values (owner_id, args->>'category', (args->>'limit_amount')::bigint, args->>'month', p_source)
          on conflict (user_id, category, month) do nothing returning to_jsonb(b) into row_data;
        if row_data is null then
          action := 'updated';
          update public.budgets b set limit_amount = (args->>'limit_amount')::bigint, deleted_at = null
            where b.user_id = owner_id and b.category = args->>'category' and b.month = args->>'month'
            returning to_jsonb(b) into row_data;
        end if;
      when 'delete_budget' then
        action := 'deleted';
        update public.budgets b set deleted_at = clock_timestamp()
          where b.id = row_id and b.user_id = owner_id and b.deleted_at is null returning to_jsonb(b) into row_data;
      when 'add_goal' then
        insert into public.goals as g (user_id, name, target_amount, deadline, source)
          values (owner_id, args->>'name', (args->>'target_amount')::bigint, (args->>'deadline')::date, p_source)
          returning to_jsonb(g) into row_data;
      when 'delete_goal' then
        action := 'deleted';
        update public.goals g set deleted_at = clock_timestamp()
          where g.id = row_id and g.user_id = owner_id and g.deleted_at is null returning to_jsonb(g) into row_data;
      when 'deposit_goal' then
        action := 'updated';
        select to_jsonb(g) into before_data from public.goals g
          where g.id = row_id and g.user_id = owner_id and g.deleted_at is null for update;
        update public.goals g set current_amount = coalesce(g.current_amount, 0) + (args->>'amount')::bigint
          where g.id = row_id and g.user_id = owner_id and g.deleted_at is null returning to_jsonb(g) into row_data;
      when 'add_debt' then
        insert into public.debts as d (user_id, person, amount, type, note, source)
          values (owner_id, args->>'person', (args->>'amount')::bigint, args->>'type', args->>'note', p_source)
          returning to_jsonb(d) into row_data;
      when 'settle_debt' then
        action := 'updated';
        update public.debts d set settled = true, settled_at = clock_timestamp()
          where d.id = row_id and d.user_id = owner_id and d.settled is not true
            and (not (op ? 'expected') or to_jsonb(d) = op->'expected') returning to_jsonb(d) into row_data;
      when 'add_asset' then
        insert into public.assets as a (user_id, name, type, value, institution, note, source)
          values (owner_id, args->>'name', args->>'type', (args->>'value')::bigint, args->>'institution', args->>'note', p_source)
          returning to_jsonb(a) into row_data;
      when 'record_asset_maintenance' then
        if args ? 'transaction_id' and jsonb_typeof(op->'expected') is distinct from 'object' then
          raise exception 'Expense must be resolved before linking' using errcode = '22023';
        end if;
        row_id := public.write_asset_maintenance(
          (args->>'asset_id')::uuid, args->>'category', gen_random_uuid(), p_input_key,
          (args->>'transaction_id')::uuid, case when not (args ? 'transaction_id') then args end,
          args->>'provider', (args->>'odometer')::integer, p_source, op->'expected'
        );
        select jsonb_build_object(
          'id', m.id, 'asset_id', m.asset_id, 'asset_name', a.name, 'category', m.category,
          'provider', m.provider, 'odometer', m.odometer, 'transaction_id', t.id,
          'amount', t.amount, 'date', t.date, 'note', t.note, 'linked', args ? 'transaction_id'
        ) into row_data from public.asset_maintenance m
        join public.assets a on a.user_id = m.user_id and a.id = m.asset_id
        join public.transactions t on t.user_id = m.user_id and t.id = m.transaction_id
        where m.id = row_id and m.user_id = owner_id;
      when 'update_asset_value', 'update_asset', 'delete_asset' then
        select to_jsonb(a) into before_data from public.assets a
          where a.id = row_id and a.user_id = owner_id and a.deleted_at is null for update;
        if before_data is null or (op ? 'expected' and before_data is distinct from op->'expected') then
          raise exception 'Asset missing or changed' using errcode = 'P0002';
        end if;
        if tool = 'delete_asset' then
          action := 'deleted';
          update public.assets a set deleted_at = clock_timestamp()
            where a.id = row_id and a.user_id = owner_id returning to_jsonb(a) into row_data;
        else
          action := 'updated';
          update public.assets a set
            value = coalesce((args->>'value')::bigint, a.value),
            name = coalesce(args->>'name', a.name),
            institution = coalesce(args->>'institution', a.institution),
            note = case when tool = 'update_asset' and args ? 'note' then args->>'note' else a.note end
            where a.id = row_id and a.user_id = owner_id returning to_jsonb(a) into row_data;
          if before_data->'value' is distinct from row_data->'value' then
            insert into public.asset_value_logs (asset_id, user_id, old_value, new_value, note)
              values (row_id, owner_id, (before_data->>'value')::bigint, (row_data->>'value')::bigint, case when tool = 'update_asset' then args->>'log_note' else args->>'note' end);
          end if;
        end if;
      when 'remember_category' then
        action := 'updated';
        insert into public.transaction_category_preferences as p (user_id, description, type, category)
          values (owner_id, lower(args->>'description'), args->>'type', args->>'category')
          on conflict (user_id, description, type) do update set category = excluded.category
          returning to_jsonb(p) into row_data;
      else raise exception 'Unknown operation' using errcode = '22023';
      end case;
      if row_data is null then raise exception 'Active record not found' using errcode = 'P0002'; end if;
      receipts := receipts || jsonb_build_array(jsonb_build_object(
        'operation_id', gen_random_uuid(), 'tool', tool, 'action', action, 'row', row_data, 'before', before_data, 'expected_args', args
      ));
    end loop;
  end if;

  for receipt_index in 0..jsonb_array_length(receipts) - 1 loop
    if receipts->receipt_index->>'tool' <> 'set_budget' then continue; end if;
    committed_budget := receipts->receipt_index->'row';
    month_start := (committed_budget->>'month' || '-01')::date;
    select coalesce(sum(t.amount), 0) into spent from public.transactions t
      where t.user_id = owner_id and t.deleted_at is null and t.type = 'expense' and t.movement = 'ordinary'
        and t.category = committed_budget->>'category' and t.date >= month_start and t.date < month_start + interval '1 month';
    receipts := jsonb_set(receipts, array[receipt_index::text, 'row', 'used'], to_jsonb(spent));
  end loop;

  result := jsonb_build_object('reply', p_reply, 'receipts', receipts,
    'planned_count', jsonb_array_length(p_operations), 'reads', p_reads, 'pending', p_mode = 'propose');
  insert into public.chat_engine_turns (user_id, session_id, request_id, input_key, outcome, pending, navigation)
    values (owner_id, p_session, p_request, p_input_key, result,
      case when p_mode = 'propose' then p_operations end, p_navigation);
  return result;
end;
$$;
revoke all on function public.commit_finara_turn(uuid, uuid, text, jsonb, text, text, text, text, jsonb) from public;
grant execute on function public.commit_finara_turn(uuid, uuid, text, jsonb, text, text, text, text, jsonb) to authenticated;
