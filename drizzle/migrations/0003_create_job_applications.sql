CREATE TABLE public.job_applications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 100),
 phone text NOT NULL CHECK (phone ~ '^05[0-9]{8}$'),
 age int NOT NULL CHECK (age BETWEEN 15 AND 80),
 city text NOT NULL CHECK (char_length(btrim(city)) BETWEEN 2 AND 80),
 available_days text[] NOT NULL CHECK (cardinality(available_days) BETWEEN 1 AND 6 AND available_days <@ ARRAY['ראשון','שני','שלישי','רביעי','חמישי','מוצאי שבת']::text[] AND array_position(available_days, NULL) IS NULL),
 preferred_role text NOT NULL CHECK (preferred_role IN ('מטבח','קופה והגשה','שליחויות','לא משנה לי')),
 about text NULL CHECK (char_length(about) <= 500),
 status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','done')),
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE, DELETE ON public.job_applications TO authenticated;
GRANT ALL ON public.job_applications TO service_role;
REVOKE ALL ON public.job_applications FROM anon;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view job applications" ON public.job_applications FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update job applications" ON public.job_applications FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete job applications" ON public.job_applications FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX job_applications_created_at_idx ON public.job_applications (created_at DESC);