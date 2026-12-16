-- 16.12.2026: a courier signs up with a valid driving license photo and one or
-- two licence plates only (no ID card or insurance photo). Approving a courier
-- now needs the agreement and the driving license photo.
-- Run on the live database only together with the code change, after the owner's OK.
CREATE OR REPLACE FUNCTION public.courier_approval_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if new.status = 'approved' and old.status = 'pending' then
    if not exists (select 1 from public.courier_agreements a where a.courier_id = new.id) then
      raise exception 'agreement_missing';
    end if;
    if not exists (select 1 from public.courier_documents d
        where d.courier_id = new.id and d.kind = 'driving_license') then
      raise exception 'documents_missing';
    end if;
  end if;
  return new;
end $function$;
