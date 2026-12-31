-- Every active employee can clock in and out, even without an assignment.
-- A clock-in is linked to the current shift only when that employee is assigned.
-- The owner appears only when assigned to the current shift or already clocked in.

create or replace function public.kitchen_staff_today()
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_shift public.staff_shifts;
  v_people jsonb;
begin
  if not (public.has_role(auth.uid(), 'kitchen'::app_role) or public.has_role(auth.uid(), 'admin'::app_role)) then
    raise exception 'forbidden';
  end if;
  v_shift := public.staff_current_shift();
  with people as (
    select m.*
    from public.staff_members m
    where m.active
      and (
        not m.is_owner
        or exists (
          select 1 from public.staff_shift_assignments a
          where a.shift_id = v_shift.id and a.staff_id = m.id
        )
        or exists (
          select 1 from public.staff_time_entries e
          where e.staff_id = m.id and e.clock_out is null
        )
      )
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', p.id,
      'name', p.display_name,
      'is_owner', p.is_owner,
      'open_since', (select e.clock_in from public.staff_time_entries e where e.staff_id = p.id and e.clock_out is null),
      'pending_early', exists (select 1 from public.staff_early_requests q where q.staff_id = p.id and q.status = 'pending'),
      'month_minutes', public.staff_month_minutes(p.id)
    ) order by p.is_owner, p.sort_order, p.display_name), '[]'::jsonb)
  into v_people
  from people p;

  return jsonb_build_object(
    'shift', case when v_shift.id is null then null else jsonb_build_object(
      'id', v_shift.id, 'date', v_shift.shift_date, 'starts_at', v_shift.starts_at, 'ends_at', v_shift.ends_at) end,
    'people', v_people);
end $$;

create or replace function public.kitchen_staff_toggle(p_staff_id uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_open public.staff_time_entries;
  v_shift public.staff_shifts;
  v_member public.staff_members;
  v_need uuid;
begin
  if not (public.has_role(auth.uid(), 'kitchen'::app_role) or public.has_role(auth.uid(), 'admin'::app_role)) then
    raise exception 'forbidden';
  end if;
  select * into v_member from public.staff_members where id = p_staff_id and active;
  if v_member.id is null then raise exception 'not found'; end if;
  select * into v_open from public.staff_time_entries where staff_id = p_staff_id and clock_out is null;
  v_shift := public.staff_current_shift();
  if v_open.id is not null then
    if now() - v_open.clock_in < interval '1 minute' then
      return jsonb_build_object('state', 'in', 'since', v_open.clock_in);
    end if;
    if not v_member.is_owner and v_shift.id is not null then
      perform public.staff_tasks_ensure(v_shift.shift_date);
      select r.id into v_need from public.staff_task_runs r
       where r.shift_date = v_shift.shift_date and r.kind = 'supplier_count' and r.done_at is null
         and exists (select 1 from public.staff_suppliers su where su.id = r.supplier and su.count_required) limit 1;
      if v_need is not null then return jsonb_build_object('state', 'need_count', 'run_id', v_need); end if;
    end if;
    update public.staff_time_entries set clock_out = now() where id = v_open.id;
    return jsonb_build_object('state', 'out');
  end if;
  -- An unassigned employee clocks in without a shift link and without an early request.
  if v_shift.id is not null and not exists (
    select 1 from public.staff_shift_assignments a
    where a.shift_id = v_shift.id and a.staff_id = p_staff_id
  ) then
    v_shift.id := null;
  end if;
  if not v_member.is_owner and v_shift.id is not null and now() < v_shift.starts_at - interval '10 minutes' then
    if not exists (select 1 from public.staff_early_requests where staff_id = p_staff_id and shift_id = v_shift.id and status = 'pending') then
      insert into public.staff_early_requests(staff_id, shift_id) values (p_staff_id, v_shift.id);
      perform public.staff_send_messages((select coalesce(jsonb_agg(jsonb_build_object('staff_id', o.id, 'tag', 'early-' || v_shift.id,
        'title', v_member.display_name || ' רוצה להיכנס מוקדם',
        'body', 'המשמרת מתחילה ב-' || to_char(v_shift.starts_at at time zone 'Asia/Jerusalem', 'HH24:MI') || '. מאשרים בדף הסידור.',
        'url', '/admin/shifts')), '[]'::jsonb) from public.staff_members o where o.is_owner and o.active));
    end if;
    return jsonb_build_object('state', 'pending');
  end if;
  update public.staff_early_requests set status = 'superseded', decided_at = now()
   where staff_id = p_staff_id and status = 'pending';
  insert into public.staff_time_entries(staff_id, shift_id) values (p_staff_id, v_shift.id);
  return jsonb_build_object('state', 'in', 'since', now());
end $$;
