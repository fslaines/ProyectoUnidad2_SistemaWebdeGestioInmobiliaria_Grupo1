-- CasaControl · Migración 007: permisos por asistente, limitados a la cuenta del propietario.
-- Los roles globales no se alteran: cada propietario puede definir permisos solo para sus asistentes.

BEGIN;

CREATE TABLE permisos_usuario (
    usuario_id      VARCHAR(40) PRIMARY KEY,
    cuenta_id       BIGINT NOT NULL,
    propiedades     BOOLEAN NOT NULL DEFAULT FALSE,
    contratos       BOOLEAN NOT NULL DEFAULT FALSE,
    inventario      BOOLEAN NOT NULL DEFAULT FALSE,
    movimientos     BOOLEAN NOT NULL DEFAULT FALSE,
    informes        BOOLEAN NOT NULL DEFAULT FALSE,
    reportes        BOOLEAN NOT NULL DEFAULT FALSE,
    cierre          BOOLEAN NOT NULL DEFAULT FALSE,
    usuarios        BOOLEAN NOT NULL DEFAULT FALSE,
    actualizado_por VARCHAR(40) NOT NULL,
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT fk_permisos_usuario_membresia
        FOREIGN KEY (cuenta_id, usuario_id)
        REFERENCES usuario_cuenta (cuenta_id, usuario_id) ON DELETE CASCADE,
    CONSTRAINT fk_permisos_usuario_editor
        FOREIGN KEY (cuenta_id, actualizado_por)
        REFERENCES usuario_cuenta (cuenta_id, usuario_id) ON DELETE RESTRICT,
    CONSTRAINT ck_permisos_usuario_editor_distinto
        CHECK (usuario_id <> actualizado_por)
);

UPDATE permisos_rol
   SET usuarios = TRUE
 WHERE rol = 'propietario';

COMMIT;
