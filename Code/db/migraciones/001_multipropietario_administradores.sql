-- CasaControl · Migración 001: varios propietarios, administrador de la propiedad y comisión del 0 %
--
-- Para una BD que ya existe (db/init solo corre al crear el volumen). Es idempotente y no toca
-- datos: no cambia la titularidad de ninguna propiedad ni el tipo de ningún contrato.
--
--   docker compose exec -T db psql -v ON_ERROR_STOP=1 -U <usuario> -d <bd> < db/migraciones/001_multipropietario_administradores.sql
--
-- Las instalaciones nuevas ya traen estos cambios en db/init/01_schema.sql.

BEGIN;

-- 1. Comisión: 0 % pasa a ser un valor válido (distinto de «sin porcentaje», que sigue siendo NULL).
ALTER TABLE contrato DROP CONSTRAINT IF EXISTS ck_porcentaje_valido;
ALTER TABLE contrato ADD CONSTRAINT ck_porcentaje_valido
    CHECK (porcentaje_comision IS NULL OR porcentaje_comision IN (0, 20, 25, 30));

-- El informe mensual copia el porcentaje del contrato de administración vigente.
ALTER TABLE informe_mensual DROP CONSTRAINT IF EXISTS informe_mensual_porcentaje_aplicado_check;
ALTER TABLE informe_mensual DROP CONSTRAINT IF EXISTS ck_porcentaje_aplicado;
ALTER TABLE informe_mensual ADD CONSTRAINT ck_porcentaje_aplicado
    CHECK (porcentaje_aplicado IN (0, 20, 25, 30));

-- 2. Administrador de la propiedad: persona a cargo bajo un contrato de administración.
-- No es un usuario del sistema ni recibe permisos. La única excepción es el propio dueño
-- (usuario_id = propietario_id), que puede administrar sus inmuebles.
CREATE TABLE IF NOT EXISTS administrador_propiedad (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propietario_id UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    usuario_id     UUID REFERENCES usuario(id) ON DELETE RESTRICT,
    nombre         VARCHAR(120) NOT NULL,
    cedula         VARCHAR(20),
    telefono       VARCHAR(30),
    email          VARCHAR(160),
    registrado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_administrador_usuario UNIQUE (propietario_id, usuario_id),
    CONSTRAINT ck_administrador_usuario_es_propietario
        CHECK (usuario_id IS NULL OR usuario_id = propietario_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_administrador_cedula
    ON administrador_propiedad (propietario_id, cedula) WHERE cedula IS NOT NULL;

-- Los contratos anteriores quedan con NULL; la API lo exige solo en los nuevos de administración.
ALTER TABLE contrato
    ADD COLUMN IF NOT EXISTS administrador_propiedad_id UUID
        REFERENCES administrador_propiedad(id) ON DELETE RESTRICT;

CREATE INDEX IF NOT EXISTS ix_contrato_administrador ON contrato(administrador_propiedad_id);

COMMIT;
