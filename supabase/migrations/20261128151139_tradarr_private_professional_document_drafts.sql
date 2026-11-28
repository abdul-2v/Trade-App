-- Private editable document drafts. Not issued contracts, signatures or certificates.
create table public.tradarr_document_drafts(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 workspace_role text not null check(workspace_role in ('tradesperson','customer')),
 template_id text not null check(template_id ~ '^[a-z][a-z0-9-]{0,63}$'),
 template_version text not null check(length(template_version) between 1 and 32),
 title text not null check(length(btrim(title)) between 1 and 180),
 payload jsonb not null default '{}'::jsonb check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=200000),
 revision integer not null default 1 check(revision>=1),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index tradarr_document_drafts_owner_recent on public.tradarr_document_drafts(owner_id,workspace_role,updated_at desc,id desc);
alter table public.tradarr_document_drafts enable row level security;
revoke all on public.tradarr_document_drafts from public,anon,authenticated;
grant select,delete on public.tradarr_document_drafts to authenticated;
grant insert (owner_id,workspace_role,template_id,template_version,title,payload) on public.tradarr_document_drafts to authenticated;
grant update (template_version,title,payload,revision) on public.tradarr_document_drafts to authenticated;
create policy tradarr_doc_draft_read on public.tradarr_document_drafts for select to authenticated using (owner_id=(select auth.uid()));
create policy tradarr_doc_draft_insert on public.tradarr_document_drafts for insert to authenticated with check (owner_id=(select auth.uid()));
create policy tradarr_doc_draft_update on public.tradarr_document_drafts for update to authenticated using (owner_id=(select auth.uid())) with check (owner_id=(select auth.uid()));
create policy tradarr_doc_draft_delete on public.tradarr_document_drafts for delete to authenticated using (owner_id=(select auth.uid()));
create function trade_private.tradarr_document_draft_guard() returns trigger
language plpgsql set search_path='' as $$
declare x record;
begin
 if tg_op='UPDATE' then
  if new.revision<>old.revision+1 then raise exception 'Draft changed on another device. Reopen the newest version.' using errcode='40001';end if;
  new.updated_at:=now();
 end if;
 if jsonb_typeof(new.payload)<>'object' then raise exception 'Invalid draft payload' using errcode='22023';end if;
 for x in select key,value from jsonb_each(new.payload) loop
  if x.key !~ '^[A-Za-z][A-Za-z0-9_]{0,63}$' or jsonb_typeof(x.value)<>'string' or length(x.value#>>'{}')>4000 then
   raise exception 'Invalid draft field' using errcode='22023';
  end if;
 end loop;
 if (select count(*) from jsonb_object_keys(new.payload))>150 then raise exception 'Too many draft fields' using errcode='22023';end if;
 return new;
end $$;
revoke all on function trade_private.tradarr_document_draft_guard() from public,anon,authenticated;
create trigger tradarr_doc_draft_guard before insert or update on public.tradarr_document_drafts for each row execute function trade_private.tradarr_document_draft_guard();
create function trade_private.tradarr_document_draft_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform trade_private.tradarr_touch_workspace(case when tg_op='DELETE' then old.owner_id else new.owner_id end);
 return null;
exception when others then raise warning 'Document draft refresh delayed (SQLSTATE %)',sqlstate;return null;
end $$;
revoke all on function trade_private.tradarr_document_draft_revision() from public,anon,authenticated;
create trigger tradarr_doc_draft_revision after insert or update or delete on public.tradarr_document_drafts for each row execute function trade_private.tradarr_document_draft_revision();
