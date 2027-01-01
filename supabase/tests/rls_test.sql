-- Prueba de aislamiento. Ejecutar en una base local con un esquema auth de prueba
-- (ver scripts/probar-rls.sh). Falla con error si un usuario ve datos de otro.
begin;
insert into public.correos_permitidos values ('uno@ejemplo.com'), ('dos@ejemplo.com');
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'uno@ejemplo.com'),
  ('22222222-2222-2222-2222-222222222222', 'dos@ejemplo.com');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111"}', true);
insert into public.cuadrante (ano, dias) values (2027, repeat('1', 365));
insert into public.festivos (fecha, nombre) values ('2027-01-01', 'Año Nuevo');

select set_config('request.jwt.claims', '{"sub":"22222222-2222-2222-2222-222222222222"}', true);
do $$ begin
  if (select count(*) from public.cuadrante) <> 0 then raise exception 'FALLO: dos ve el cuadrante de uno'; end if;
  if (select count(*) from public.festivos) <> 0 then raise exception 'FALLO: dos ve festivos de uno'; end if;
end $$;
-- dos no puede escribir en nombre de uno
do $$ begin
  begin
    insert into public.cuadrante (user_id, ano, dias) values ('11111111-1111-1111-1111-111111111111', 2028, repeat('1', 366));
    raise exception 'FALLO: dos ha podido escribir en datos de uno';
  exception when insufficient_privilege or check_violation then null;
  end;
end $$;
-- dos no puede leer la lista de correos
do $$ begin
  begin
    perform 1 from public.correos_permitidos;
    raise exception 'FALLO: la lista de correos es legible';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111"}', true);
do $$ begin
  if (select count(*) from public.cuadrante) <> 1 then raise exception 'FALLO: uno no ve su cuadrante'; end if;
end $$;

-- un correo que no está en la lista no puede registrarse
reset role;
do $$ begin
  begin
    insert into auth.users (id, email) values ('33333333-3333-3333-3333-333333333333', 'extraño@ejemplo.com');
    raise exception 'FALLO: entró un correo no permitido';
  exception when raise_exception then
    if sqlerrm not like '%Correo no autorizado%' then raise; end if;
  end;
end $$;
rollback;
select 'RLS OK' as resultado;
