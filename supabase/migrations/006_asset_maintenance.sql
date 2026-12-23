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
