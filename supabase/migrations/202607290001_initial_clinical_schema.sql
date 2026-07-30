-- VIG Clínico - esquema inicial para Supabase/PostgreSQL.
-- Ejecutar una sola vez desde Supabase > SQL Editor.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  professional_license text not null default '',
  role text not null default 'physiotherapist'
    check (role in ('physiotherapist', 'administrator')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.patients (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  patient_code text not null,
  national_id text not null,
  first_names text not null,
  last_names text not null,
  birth_date date not null,
  sex_at_birth text not null,
  gender_identity text not null default '',
  marital_status text not null default '',
  education text not null default '',
  occupation text not null default '',
  phone text not null,
  email text not null default '',
  address text not null default '',
  city text not null default '',
  emergency_contact jsonb not null default '{}'::jsonb,
  caregiver jsonb not null default '{}'::jsonb,
  medical_background jsonb not null default '{}'::jsonb,
  reason_for_consult text not null,
  referral_source text not null default '',
  pain_scale smallint not null default 0 check (pain_scale between 0 and 10),
  functional_goals text not null default '',
  fall_history jsonb not null default '{}'::jsonb,
  vital_signs jsonb not null default '{}'::jsonb,
  consent boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  deleted_at timestamptz,
  constraint patients_owner_document_unique unique (owner_id, national_id),
  constraint patients_owner_code_unique unique (owner_id, patient_code)
);

create table if not exists public.assessment_sessions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references public.patients(id) on delete cascade,
  status text not null default 'draft'
    check (status in ('draft', 'finalized')),
  started_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  finalized_at timestamptz
);

create table if not exists public.module_results (
  id uuid primary key default gen_random_uuid(),
  assessment_id uuid not null references public.assessment_sessions(id) on delete cascade,
  patient_id uuid not null references public.patients(id) on delete cascade,
  module_key text not null,
  data jsonb not null default '{}'::jsonb,
  score_text text not null default '',
  interpretation text not null default '',
  recommendation text not null default '',
  updated_at timestamptz not null default timezone('utc', now()),
  constraint module_results_assessment_module_unique
    unique (assessment_id, module_key)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create index if not exists patients_owner_created_idx
  on public.patients(owner_id, created_at desc)
  where deleted_at is null;

create index if not exists assessment_sessions_patient_idx
  on public.assessment_sessions(patient_id, started_at desc);

create index if not exists module_results_patient_idx
  on public.module_results(patient_id, updated_at desc);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists patients_set_updated_at on public.patients;
create trigger patients_set_updated_at
before update on public.patients
for each row execute function public.set_updated_at();

drop trigger if exists assessment_sessions_set_updated_at on public.assessment_sessions;
create trigger assessment_sessions_set_updated_at
before update on public.assessment_sessions
for each row execute function public.set_updated_at();

drop trigger if exists module_results_set_updated_at on public.module_results;
create trigger module_results_set_updated_at
before update on public.module_results
for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;
alter table public.patients enable row level security;
alter table public.assessment_sessions enable row level security;
alter table public.module_results enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);

drop policy if exists "patients_select_own" on public.patients;
create policy "patients_select_own"
on public.patients for select
to authenticated
using ((select auth.uid()) = owner_id);

drop policy if exists "patients_insert_own" on public.patients;
create policy "patients_insert_own"
on public.patients for insert
to authenticated
with check ((select auth.uid()) = owner_id);

drop policy if exists "patients_update_own" on public.patients;
create policy "patients_update_own"
on public.patients for update
to authenticated
using ((select auth.uid()) = owner_id)
with check ((select auth.uid()) = owner_id);

drop policy if exists "patients_delete_own" on public.patients;
create policy "patients_delete_own"
on public.patients for delete
to authenticated
using ((select auth.uid()) = owner_id);

drop policy if exists "assessment_sessions_own_patient" on public.assessment_sessions;
create policy "assessment_sessions_own_patient"
on public.assessment_sessions
for all
to authenticated
using (
  exists (
    select 1
    from public.patients
    where patients.id = assessment_sessions.patient_id
      and patients.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.patients
    where patients.id = assessment_sessions.patient_id
      and patients.owner_id = (select auth.uid())
  )
);

drop policy if exists "module_results_own_patient" on public.module_results;
create policy "module_results_own_patient"
on public.module_results
for all
to authenticated
using (
  exists (
    select 1
    from public.patients
    where patients.id = module_results.patient_id
      and patients.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.patients
    where patients.id = module_results.patient_id
      and patients.owner_id = (select auth.uid())
  )
);

-- Seguridad adicional: la clave pública no puede leer datos sin iniciar sesión.
revoke all on public.profiles from anon;
revoke all on public.patients from anon;
revoke all on public.assessment_sessions from anon;
revoke all on public.module_results from anon;

grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.patients to authenticated;
grant select, insert, update, delete on public.assessment_sessions to authenticated;
grant select, insert, update, delete on public.module_results to authenticated;
