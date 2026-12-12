-- CasaControl · Datos de prueba (NO se cargan en producción)
-- Uso manual: psql -U <usuario> -d <bd> -f db/dev/03_datos_prueba.sql
-- (este archivo vive fuera de db/init, así que docker-entrypoint-initdb.d nunca lo ejecuta)
--
-- Los ids cortos (USU-0001, PRO-0001, ...) los asigna la base: aquí cada registro se busca por
-- un dato único (correo, nombre de la propiedad), así la semilla funciona aunque ya exista el admin.

-- Usuarios de prueba (además del admin que crea `npm run crear-admin`)
-- Clave en texto plano, solo para esta semilla: propietario.demo@casacontrol.test / Propietario123!
--                                                asistente.demo@casacontrol.test  / Asistente123!
INSERT INTO usuario (nombre, email, password_hash, rol, activo) VALUES
    ('María Fernanda Torres', 'propietario.demo@casacontrol.test',
     '$2b$10$hzyFrT9jsACLr/X.AwrlJ.NU2GuJxJ1kxJNWMAEixUUi2mn4RgORq', 'propietario', TRUE),
    ('Esteban Vélez', 'asistente.demo@casacontrol.test',
     '$2b$10$HLCGlWh28grhb0ei7wXv5Oh8RSLacgBR1wtsy.wkBvh3yrT18RP2G', 'asistente', TRUE);

-- 10 propiedades ficticias (predio = clave catastral, única)
INSERT INTO propiedad (propietario_id, predio, nombre, ubicacion, clasificacion, metros_cuadrados, infraestructura, tipo_renta, estado)
SELECT u.id, p.predio, p.nombre, p.ubicacion, p.clasificacion, p.m2, p.infra, p.renta, p.estado
FROM usuario u, (VALUES
    ('0101-001-001', 'Depto. Río Norte 101',   'Av. de las Américas y Río Norte, Cuenca', 'departamento',    72.5,  '2 dormitorios, 1 parqueadero', 'tradicional', 'rentada'),
    ('0101-001-002', 'Depto. Río Norte 102',   'Av. de las Américas y Río Norte, Cuenca', 'departamento',    68.0,  '2 dormitorios',                'tradicional', 'rentada'),
    ('0102-014-007', 'Casa Challuabamba',      'Challuabamba, Cuenca',                    'casa',            140.0, '3 dormitorios, jardín',        'tradicional', 'rentada'),
    ('0103-022-010', 'Casa Baños vacacional',  'Baños, Cuenca',                           'casa',            110.0, 'Amoblada, piscina compartida', 'temporal',    'rentada'),
    ('0104-003-015', 'Depto. Centro Turístico','Calle Larga, Centro Histórico, Cuenca',   'departamento',    55.0,  'Amoblado, vista al río',       'temporal',    'rentada'),
    ('0105-008-004', 'Local El Vergel',        'Av. Solano, Cuenca',                      'local_comercial', 48.0,  'Local esquinero',              'tradicional', 'rentada'),
    ('0106-030-002', 'Casa Sayausí',           'Sayausí, Cuenca',                         'casa',            160.0, '4 dormitorios',                'anticresis',  'rentada'),
    ('0107-011-009', 'Depto. Totoracocha',     'Totoracocha, Cuenca',                     'departamento',    60.0,  '2 dormitorios',                NULL,          'libre'),
    ('0108-019-006', 'Casa Misicata',          'Misicata, Cuenca',                        'casa',            95.0,  'En remodelación de techo',     NULL,          'mantenimiento'),
    ('0109-005-012', 'Depto. Puertas del Sol', 'Puertas del Sol, Cuenca',                 'departamento',    64.0,  'Amoblado',                     'temporal',    'rentada')
) AS p(predio, nombre, ubicacion, clasificacion, m2, infra, renta, estado)
WHERE u.email = 'propietario.demo@casacontrol.test';

-- Período de modalidad vigente para cada propiedad rentada (RN-15 / historial_modalidad)
INSERT INTO historial_modalidad (propiedad_id, tipo_renta, desde)
SELECT id, tipo_renta, DATE '2026-01-01' FROM propiedad
WHERE tipo_renta IS NOT NULL AND predio LIKE '01__-___-___';

-- Inquilinos (ST-05, no son usuarios del sistema)
INSERT INTO inquilino (nombre, cedula, telefono, email) VALUES
    ('Juan Pérez',  '0102030405', '0991234567', 'juan.perez@correo.test'),
    ('Lucía Gómez', '0102030406', '0987654321', 'lucia.gomez@correo.test');

-- 3 contratos: arrendamiento, administración (renta temporal) y anticresis
INSERT INTO contrato (propiedad_id, inquilino_id, tipo, fecha_firma, fecha_inicio, fecha_vencimiento, garantia, porcentaje_comision, dias_aviso, estado, ruta_pdf, subido_por)
SELECT p.id, i.id, c.tipo, c.firma, c.inicio, c.vence, c.garantia, c.porcentaje, c.aviso, 'vigente', c.pdf, u.id
FROM (VALUES
    ('Depto. Río Norte 101',    'juan.perez@correo.test',  'arrendamiento',  DATE '2026-01-05', DATE '2026-01-10', DATE '2027-01-09',                        500.00,  NULL::numeric, 30, 'demo-contrato-arrendamiento-201.pdf'),
    ('Depto. Centro Turístico', NULL,                      'administracion', DATE '2026-01-02', DATE '2026-01-05', (CURRENT_DATE + INTERVAL '10 days')::date, 0.00,    25,            15, 'demo-contrato-administracion-205.pdf'),
    ('Casa Sayausí',            'lucia.gomez@correo.test', 'anticresis',     DATE '2026-02-01', DATE '2026-02-01', DATE '2027-01-31',                        5000.00, NULL,          30, 'demo-contrato-anticresis-207.pdf')
) AS c(propiedad, inquilino, tipo, firma, inicio, vence, garantia, porcentaje, aviso, pdf)
JOIN propiedad p ON p.nombre = c.propiedad
LEFT JOIN inquilino i ON i.email = c.inquilino
JOIN usuario u ON u.email = 'propietario.demo@casacontrol.test';

-- Inventario de ejemplo (RN-20): un bien dado de baja para probar que no suma en vw_valor_inventario
INSERT INTO bien_inventario (propiedad_id, descripcion, categoria, cantidad, precio_unitario, estado, fecha)
SELECT p.id, b.descripcion, b.categoria, b.cantidad, b.precio, b.estado, b.fecha
FROM (VALUES
    ('Depto. Río Norte 101',    'Cocina de inducción',   'electrodomésticos', 1, 650.00, 'nuevo',        DATE '2026-01-10'),
    ('Depto. Río Norte 101',    'Juego de sala',         'muebles',           1, 420.00, 'bueno',        DATE '2026-01-10'),
    ('Casa Baños vacacional',   'Televisor 50"',         'electrodomésticos', 1, 380.00, 'bueno',        DATE '2026-01-15'),
    ('Casa Baños vacacional',   'Juego de camas',        'muebles',           3, 150.00, 'regular',      DATE '2026-01-15'),
    ('Depto. Centro Turístico', 'Microondas',            'electrodomésticos', 1, 90.00,  'danado',       DATE '2026-01-20'),
    ('Depto. Centro Turístico', 'Lámpara de pie (baja)', 'decoración',        1, 35.00,  'dado_de_baja', DATE '2026-01-20')
) AS b(propiedad, descripcion, categoria, cantidad, precio, estado, fecha)
JOIN propiedad p ON p.nombre = b.propiedad;

-- Movimientos del mes en curso (RF-18..20, RN-22)
INSERT INTO movimiento (propiedad_id, tipo, categoria, fecha, valor, descripcion, registrado_por)
SELECT p.id, m.tipo::tipo_movimiento, m.categoria, date_trunc('month', CURRENT_DATE)::date + m.dia, m.valor, m.descripcion, u.id
FROM (VALUES
    ('Depto. Río Norte 101',    'ingreso', 'canon',         4, 450.00, 'Canon de arriendo del mes', 'propietario.demo@casacontrol.test'),
    ('Depto. Río Norte 101',    'egreso',  'alicuota',      5, 25.00,  'Alícuota del edificio',     'asistente.demo@casacontrol.test'),
    ('Casa Challuabamba',       'ingreso', 'canon',         3, 520.00, 'Canon de arriendo del mes', 'propietario.demo@casacontrol.test'),
    ('Casa Challuabamba',       'egreso',  'luz',           6, 18.50,  'Planilla de luz',           'asistente.demo@casacontrol.test'),
    ('Casa Challuabamba',       'egreso',  'agua',          6, 12.30,  'Planilla de agua',          'asistente.demo@casacontrol.test'),
    ('Depto. Centro Turístico', 'egreso',  'internet',      7, 28.00,  'Internet del mes',          'asistente.demo@casacontrol.test'),
    ('Depto. Centro Turístico', 'egreso',  'mantenimiento', 8, 60.00,  'Limpieza post-huésped',     'asistente.demo@casacontrol.test')
) AS m(propiedad, tipo, categoria, dia, valor, descripcion, usuario)
JOIN propiedad p ON p.nombre = m.propiedad
JOIN usuario u ON u.email = m.usuario;
