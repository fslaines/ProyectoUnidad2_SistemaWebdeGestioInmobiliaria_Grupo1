-- CasaControl · Catálogos base y matriz de permisos por rol
-- Se carga una sola vez, junto con 01_schema.sql, al crear el volumen de la BD.

INSERT INTO catalogo_clasificacion (codigo, etiqueta, orden) VALUES
    ('departamento',    'Departamento',    1),
    ('casa',            'Casa',            2),
    ('local_comercial', 'Local comercial', 3);

INSERT INTO catalogo_tipo_renta (codigo, etiqueta, orden) VALUES
    ('tradicional', 'Tradicional', 1),
    ('temporal',    'Temporal',    2),
    ('anticresis',  'Anticresis',  3);

INSERT INTO catalogo_tipo_contrato (codigo, etiqueta, orden) VALUES
    ('arrendamiento', 'Arrendamiento', 1),
    ('administracion','Administración',2),
    ('anticresis',    'Anticresis',    3);

-- sistema = TRUE: los usa la lógica (libre/rentada en contratos, nuevo por defecto, dado_de_baja en el valor del inventario)
INSERT INTO catalogo_estado_propiedad (codigo, etiqueta, orden, sistema) VALUES
    ('libre',         'Libre',         1, TRUE),
    ('rentada',       'Rentada',       2, TRUE),
    ('mantenimiento', 'Mantenimiento', 3, FALSE);

INSERT INTO catalogo_estado_bien (codigo, etiqueta, orden, sistema) VALUES
    ('nuevo',        'Nuevo',        1, TRUE),
    ('bueno',        'Bueno',        2, FALSE),
    ('regular',      'Regular',      3, FALSE),
    ('danado',       'Dañado',       4, FALSE),
    ('dado_de_baja', 'Dado de baja', 5, TRUE);

-- RN-22: cánones e ingresos de renta temporal vs. egresos operativos del mes
INSERT INTO catalogo_categoria_movimiento (codigo, etiqueta, tipo, orden) VALUES
    ('canon',         'Valor bruto de ganancias', 'ingreso', 1),
    ('reserva',       'Reserva (temporal)', 'ingreso', 2),
    ('luz',           'Luz',                'egreso',  3),
    ('agua',          'Agua',               'egreso',  4),
    ('alicuota',      'Alícuota',           'egreso',  5),
    ('internet',      'Internet',           'egreso',  6),
    ('mantenimiento', 'Mantenimiento',      'egreso',  7),
    ('reposicion',    'Reposición de bienes','egreso', 8);

-- Cobros de alquiler: admiten depósito directo al administrador
UPDATE catalogo_categoria_movimiento SET es_alquiler = TRUE WHERE codigo IN ('canon', 'reserva');

INSERT INTO catalogo_tipo_novedad (codigo, etiqueta, orden) VALUES
    ('dano',       'Daño',       1),
    ('reposicion', 'Reposición', 2);

-- Matriz de permisos (PANT-08): RF-06 / RN-10
-- administrador: administra la plataforma y opera únicamente su cartera interna aislada.
-- propietario: todo lo operativo sobre sus propiedades y sus asistentes, sin administrar catálogos.
-- asistente/contador: solo movimientos, reportes y cierre de mes (no contratos, no usuarios).
INSERT INTO permisos_rol (rol, etiqueta, sistema, propiedades, contratos, inventario, movimientos, informes, reportes, cierre, usuarios, catalogos) VALUES
    ('administrador', 'Administrador', TRUE, TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE, TRUE),
    ('propietario',   'Propietario',   TRUE, TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  TRUE,  FALSE),
    ('asistente',     'Asistente',     TRUE, FALSE, FALSE, FALSE, TRUE,  FALSE, TRUE,  TRUE,  FALSE, FALSE);
