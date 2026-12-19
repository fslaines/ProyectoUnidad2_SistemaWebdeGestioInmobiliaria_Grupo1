-- CasaControl · Migración 005: el administrador puede crear roles
--
-- Los roles dejan de ser un ENUM fijo: permisos_rol pasa a ser la lista de roles y usuario.rol la referencia.
-- Los usuarios y los permisos que ya existen no cambian. Se aplica una sola vez a una BD que ya existe,
-- ANTES de desplegar la nueva versión de la API:
--
--   docker compose exec -T db psql -v ON_ERROR_STOP=1 -U <usuario> -d <bd> < db/migraciones/005_roles_personalizados.sql

BEGIN;

ALTER TABLE permisos_rol ALTER COLUMN rol TYPE VARCHAR(40) USING rol::text;
ALTER TABLE usuario      ALTER COLUMN rol TYPE VARCHAR(40) USING rol::text;
DROP TYPE rol_usuario;

ALTER TABLE permisos_rol ADD COLUMN etiqueta VARCHAR(40);
ALTER TABLE permisos_rol ADD COLUMN sistema  BOOLEAN NOT NULL DEFAULT FALSE;
-- Hasta aquí solo podían existir los 3 roles base.
UPDATE permisos_rol SET etiqueta = INITCAP(rol), sistema = TRUE;
ALTER TABLE permisos_rol ALTER COLUMN etiqueta SET NOT NULL;
CREATE UNIQUE INDEX uq_rol_etiqueta ON permisos_rol (LOWER(BTRIM(etiqueta)));

ALTER TABLE usuario ADD CONSTRAINT usuario_rol_fkey FOREIGN KEY (rol) REFERENCES permisos_rol(rol);

COMMIT;
