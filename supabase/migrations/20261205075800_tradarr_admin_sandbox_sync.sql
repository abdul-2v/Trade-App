begin;
-- Only the existing verified staff + live AAL2 check opens this private
-- store. Nothing is written to jobs, offers, messages, billing or outboxes.
create table trade_private.admin_sandbox_states (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null check (revision between 1 and 9007199254740991),
  state jsonb not null
);
create table trade_private.admin_sandbox_receipts (
  owner_id uuid not null references auth.users(id) on delete cascade,
  operation_id uuid not null,
  expected_revision bigint not null,
  applied_revision bigint not null,
  state_hash bytea not null,
  primary key (owner_id, operation_id),
  unique (owner_id, applied_revision)
);
alter table trade_private.admin_sandbox_states enable row level security;
alter table trade_private.admin_sandbox_receipts enable row level security;
revoke all on table trade_private.admin_sandbox_states, trade_private.admin_sandbox_receipts
  from public, anon, authenticated, service_role;

create function trade_private.admin_sandbox_valid(p_state jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  j jsonb;
  m jsonb;
  k text;
  ids text[] := array[]::text[];
  stages constant text[] := array['posted','offer','quote','visit','booked','en_route','arrived','in_progress','completed','invoice','paid','cancelled','expired'];
begin
  if jsonb_typeof(p_state) is distinct from 'object' or octet_length(p_state::text) > 262144 then return false; end if;
  if (p_state - 'jobs') <> '{}'::jsonb or jsonb_typeof(p_state->'jobs') is distinct from 'array' then return false; end if;
  if jsonb_array_length(p_state->'jobs') <> 13 then return false; end if;
  for j in select value from jsonb_array_elements(p_state->'jobs') loop
    if jsonb_typeof(j) is distinct from 'object' then return false; end if;
    if j - array['id','stage','title','trade','area','customer','business','summary','messages','amountPence','depositPence'] <> '{}'::jsonb then return false; end if;
    if coalesce(j->>'id','') !~ '^TEST-20(0[1-9]|1[0-3])$' or (j->>'id') = any(ids) then return false; end if;
    ids := array_append(ids,j->>'id');
    if not coalesce(j->>'stage' = any(stages),false) then return false; end if;
    foreach k in array array['title','trade','area','customer','business','summary'] loop
      if jsonb_typeof(j->k) is distinct from 'string' or not (char_length(btrim(j->>k)) between 1 and 1200) then return false; end if;
    end loop;
    if jsonb_typeof(j->'amountPence') is distinct from 'null'
       and (jsonb_typeof(j->'amountPence') is distinct from 'number' or coalesce(j->>'amountPence','') !~ '^[0-9]{1,9}$') then return false; end if;
    if j ? 'depositPence' and (jsonb_typeof(j->'depositPence') is distinct from 'number'
       or coalesce(j->>'depositPence','') !~ '^[0-9]{1,9}$') then return false; end if;
    if jsonb_typeof(j->'messages') is distinct from 'array' then return false; end if;
    if not (jsonb_array_length(j->'messages') between 1 and 120) then return false; end if;
    for m in select value from jsonb_array_elements(j->'messages') loop
      if jsonb_typeof(m) is distinct from 'object' then return false; end if;
      if m - array['from','text','time'] <> '{}'::jsonb
       or not coalesce(m->>'from' in ('customer','tradesperson','system'),false)
       or jsonb_typeof(m->'text') is distinct from 'string'
       or not (char_length(btrim(m->>'text')) between 1 and 1000)
       or jsonb_typeof(m->'time') is distinct from 'string'
       or not (char_length(m->>'time') between 1 and 64) then return false; end if;
    end loop;
  end loop;
  return true;
end;
$$;
revoke all on function trade_private.admin_sandbox_valid(jsonb) from public, anon, authenticated, service_role;

create function public.tradarr_admin_sandbox_read()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
  v_row trade_private.admin_sandbox_states%rowtype;
begin
  if v_owner is null or trade_private.tradarr_staff_authorised() is distinct from true then
    raise exception 'Verified administrator session required' using errcode = '42501';
  end if;
  select s.* into v_row from trade_private.admin_sandbox_states s where s.owner_id = v_owner;
  return jsonb_build_object('revision',coalesce(v_row.revision,0),'state',v_row.state);
end;
$$;
create function public.tradarr_admin_sandbox_write(p_expected_revision bigint,p_state jsonb,p_operation_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
  v_row trade_private.admin_sandbox_states%rowtype;
  v_receipt trade_private.admin_sandbox_receipts%rowtype;
  v_hash bytea;
begin
  if v_owner is null or trade_private.tradarr_staff_authorised() is distinct from true then
    raise exception 'Verified administrator session required' using errcode = '42501';
  end if;
  if p_expected_revision is null or p_expected_revision < 0 or p_operation_id is null or not trade_private.admin_sandbox_valid(p_state) then
    raise exception 'Invalid sandbox update' using errcode = '22023';
  end if;
  v_hash := sha256(convert_to(p_state::text,'UTF8'));
  -- Serializes same-owner first-write, revision and receipt decisions, even
  -- when no state row has been created yet. Other administrators stay separate.
  perform pg_advisory_xact_lock(hashtextextended(v_owner::text,592611057));
  select s.* into v_row from trade_private.admin_sandbox_states s where s.owner_id = v_owner;
  select r.* into v_receipt from trade_private.admin_sandbox_receipts r
    where r.owner_id = v_owner and r.operation_id = p_operation_id;
  if found then
    if v_receipt.expected_revision <> p_expected_revision or v_receipt.state_hash <> v_hash then
      raise exception 'Sandbox operation ID already used for a different update' using errcode = '22023';
    end if;
    return jsonb_build_object('applied',true,'revision',v_row.revision,'state',v_row.state);
  end if;
  if coalesce(v_row.revision,0) <> p_expected_revision then
    return jsonb_build_object('applied',false,'revision',coalesce(v_row.revision,0),'state',v_row.state);
  end if;
  insert into trade_private.admin_sandbox_states(owner_id,revision,state)
    values (v_owner,p_expected_revision+1,p_state)
    on conflict(owner_id) do update set revision=excluded.revision,state=excluded.state
    returning * into v_row;
  insert into trade_private.admin_sandbox_receipts(owner_id,operation_id,expected_revision,applied_revision,state_hash)
    values(v_owner,p_operation_id,p_expected_revision,v_row.revision,v_hash);
  delete from trade_private.admin_sandbox_receipts r
    where r.owner_id=v_owner and r.applied_revision<=v_row.revision-256;
  return jsonb_build_object('applied',true,'revision',v_row.revision,'state',v_row.state);
end;
$$;
revoke all on function public.tradarr_admin_sandbox_read(), public.tradarr_admin_sandbox_write(bigint,jsonb,uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.tradarr_admin_sandbox_read(), public.tradarr_admin_sandbox_write(bigint,jsonb,uuid)
  to authenticated;
commit;
