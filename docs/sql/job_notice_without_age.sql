-- NOT RUN. The owner notice of a new job application no longer states an age that was not asked
-- (the form stores town "לא נשאל" and the minimum age; see src/lib/jobApplication.ts).
create or replace function public.notify_staff_job_application() returns trigger language plpgsql security definer set search_path = public as $$
begin
 begin
  perform public.staff_send_messages((select coalesce(jsonb_agg(jsonb_build_object('staff_id',s.id,'tag','job-application-' || new.id,'title','פנייה חדשה לעבודה','body',new.full_name || case when new.city = 'לא נשאל' then '' else ', גיל ' || new.age end,'url','/staff?tab=manage')), '[]'::jsonb) from public.staff_members s where s.is_owner and s.active));
 exception when others then null;
 end;
 return new;
end; $$;
