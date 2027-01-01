-- Festivos trabajados y su compensación. Código 5 = festivo compensado (día libre que gasta un festivo).
-- No cambia 0001: amplía el check de días y añade la tabla compensaciones con las mismas reglas RLS.

alter table public.cuadrante drop constraint if exists cuadrante_dias_check;
alter table public.cuadrante add constraint cuadrante_dias_check
  check (length(dias) in (365, 366) and dias ~ '^[0-5]+$');

create table if not exists public.compensaciones (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  festivo date not null,
  estado text not null check (estado in ('pendiente', 'solicitado', 'concedido', 'disfrutado')),
  dia date,
  updated_at timestamptz not null default now(),
  primary key (user_id, festivo)
);

alter table public.compensaciones enable row level security;

drop policy if exists "propio" on public.compensaciones;
create policy "propio" on public.compensaciones for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.compensaciones from anon;
grant select, insert, update, delete on public.compensaciones to authenticated;
