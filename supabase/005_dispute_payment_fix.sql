-- =========================================================
-- SEASONLY MIGRATION 005
-- If a problem is resolved before the homeowner paid, send the job back to
-- "completed" so it still gets approved and paid (instead of closing it unpaid).
-- =========================================================
create or replace function public.respond_dispute(p_job_id uuid, p_status text, p_response text)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_homeowner uuid;
  v_paid boolean;
begin
  if public.job_role(p_job_id) is distinct from 'company' then
    raise exception 'Only the booked company can respond.';
  end if;
  if p_status not in ('redo_scheduled', 'refunded', 'resolved') then
    raise exception 'Invalid response.';
  end if;

  update public.disputes
     set status = p_status,
         company_response = nullif(trim(p_response), ''),
         resolved_at = case when p_status = 'redo_scheduled' then null else now() end
   where job_id = p_job_id and status = 'open';
  if not found then
    raise exception 'There is no open problem report for this job.';
  end if;

  v_paid := exists (select 1 from public.payments where job_id = p_job_id);

  update public.job_requests
     set status = case
           when p_status = 'redo_scheduled' then 'matched'
           when v_paid then 'confirmed'
           else 'completed'
         end,
         confirmed_at = case when p_status <> 'redo_scheduled' and v_paid then now() else null end,
         en_route_at = case when p_status = 'redo_scheduled' then null else en_route_at end,
         on_site_at = case when p_status = 'redo_scheduled' then null else on_site_at end,
         completed_at = case when p_status = 'redo_scheduled' then null else completed_at end
   where id = p_job_id
   returning homeowner_id into v_homeowner;

  perform public.notify(v_homeowner,
    case p_status when 'redo_scheduled' then 'Re-do scheduled' when 'refunded' then 'Refund issued' else 'Problem resolved' end,
    coalesce(nullif(trim(p_response), ''), 'The company responded to your report.'), '/jobs/' || p_job_id);
end;
$$;
