#!/usr/bin/env bash
# Prueba el aislamiento de datos en un Postgres local con un esquema auth de prueba.
set -euo pipefail
DIR="$(cd "$(dirname "$0")/.." && pwd)"
DB="${PGDATABASE:-rls_cuadrante}"
# ATENCIÓN: borra los esquemas public y auth de la base indicada. Solo bases de prueba.
case "$DB" in *rls*|*test*|*prueba*) ;; *) echo "Usa una base de prueba (nombre con rls, test o prueba). Se borra todo."; exit 1;; esac
createdb "$DB" 2>/dev/null || true
psql -v ON_ERROR_STOP=1 -q "$DB" <<SQL
drop schema if exists auth cascade; create schema auth;
create table auth.users (id uuid primary key, email text unique);
do \$\$ begin create role authenticated nologin; exception when duplicate_object then null; end \$\$; do \$\$ begin create role anon nologin; exception when duplicate_object then null; end \$\$;
create function auth.uid() returns uuid language sql stable as
  \$\$ select nullif(current_setting('request.jwt.claims', true)::jsonb->>'sub', '')::uuid \$\$;
grant usage on schema auth to authenticated, anon;
grant select, insert on auth.users to postgres;
drop schema if exists public cascade; create schema public; grant usage on schema public to authenticated, anon;
grant all on all tables in schema public to authenticated;
SQL
psql -v ON_ERROR_STOP=1 -q "$DB" -f "$DIR/supabase/migrations/0001_cuadrante.sql"
psql -v ON_ERROR_STOP=1 -q "$DB" -f "$DIR/supabase/tests/rls_test.sql"
