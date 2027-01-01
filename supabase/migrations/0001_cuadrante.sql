-- Cuadrante BIR Cieza: tablas, RLS y lista de correos permitidos.
-- Cada usuario solo ve y cambia sus filas (user_id = auth.uid()).

create table if not exists public.correos_permitidos (
  email text primary key check (email = lower(email))
);
alter table public.correos_permitidos enable row level security;
-- Sin políticas: ningún cliente puede leer ni cambiar esta lista. Solo el SQL del panel.

-- Solo entran los correos de la lista. Añadir un compañero = insertar su correo aquí.
create or replace function public.solo_correos_permitidos()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.correos_permitidos where email = lower(new.email)) then
    raise exception 'Correo no autorizado';
  end if;
  return new;
end $$;

drop trigger if exists solo_correos_permitidos on auth.users;
create trigger solo_correos_permitidos
  before insert on auth.users
  for each row execute function public.solo_correos_permitidos();

create table if not exists public.cuadrante (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ano int not null check (ano between 2020 and 2099),
  dias text not null check (length(dias) in (365, 366) and dias ~ '^[0-4]+$'),
  updated_at timestamptz not null default now(),
  primary key (user_id, ano)
);

create table if not exists public.festivos (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null,
  nombre text not null check (length(nombre) between 1 and 60),
  ambito text not null default '' check (length(ambito) <= 60),
  updated_at timestamptz not null default now(),
  primary key (user_id, fecha)
);

create table if not exists public.servicios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null,
  nombre text not null check (length(nombre) between 1 and 60),
  updated_at timestamptz not null default now()
);

create table if not exists public.ajustes (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  ap_inicio date,
  vacaciones jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.cuadrante enable row level security;
alter table public.festivos enable row level security;
alter table public.servicios enable row level security;
alter table public.ajustes enable row level security;

do $$
declare t text;
begin
  foreach t in array array['cuadrante','festivos','servicios','ajustes'] loop
    execute format('drop policy if exists "propio" on public.%I', t);
    execute format(
      'create policy "propio" on public.%I for all to authenticated
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- Ninguna tabla es accesible para anónimos.
revoke all on public.correos_permitidos from anon, authenticated;
revoke all on public.cuadrante, public.festivos, public.servicios, public.ajustes from anon;

grant select, insert, update, delete on public.cuadrante, public.festivos, public.servicios, public.ajustes to authenticated;
