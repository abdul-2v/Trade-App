begin;
-- Ordinary admin preview fixtures keep their own private state. Never write to
-- live jobs, messages, billing, outboxes, or the separate Admin Sandbox.
create table trade_private.inline_test_events (
  owner_id uuid not null references auth.users(id) on delete cascade,
  seq integer not null check (seq between 1 and 1024),
  fixture_id text not null,
  fixture_revision integer not null check (fixture_revision between 1 and 64),
  operation_id uuid not null,
  change jsonb not null,
  created_at timestamptz not null default clock_timestamp(),
  primary key (owner_id, seq),
  unique (owner_id, fixture_id, fixture_revision),
  unique (owner_id, operation_id)
);
alter table trade_private.inline_test_events enable row level security;
revoke all on table trade_private.inline_test_events from public, anon, authenticated, service_role;

create function trade_private.inline_test_snapshot(p_owner uuid, p_since integer)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'revision', coalesce((select max(e.seq) from trade_private.inline_test_events e where e.owner_id = p_owner), 0),
    'events', coalesce(jsonb_agg(jsonb_build_object(
      'seq', e.seq, 'id', e.fixture_id, 'version', e.fixture_revision,
      'change', e.change, 'time', e.created_at, 'operation', e.operation_id
    ) order by e.seq), '[]'::jsonb)
  )
  from trade_private.inline_test_events e where e.owner_id = p_owner and e.seq > p_since;
$$;
revoke all on function trade_private.inline_test_snapshot(uuid, integer) from public, anon, authenticated, service_role;

create function public.tradarr_inline_test_read(p_since integer)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null or trade_private.tradarr_staff_authorised() is distinct from true then
    raise exception 'Verified administrator session required' using errcode = '42501';
  end if;
  if p_since is null or p_since not between 0 and 1024 then
    raise exception 'Invalid test cursor' using errcode = '22023';
  end if;
  return trade_private.inline_test_snapshot(v_owner, p_since);
end;
$$;
create function public.tradarr_inline_test_write(p_id text, p_expected integer, p_operation_id uuid, p_change jsonb, p_since integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
  v_receipt trade_private.inline_test_events%rowtype;
  v_latest integer;
  v_revision integer;
  v_stage text;
  v_kind text := p_change->>'kind';
  v_next text := p_change->>'stage';
begin
  if v_owner is null or trade_private.tradarr_staff_authorised() is distinct from true then
    raise exception 'Verified administrator session required' using errcode = '42501';
  end if;
  if not coalesce(p_id ~ '^inline-test:(mixed|urgent|flexible|on-my-way|street-run|opportunities):TEST-20(0[1-9]|1[0-3])$',false)
      or p_expected is null or p_expected not between 0 and 64 or p_operation_id is null
      or p_since is null or p_since not between 0 and 1024
      or jsonb_typeof(p_change) is distinct from 'object' or octet_length(p_change::text) > 12500
      or not coalesce(v_kind in ('stage','eta','reply'),false) then
    raise exception 'Invalid test operation' using errcode = '22023';
  end if;
  if (v_kind = 'stage' and (p_change - array['kind','stage'] <> '{}'::jsonb
       or not coalesce(v_next in ('booked','en_route','arrived','in_progress','completed','cancelled'),false)))
    or (v_kind = 'eta' and (p_change - array['kind','minutes'] <> '{}'::jsonb
       or jsonb_typeof(p_change->'minutes') is distinct from 'number'
       or not coalesce(p_change->>'minutes' ~ '^([1-9][0-9]?|1[0-9]{2}|2[0-3][0-9]|240)$',false)))
    or (v_kind = 'reply' and (p_change - array['kind','role','body'] <> '{}'::jsonb
       or not coalesce(p_change->>'role' in ('customer','tradesperson'),false)
       or jsonb_typeof(p_change->'body') is distinct from 'string'
       or char_length(btrim(p_change->>'body')) not between 1 and 1000)) then
    raise exception 'Invalid test operation' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text, 1926120622));
  select * into v_receipt from trade_private.inline_test_events e where e.owner_id = v_owner and e.operation_id = p_operation_id;
  if found then
    if v_receipt.fixture_id <> p_id or v_receipt.fixture_revision <> p_expected + 1 or v_receipt.change <> p_change then
      raise exception 'Operation ID already used' using errcode = '22023';
    end if;
    return jsonb_build_object('applied',true) || trade_private.inline_test_snapshot(v_owner, p_since);
  end if;
  select coalesce(max(e.seq),0) into v_latest from trade_private.inline_test_events e where e.owner_id = v_owner;
  select coalesce(max(e.fixture_revision),0) into v_revision from trade_private.inline_test_events e
    where e.owner_id = v_owner and e.fixture_id = p_id;
  if v_revision <> p_expected then
    return jsonb_build_object('applied',false) || trade_private.inline_test_snapshot(v_owner, p_since);
  end if;
  if v_revision >= 64 or v_latest >= 1024 then
    raise exception 'Private test storage limit reached' using errcode = '54000';
  end if;
  select case when e.change->>'kind' = 'eta' then 'en_route' else e.change->>'stage' end into v_stage
    from trade_private.inline_test_events e where e.owner_id = v_owner and e.fixture_id = p_id
      and e.change->>'kind' in ('stage','eta') order by e.fixture_revision desc limit 1;
  v_stage := coalesce(v_stage, (array['posted','offer','quote','visit','booked','en_route','arrived','in_progress',
    'completed','invoice','paid','cancelled','expired'])[right(p_id,2)::integer]);
  if (v_kind = 'reply' and v_stage in ('cancelled','expired'))
    or (v_kind = 'eta' and v_stage not in ('booked','en_route'))
    or (v_kind = 'stage' and not (
       (v_stage in ('posted','offer','quote','visit') and v_next in ('booked','cancelled'))
       or (v_stage = 'booked' and v_next = 'en_route')
       or (v_stage = 'en_route' and v_next = 'arrived')
       or (v_stage = 'arrived' and v_next in ('in_progress','completed'))
       or (v_stage = 'in_progress' and v_next = 'completed'))) then
    raise exception 'Test job no longer allows this action' using errcode = '22023';
  end if;
  insert into trade_private.inline_test_events (owner_id, seq, fixture_id, fixture_revision, operation_id, change)
    values (v_owner, v_latest + 1, p_id, v_revision + 1, p_operation_id, p_change);
  return jsonb_build_object('applied',true) || trade_private.inline_test_snapshot(v_owner, p_since);
end;
$$;
revoke all on function public.tradarr_inline_test_read(integer), public.tradarr_inline_test_write(text, integer, uuid, jsonb, integer)
  from public, anon, authenticated, service_role;
grant execute on function public.tradarr_inline_test_read(integer), public.tradarr_inline_test_write(text, integer, uuid, jsonb, integer)
  to authenticated;
commit;
