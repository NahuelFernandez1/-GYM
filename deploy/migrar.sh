#!/bin/sh
# Applies the pending SQL migrations in deploy/migraciones, in alphabetical order.
# Runs from the deploy workflow, after the backup and before the new backend starts.
#
# Each applied file is recorded in the migraciones_aplicadas table, so it never runs twice.
# Every new migration must still be safe to run twice (IF NOT EXISTS, etc.): if a deploy is
# cut between applying a file and recording it, the next deploy runs it again.
#
# If anything fails, the script stops (set -e) and the deploy stops with it: the old backend
# keeps running and the migration that failed is rolled back by its own BEGIN/COMMIT.
#
# PSQL can be overridden to test against another database, e.g.:
#   PSQL="psql -h localhost -p 55432 -U postgres -d copia" sh deploy/migrar.sh
set -e
cd "$(dirname "$0")/.."

if [ -z "$PSQL" ]; then
  . ./.env
  PSQL="docker compose exec -T db psql -U $DB_USERNAME -d masgym"
fi
PSQL="$PSQL -X -q -v ON_ERROR_STOP=1"

# Pre-existing migrations: they already ran by hand in production and are NOT safe to run
# again. They are recorded as applied the first time, only after checking that the base
# really has their result.
VIEJAS="2026-11-semanas-unificadas.sql 2026-11-hasta-7-semanas.sql"
CHECK_SEMANAS_ESPERADO='CHECK (((cantidad_semanas >= 1) AND (cantidad_semanas <= 7)))'

existe=$($PSQL -tA -c "SELECT to_regclass('public.migraciones_aplicadas') IS NOT NULL")
if [ "$existe" != "t" ]; then
  check=$($PSQL -tA -c "SELECT pg_get_constraintdef(oid) FROM pg_constraint
                         WHERE conname = 'ck_planificaciones_cantidad_semanas'
                           AND conrelid = 'planificaciones'::regclass")
  if [ "$check" != "$CHECK_SEMANAS_ESPERADO" ]; then
    echo "::error::La base no tiene aplicada 2026-11-hasta-7-semanas.sql."
    echo "ck_planificaciones_cantidad_semanas deberia ser: $CHECK_SEMANAS_ESPERADO"
    echo "y es: ${check:-(no existe)}"
    echo "No se aplico ninguna migracion. Revisar la base a mano antes de volver a desplegar."
    exit 1
  fi
  $PSQL -c "CREATE TABLE migraciones_aplicadas (
              nombre      varchar(255) PRIMARY KEY,
              aplicada_en timestamptz  NOT NULL DEFAULT now())"
  for n in $VIEJAS; do
    $PSQL -c "INSERT INTO migraciones_aplicadas (nombre) VALUES ('$n')"
    echo "Registrada como ya aplicada: $n"
  done
fi

for f in deploy/migraciones/*.sql; do
  n=$(basename "$f")
  ya=$($PSQL -tA -c "SELECT count(*) FROM migraciones_aplicadas WHERE nombre = '$n'")
  if [ "$ya" != "0" ]; then
    echo "Ya aplicada: $n"
    continue
  fi
  echo "Aplicando: $n"
  $PSQL < "$f"
  $PSQL -c "INSERT INTO migraciones_aplicadas (nombre) VALUES ('$n')"
  echo "OK: $n"
done
echo "Migraciones al dia."
