-- App del alumno (etapa a): acceso con DNI + PIN y registros de ejercicios.
--
-- ANTES DE CORRER EN PRODUCCION: backup con pg_dump (ver deploy/migraciones).
-- Se corre ANTES de levantar el backend nuevo. Con el backend viejo andando no rompe nada:
-- solo agrega columnas con valor por defecto y una tabla nueva.
BEGIN;

-- 1) DNI solo con numeros (el login lo compara asi). Hoy ya estan todos asi; esto es por
--    las dudas. Si dos alumnos quedaran con el mismo DNI, el UNIQUE existente lo frena
--    y la transaccion entera se cancela.
UPDATE alumnos SET dni = NULLIF(regexp_replace(dni, '[^0-9]', '', 'g'), '')
 WHERE dni IS NOT NULL AND dni !~ '^[0-9]+$';

-- 2) Columnas de acceso. Nadie tiene acceso hasta que el profe se lo da.
ALTER TABLE alumnos
  ADD COLUMN IF NOT EXISTS pin_hash          varchar(255),
  ADD COLUMN IF NOT EXISTS acceso_activo     boolean   NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS ultimo_ingreso_app timestamp(6),
  ADD COLUMN IF NOT EXISTS intentos_fallidos integer   NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS bloqueado_hasta   timestamp(6),
  ADD COLUMN IF NOT EXISTS version_acceso    integer   NOT NULL DEFAULT 0;

-- El DNI ya es UNIQUE (constraint creada por Hibernate). Control:
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
     WHERE c.conrelid = 'alumnos'::regclass AND c.contype = 'u'
       AND pg_get_constraintdef(c.oid) = 'UNIQUE (dni)'
  ) THEN
    ALTER TABLE alumnos ADD CONSTRAINT uk_alumnos_dni UNIQUE (dni);
  END IF;
END $$;

-- 3) Registros del alumno. Si se borra el alumno o el ejercicio del plan, se borran.
CREATE TABLE IF NOT EXISTS registros_ejercicio (
  id                        bigserial PRIMARY KEY,
  alumno_id                 bigint       NOT NULL REFERENCES alumnos(id) ON DELETE CASCADE,
  ejercicio_planificado_id  bigint       NOT NULL REFERENCES ejercicios_planificados(id) ON DELETE CASCADE,
  numero_semana             integer      NOT NULL,
  hecho                     boolean      NOT NULL DEFAULT false,
  kg_usados                 numeric(6,2),
  comentario                varchar(500),
  fecha_actualizacion       timestamp(6) NOT NULL,
  CONSTRAINT uk_registro_alumno_ep_semana UNIQUE (alumno_id, ejercicio_planificado_id, numero_semana),
  CONSTRAINT ck_registro_semana CHECK (numero_semana BETWEEN 1 AND 7),
  CONSTRAINT ck_registro_kg CHECK (kg_usados IS NULL OR kg_usados >= 0)
);
CREATE INDEX IF NOT EXISTS ix_registros_ejercicio_ep ON registros_ejercicio (ejercicio_planificado_id);

COMMIT;
