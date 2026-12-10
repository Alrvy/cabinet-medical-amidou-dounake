-- Appliquer après 002_roles_patients.sql. Aucune modification des tables existantes.
begin;

create table if not exists public.examens_imagerie (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  type_examen text not null check (type_examen in ('radiographie', 'echographie')),
  libelle text not null check (char_length(btrim(libelle)) between 1 and 160),
  date_examen date,
  statut text not null default 'demande' check (statut in ('demande', 'realise', 'annule')),
  indication text check (char_length(indication) <= 2000),
  compte_rendu text check (char_length(compte_rendu) <= 8000),
  cree_le timestamptz not null default now(),
  check (statut <> 'realise' or date_examen is not null)
);

create index if not exists examens_imagerie_patient_idx
  on public.examens_imagerie (patient_id, cree_le desc, id desc);

alter table public.examens_imagerie enable row level security;
revoke all on public.examens_imagerie from public, anon, authenticated;
grant select on public.examens_imagerie to authenticated;
grant insert (patient_id, type_examen, libelle, date_examen, statut, indication, compte_rendu)
  on public.examens_imagerie to authenticated;
grant update (type_examen, libelle, date_examen, statut, indication, compte_rendu)
  on public.examens_imagerie to authenticated;

drop policy if exists "imagerie - lecture soignants" on public.examens_imagerie;
create policy "imagerie - lecture soignants" on public.examens_imagerie for select to authenticated
  using (public.a_role('admin','medecin','infirmier'));
drop policy if exists "imagerie - création" on public.examens_imagerie;
create policy "imagerie - création" on public.examens_imagerie for insert to authenticated
  with check (public.a_role('admin','medecin'));
drop policy if exists "imagerie - modification" on public.examens_imagerie;
create policy "imagerie - modification" on public.examens_imagerie for update to authenticated
  using (public.a_role('admin','medecin')) with check (public.a_role('admin','medecin'));

drop trigger if exists journal_examens_imagerie on public.examens_imagerie;
create trigger journal_examens_imagerie after insert or update or delete on public.examens_imagerie
  for each row execute function public.journaliser();

commit;
