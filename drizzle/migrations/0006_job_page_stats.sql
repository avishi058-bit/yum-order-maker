CREATE TABLE IF NOT EXISTS public.job_page_events (
 visitor_id uuid NOT NULL,
 event text NOT NULL CHECK (event IN ('view','start','submit')),
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (visitor_id, event)
);
COMMENT ON TABLE public.job_page_events IS 'Anonymous funnel counts for /jobs: a random per-browser id only, never names or phones';
REVOKE ALL ON public.job_page_events FROM anon, authenticated;
GRANT ALL ON public.job_page_events TO service_role;
ALTER TABLE public.job_page_events ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.record_job_page_event(p_visitor uuid, p_event text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF p_visitor IS NULL OR p_event NOT IN ('view','start','submit') THEN RETURN; END IF; IF (SELECT count(*) FROM public.job_page_events WHERE created_at > now() - interval '1 minute') >= 300 THEN RETURN; END IF; INSERT INTO public.job_page_events(visitor_id, event) VALUES (p_visitor, p_event) ON CONFLICT DO NOTHING; END; $$;
REVOKE ALL ON FUNCTION public.record_job_page_event(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_job_page_event(uuid, text) TO anon, authenticated;
CREATE OR REPLACE FUNCTION public.staff_owner_job_page_stats(p_token text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.staff_owner_by_token(p_token); RETURN (SELECT jsonb_build_object('views',count(*) FILTER (WHERE event='view'),'started',count(*) FILTER (WHERE event='start'),'submitted',count(*) FILTER (WHERE event='submit')) FROM public.job_page_events); END; $$;
REVOKE ALL ON FUNCTION public.staff_owner_job_page_stats(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.staff_owner_job_page_stats(text) TO anon, authenticated;
