-- Courier sign-up with the owner's agreement ("הסכם שליח עצמאי", 10.12.2026).
-- A courier fills his details, reads the agreement (initials per page), ticks
-- the 4 confirmations of section 14, signs 3 times (main, section 7, section 9)
-- and uploads the documents of appendix A. Only then the owner can approve
-- him, and only approved couriers get delivery offers (unchanged).
-- Documents are kept as compressed images inside the database (no public
-- storage), readable only by the courier himself and the admin.

create table if not exists public.courier_agreements (
  courier_id uuid primary key references public.couriers(id) on delete cascade,
  user_id uuid not null,
  agreement_version text not null,
  full_name text not null check (length(trim(full_name)) between 2 and 80),
  id_number text not null check (id_number ~ '^\d{5,9}$'),
  address text not null check (length(trim(address)) between 3 and 200),
  phone text not null check (phone ~ '^05\d{8}$'),
  vehicle_plate text check (vehicle_plate is null or length(vehicle_plate) <= 20),
  business_number text check (business_number is null or business_number ~ '^\d{5,9}$'),
  initials text not null check (length(trim(initials)) between 1 and 10),
  pages_initialed int not null check (pages_initialed = 3),
  confirmations jsonb not null,
  -- Plain base64 images only (they are shown to the admin).
  signature text not null check (signature ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' and length(signature) < 400000),
  signature_s7 text not null check (signature_s7 ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' and length(signature_s7) < 400000),
  signature_s9 text not null check (signature_s9 ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' and length(signature_s9) < 400000),
  user_agent text,
  signed_at timestamptz not null default now()
);
alter table public.courier_agreements enable row level security;

create table if not exists public.courier_documents (
  id uuid primary key default gen_random_uuid(),
  courier_id uuid not null references public.couriers(id) on delete cascade,
  user_id uuid not null,
  kind text not null check (kind in ('id_card', 'driving_license', 'compulsory_insurance', 'third_party_insurance', 'business_certificate')),
  image text not null check (image ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$' and length(image) < 3000000),
  created_at timestamptz not null default now()
);
create index if not exists courier_documents_courier on public.courier_documents (courier_id);
alter table public.courier_documents enable row level security;

-- The courier: only his own rows, only while he is still pending.
drop policy if exists "courier agreement self insert" on public.courier_agreements;
create policy "courier agreement self insert" on public.courier_agreements for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.couriers c
              where c.id = courier_id and c.user_id = auth.uid() and c.status = 'pending'));
drop policy if exists "courier agreement read" on public.courier_agreements;
create policy "courier agreement read" on public.courier_agreements for select to authenticated
  using (user_id = auth.uid() or public.has_role_admin(auth.uid()));
drop policy if exists "courier agreement admin delete" on public.courier_agreements;
create policy "courier agreement admin delete" on public.courier_agreements for delete to authenticated
  using (public.has_role_admin(auth.uid()));

drop policy if exists "courier documents self insert" on public.courier_documents;
create policy "courier documents self insert" on public.courier_documents for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.couriers c
              where c.id = courier_id and c.user_id = auth.uid() and c.status = 'pending'));
drop policy if exists "courier documents read" on public.courier_documents;
create policy "courier documents read" on public.courier_documents for select to authenticated
  using (user_id = auth.uid() or public.has_role_admin(auth.uid()));
drop policy if exists "courier documents delete" on public.courier_documents;
create policy "courier documents delete" on public.courier_documents for delete to authenticated
  using ((user_id = auth.uid() and exists (select 1 from public.couriers c where c.id = courier_id and c.status = 'pending'))
         or public.has_role_admin(auth.uid()));

-- No approval without a signed agreement and the 3 required documents
-- (couriers approved before this change keep their status).
create or replace function public.courier_approval_guard()
returns trigger language plpgsql security definer set search_path to 'public' as $f$
begin
  if new.status = 'approved' and old.status = 'pending' then
    if not exists (select 1 from public.courier_agreements a where a.courier_id = new.id) then
      raise exception 'agreement_missing';
    end if;
    if (select count(distinct kind) from public.courier_documents d
        where d.courier_id = new.id and d.kind in ('id_card', 'driving_license', 'compulsory_insurance')) < 3 then
      raise exception 'documents_missing';
    end if;
  end if;
  return new;
end $f$;
drop trigger if exists courier_approval_guard on public.couriers;
create trigger courier_approval_guard before update of status on public.couriers
  for each row execute function public.courier_approval_guard();
revoke execute on function public.courier_approval_guard() from public, anon, authenticated;

grant select, insert, delete on public.courier_agreements to authenticated;
grant select, insert, delete on public.courier_documents to authenticated;

revoke all on public.courier_agreements from anon;
revoke all on public.courier_documents from anon;
