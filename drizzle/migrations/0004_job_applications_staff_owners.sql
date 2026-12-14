ALTER TABLE public.job_applications
 ADD COLUMN evening_available boolean NOT NULL DEFAULT false,
 ADD COLUMN noon_available boolean NOT NULL DEFAULT false,
 ADD COLUMN occupation text NOT NULL DEFAULT 'אין עיסוק נוסף',
 ADD COLUMN occupation_other text NULL,
 ADD CONSTRAINT job_applications_age_recruitment_check CHECK (age >= 16 AND age <= 70),
 ADD CONSTRAINT job_applications_occupation_check CHECK (occupation IN ('לימודים / סטודנט','עבודה במשרה מלאה','חצי משרה','עבודה נוספת','אין עיסוק נוסף','אחר')),
 ADD CONSTRAINT job_applications_occupation_other_check CHECK ((occupation <> 'אחר' AND occupation_other IS NULL) OR (occupation = 'אחר' AND occupation_other IS NOT NULL AND char_length(btrim(occupation_other)) BETWEEN 1 AND 80));
ALTER TABLE public.job_applications ALTER COLUMN city SET DEFAULT 'לא נדרש', ALTER COLUMN available_days SET DEFAULT ARRAY['ראשון']::text[], ALTER COLUMN preferred_role SET DEFAULT 'לא משנה לי';
COMMENT ON COLUMN public.job_applications.city IS 'DEPRECATED: recruitment no longer requests city';
COMMENT ON COLUMN public.job_applications.available_days IS 'DEPRECATED: replaced by evening_available and noon_available';
COMMENT ON COLUMN public.job_applications.preferred_role IS 'DEPRECATED: replaced by occupation and occupation_other';
CREATE FUNCTION public.staff_owner_job_applications(p_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.staff_owner_by_token(p_token);
 RETURN (SELECT coalesce(jsonb_agg(jsonb_build_object('id',j.id,'full_name',j.full_name,'phone',j.phone,'age',j.age,'evening_available',j.evening_available,'noon_available',j.noon_available,'occupation',j.occupation,'occupation_other',j.occupation_other,'about',j.about,'status',j.status,'created_at',j.created_at) ORDER BY j.created_at DESC), '[]'::jsonb) FROM public.job_applications j);
END; $$;
CREATE FUNCTION public.staff_owner_job_application_update(p_token text,p_application_id uuid,p_action text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 PERFORM public.staff_owner_by_token(p_token);
 IF p_action = 'done' THEN UPDATE public.job_applications SET status='done' WHERE id=p_application_id;
 ELSIF p_action = 'delete' THEN DELETE FROM public.job_applications WHERE id=p_application_id;
 ELSE RAISE EXCEPTION 'invalid_action'; END IF;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
END; $$;
REVOKE ALL ON FUNCTION public.staff_owner_job_applications(text), public.staff_owner_job_application_update(text,uuid,text) FROM public;
GRANT EXECUTE ON FUNCTION public.staff_owner_job_applications(text), public.staff_owner_job_application_update(text,uuid,text) TO anon,authenticated;
CREATE FUNCTION public.notify_staff_job_application() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 BEGIN
  PERFORM public.staff_send_messages((SELECT coalesce(jsonb_agg(jsonb_build_object('staff_id',s.id,'tag','job-application-' || NEW.id,'title','פנייה חדשה לעבודה','body',NEW.full_name || ', גיל ' || NEW.age,'url','/staff?tab=manage')), '[]'::jsonb) FROM public.staff_members s WHERE s.is_owner AND s.active));
 EXCEPTION WHEN OTHERS THEN NULL;
 END;
 RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.notify_staff_job_application() FROM public,anon,authenticated;
CREATE TRIGGER job_application_staff_notification AFTER INSERT ON public.job_applications FOR EACH ROW EXECUTE FUNCTION public.notify_staff_job_application();