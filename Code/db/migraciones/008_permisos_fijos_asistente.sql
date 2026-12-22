-- CasaControl · Migración 008: fija los permisos iniciales de cada usuario interno.
-- Los permisos se copian del rol una sola vez; después solo el propietario puede cambiarlos.

BEGIN;

ALTER TABLE permisos_usuario
    ALTER COLUMN actualizado_por DROP NOT NULL;

INSERT INTO permisos_usuario (
    usuario_id, cuenta_id, propiedades, contratos, inventario, movimientos,
    informes, reportes, cierre, usuarios, actualizado_por
)
SELECT u.id, uc.cuenta_id, pr.propiedades, pr.contratos, pr.inventario, pr.movimientos,
       pr.informes, pr.reportes, pr.cierre, pr.usuarios, NULL
FROM usuario u
JOIN usuario_cuenta uc ON uc.usuario_id = u.id
JOIN permisos_rol pr ON pr.rol = u.rol
WHERE u.rol NOT IN ('administrador', 'propietario')
ON CONFLICT (usuario_id) DO NOTHING;

COMMIT;
