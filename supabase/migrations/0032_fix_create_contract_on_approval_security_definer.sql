-- create_contract_on_approval() runs as a trigger on approval_requests, but
-- the UPDATE that fires it is performed by whichever role changes the
-- status — typically the Finance Approver approving/rejecting, not a PM.
-- Without SECURITY DEFINER, the trigger's own INSERT into contracts and
-- UPDATE of rfp_vendor_entries run under the FA's session and are rejected
-- by RLS policies that require is_pm(). Marking it SECURITY DEFINER lets
-- the trigger perform these system-level side effects regardless of which
-- role triggered the status change, matching the pattern already used by
-- handle_new_user().

create or replace function public.create_contract_on_approval()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_rfp public.rfps%rowtype;
begin
  if new.status = 'approved' and old.status = 'pending' then
    select * into v_rfp from public.rfps where id = new.rfp_id;

    insert into public.contracts (
      org_id, rfp_id, vendor_account_id, approval_request_id,
      title, start_date, end_date, currency
    ) values (
      new.org_id, new.rfp_id, new.vendor_account_id, new.id,
      v_rfp.title || ' — Contract',
      current_date,
      current_date + interval '1 year',
      coalesce((select currency from public.organisations where id = new.org_id), 'USD')
    );

    update public.rfp_vendor_entries
    set status = 'contracted'
    where rfp_id = new.rfp_id and vendor_account_id = new.vendor_account_id;
  end if;

  return new;
end;
$$;
