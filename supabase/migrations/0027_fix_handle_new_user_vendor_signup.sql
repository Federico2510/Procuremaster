-- handle_new_user() (0022_functions.sql) assumed every new auth.users row is
-- an internal user (PM/DH/FA) and unconditionally inserted into profiles.
-- Vendor accounts (created via supabase.auth.admin.inviteUserByEmail during
-- vendor invite acceptance, Phase 6) have no role/org_id in their metadata,
-- so the original trigger crashed with a NOT NULL violation on profiles.
-- Vendors don't get a profiles row at all — they're linked to an existing
-- vendor_accounts row instead, so this now skips profile creation entirely
-- when no valid internal role is present.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_org_id   uuid;
  v_role     public.user_role;
  v_org_name text;
begin
  begin
    v_role := (new.raw_user_meta_data->>'role')::public.user_role;
  exception when invalid_text_representation then
    v_role := null;
  end;

  -- Not an internal PM/DH/FA signup (e.g. a vendor user) — nothing to do here.
  if v_role is null then
    return new;
  end if;

  v_org_name := new.raw_user_meta_data->>'org_name';
  v_org_id   := (new.raw_user_meta_data->>'org_id')::uuid;

  if v_role = 'procurement_manager' and v_org_id is null then
    insert into public.organisations (name, slug, currency)
    values (
      v_org_name,
      lower(regexp_replace(v_org_name, '[^a-zA-Z0-9]', '-', 'g')),
      coalesce(new.raw_user_meta_data->>'currency', 'USD')
    )
    returning id into v_org_id;
  end if;

  insert into public.profiles (id, org_id, full_name, role)
  values (
    new.id,
    v_org_id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    v_role
  );

  return new;
end;
$$;
