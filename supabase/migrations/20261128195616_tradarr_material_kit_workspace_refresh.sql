create trigger tradarr_material_kit_workspace after insert or update or delete on public.trade_material_kits for each row execute function trade_private.tradarr_invalidate_workspace();
