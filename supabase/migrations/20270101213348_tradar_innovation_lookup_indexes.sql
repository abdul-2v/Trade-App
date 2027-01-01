-- Cover foreign-key cascades and active listing lookup without touching existing jobs or user records.
create index if not exists innovation_invites_record_fk on public.tradar_innovation_invites(record_id);
create index if not exists innovation_invites_claimed_fk on public.tradar_innovation_invites(claimed_by);
create index if not exists innovation_surplus_seller_fk on public.tradar_innovation_surplus(seller_id);
create index if not exists innovation_surplus_active_expiry on public.tradar_innovation_surplus(expires_at) where active;
