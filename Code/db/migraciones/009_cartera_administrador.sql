-- CasaControl · Migración 009: crea una cartera privada para cada administrador de plataforma.

BEGIN;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM usuario u
        JOIN usuario_cuenta uc ON uc.usuario_id = u.id
        JOIN cuenta c ON c.id = uc.cuenta_id
        WHERE u.rol = 'administrador'
          AND c.propietario_id <> u.id
    ) THEN
        RAISE EXCEPTION 'Un administrador está asociado a una cuenta de cliente; no se puede reasignar automáticamente';
    END IF;
END
$$;

INSERT INTO cuenta (nombre, propietario_id)
SELECT LEFT(
           'Cartera de plataforma - ' || COALESCE(NULLIF(BTRIM(u.nombre), ''), 'Administrador'),
           120
       ),
       u.id
FROM usuario u
WHERE u.rol = 'administrador'
ON CONFLICT (propietario_id) DO NOTHING;

INSERT INTO usuario_cuenta (usuario_id, cuenta_id)
SELECT u.id, c.id
FROM usuario u
JOIN cuenta c ON c.propietario_id = u.id
WHERE u.rol = 'administrador'
ON CONFLICT (usuario_id) DO NOTHING;

UPDATE permisos_rol
SET propiedades = TRUE,
    contratos = TRUE,
    inventario = TRUE,
    movimientos = TRUE,
    informes = TRUE,
    reportes = TRUE,
    cierre = TRUE,
    usuarios = TRUE,
    catalogos = TRUE
WHERE rol = 'administrador';

COMMIT;
