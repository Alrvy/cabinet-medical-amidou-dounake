-- Âge déclaré au moment de la saisie. Les dates historiques restent disponibles.
begin;

alter table public.patients
  add column if not exists age_mois smallint
    check (age_mois between 0 and 1560);

commit;
