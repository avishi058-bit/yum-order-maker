ALTER TABLE public.restaurant_status ADD COLUMN website_opened_at timestamptz NULL, ADD COLUMN closed_tonight_date date NULL;
GRANT SELECT (website_opened_at, closed_tonight_date) ON public.restaurant_status TO anon, authenticated;
CREATE FUNCTION public.record_website_evening_open() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.website_open IS FALSE AND NEW.website_open IS TRUE THEN
    NEW.website_opened_at := now();
    NEW.closed_tonight_date := NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.record_website_evening_open() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_website_evening_open() TO service_role;
CREATE TRIGGER record_website_evening_open BEFORE UPDATE ON public.restaurant_status FOR EACH ROW EXECUTE FUNCTION public.record_website_evening_open();
ALTER TABLE public.site_settings ADD COLUMN hours_overrides jsonb NOT NULL DEFAULT '{}'::jsonb;
GRANT SELECT (hours_overrides) ON public.site_settings TO anon, authenticated;
UPDATE public.site_settings SET hours_overrides = hours_overrides || '{"2026-12-12":{"open":true,"from":"19:30","to":"00:00"}}'::jsonb;