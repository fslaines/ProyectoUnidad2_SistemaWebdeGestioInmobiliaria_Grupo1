-- CasaControl · Datos de prueba (NO se cargan en producción)
-- Uso manual: psql -U <usuario> -d <bd> -f db/dev/03_datos_prueba.sql
-- (este archivo vive fuera de db/init, así que docker-entrypoint-initdb.d nunca lo ejecuta)

-- Usuarios de prueba (además del admin que crea `npm run crear-admin`)
-- Clave en texto plano, solo para esta semilla: propietario.demo@casacontrol.test / Propietario123!
--                                                asistente.demo@casacontrol.test  / Asistente123!
INSERT INTO usuario (id, nombre, email, password_hash, rol, activo) VALUES
    ('11111111-1111-1111-1111-111111111001', 'María Fernanda Torres', 'propietario.demo@casacontrol.test',
     '$2b$10$hzyFrT9jsACLr/X.AwrlJ.NU2GuJxJ1kxJNWMAEixUUi2mn4RgORq', 'propietario', TRUE),
    ('11111111-1111-1111-1111-111111111002', 'Esteban Vélez', 'asistente.demo@casacontrol.test',
     '$2b$10$HLCGlWh28grhb0ei7wXv5Oh8RSLacgBR1wtsy.wkBvh3yrT18RP2G', 'asistente', TRUE);

-- 10 propiedades ficticias
INSERT INTO propiedad (id, propietario_id, nombre, ubicacion, clasificacion, metros_cuadrados, infraestructura, tipo_renta, estado) VALUES
    ('11111111-1111-1111-1111-111111111201', '11111111-1111-1111-1111-111111111001', 'Depto. Río Norte 101',   'Av. de las Américas y Río Norte, Cuenca',    'departamento',    72.5, '2 dormitorios, 1 parqueadero', 'tradicional', 'rentada'),
    ('11111111-1111-1111-1111-111111111202', '11111111-1111-1111-1111-111111111001', 'Depto. Río Norte 102',   'Av. de las Américas y Río Norte, Cuenca',    'departamento',    68.0, '2 dormitorios',                'tradicional', 'rentada'),
    ('11111111-1111-1111-1111-111111111203', '11111111-1111-1111-1111-111111111001', 'Casa Challuabamba',      'Challuabamba, Cuenca',                        'casa',            140.0,'3 dormitorios, jardín',        'tradicional', 'rentada'),
    ('11111111-1111-1111-1111-111111111204', '11111111-1111-1111-1111-111111111001', 'Casa Baños vacacional',  'Baños, Cuenca',                                'casa',            110.0,'Amoblada, piscina compartida', 'temporal',    'rentada'),
    ('11111111-1111-1111-1111-111111111205', '11111111-1111-1111-1111-111111111001', 'Depto. Centro Turístico','Calle Larga, Centro Histórico, Cuenca',       'departamento',    55.0, 'Amoblado, vista al río',       'temporal',    'rentada'),
    ('11111111-1111-1111-1111-111111111206', '11111111-1111-1111-1111-111111111001', 'Local El Vergel',        'Av. Solano, Cuenca',                           'local_comercial', 48.0, 'Local esquinero',              'tradicional', 'rentada'),
    ('11111111-1111-1111-1111-111111111207', '11111111-1111-1111-1111-111111111001', 'Casa Sayausí',           'Sayausí, Cuenca',                              'casa',            160.0,'4 dormitorios',                'anticresis',  'rentada'),
    ('11111111-1111-1111-1111-111111111208', '11111111-1111-1111-1111-111111111001', 'Depto. Totoracocha',     'Totoracocha, Cuenca',                          'departamento',    60.0, '2 dormitorios',                NULL,          'libre'),
    ('11111111-1111-1111-1111-111111111209', '11111111-1111-1111-1111-111111111001', 'Casa Misicata',          'Misicata, Cuenca',                             'casa',            95.0, 'En remodelación de techo',     NULL,          'mantenimiento'),
    ('11111111-1111-1111-1111-111111111210', '11111111-1111-1111-1111-111111111001', 'Depto. Puertas del Sol', 'Puertas del Sol, Cuenca',                      'departamento',    64.0, 'Amoblado',                     'temporal',    'rentada');

-- Período de modalidad vigente para cada propiedad rentada (RN-15 / historial_modalidad)
INSERT INTO historial_modalidad (propiedad_id, tipo_renta, desde, hasta) VALUES
    ('11111111-1111-1111-1111-111111111201', 'tradicional', '2026-01-01', NULL),
    ('11111111-1111-1111-1111-111111111202', 'tradicional', '2026-01-01', NULL),
    ('11111111-1111-1111-1111-111111111203', 'tradicional', '2026-01-01', NULL),
    ('11111111-1111-1111-1111-111111111204', 'temporal',    '2026-01-01', NULL),
    ('11111111-1111-1111-1111-111111111205', 'temporal',    '2026-01-01', NULL),
    ('11111111-1111-1111-1111-111111111206', 'tradicional', '2026-01-01', NULL),
    ('11111111-1111-1111-1111-111111111207', 'anticresis',  '2026-01-01', NULL),
    ('11111111-1111-1111-1111-111111111210', 'temporal',    '2026-01-01', NULL);

-- Inquilinos (ST-05, no son usuarios del sistema)
INSERT INTO inquilino (id, nombre, cedula, telefono, email) VALUES
    ('11111111-1111-1111-1111-111111111301', 'Juan Pérez',  '0102030405', '0991234567', 'juan.perez@correo.test'),
    ('11111111-1111-1111-1111-111111111302', 'Lucía Gómez', '0102030406', '0987654321', 'lucia.gomez@correo.test');

-- 3 contratos: arrendamiento, administración (renta temporal) y anticresis
INSERT INTO contrato (propiedad_id, inquilino_id, tipo, fecha_firma, fecha_inicio, fecha_vencimiento, garantia, porcentaje_comision, dias_aviso, estado, ruta_pdf, subido_por) VALUES
    ('11111111-1111-1111-1111-111111111201', '11111111-1111-1111-1111-111111111301', 'arrendamiento',  '2026-01-05', '2026-01-10', '2027-01-09', 500.00,  NULL, 30, 'vigente',
     '/data/pdfs/demo-contrato-arrendamiento-201.pdf', '11111111-1111-1111-1111-111111111001'),
    ('11111111-1111-1111-1111-111111111205', NULL,                                   'administracion', '2026-01-02', '2026-01-05', CURRENT_DATE + INTERVAL '10 days', 0.00, 25, 15, 'vigente',
     '/data/pdfs/demo-contrato-administracion-205.pdf', '11111111-1111-1111-1111-111111111001'),
    ('11111111-1111-1111-1111-111111111207', '11111111-1111-1111-1111-111111111302', 'anticresis',     '2026-02-01', '2026-02-01', '2027-01-31', 5000.00, NULL, 30, 'vigente',
     '/data/pdfs/demo-contrato-anticresis-207.pdf', '11111111-1111-1111-1111-111111111001');

-- Inventario de ejemplo (RN-20): un bien dado de baja para probar que no suma en vw_valor_inventario
INSERT INTO bien_inventario (propiedad_id, descripcion, categoria, cantidad, precio_unitario, estado, fecha) VALUES
    ('11111111-1111-1111-1111-111111111201', 'Cocina de inducción',  'electrodomésticos', 1, 650.00, 'nuevo',        '2026-01-10'),
    ('11111111-1111-1111-1111-111111111201', 'Juego de sala',        'muebles',           1, 420.00, 'bueno',        '2026-01-10'),
    ('11111111-1111-1111-1111-111111111204', 'Televisor 50"',        'electrodomésticos', 1, 380.00, 'bueno',        '2026-01-15'),
    ('11111111-1111-1111-1111-111111111204', 'Juego de camas',       'muebles',           3, 150.00, 'regular',      '2026-01-15'),
    ('11111111-1111-1111-1111-111111111205', 'Microondas',           'electrodomésticos', 1, 90.00,  'danado',       '2026-01-20'),
    ('11111111-1111-1111-1111-111111111205', 'Lámpara de pie (baja)','decoración',        1, 35.00,  'dado_de_baja', '2026-01-20');

-- Movimientos del mes en curso (RF-18..20, RN-22)
INSERT INTO movimiento (propiedad_id, tipo, categoria, fecha, valor, descripcion, registrado_por) VALUES
    ('11111111-1111-1111-1111-111111111201', 'ingreso', 'canon',         date_trunc('month', CURRENT_DATE)::date + 4, 450.00, 'Canon de arriendo del mes', '11111111-1111-1111-1111-111111111001'),
    ('11111111-1111-1111-1111-111111111201', 'egreso',  'alicuota',      date_trunc('month', CURRENT_DATE)::date + 5, 25.00,  'Alícuota del edificio',     '11111111-1111-1111-1111-111111111002'),
    ('11111111-1111-1111-1111-111111111203', 'ingreso', 'canon',         date_trunc('month', CURRENT_DATE)::date + 3, 520.00, 'Canon de arriendo del mes', '11111111-1111-1111-1111-111111111001'),
    ('11111111-1111-1111-1111-111111111203', 'egreso',  'luz',           date_trunc('month', CURRENT_DATE)::date + 6, 18.50,  'Planilla de luz',           '11111111-1111-1111-1111-111111111002'),
    ('11111111-1111-1111-1111-111111111203', 'egreso',  'agua',          date_trunc('month', CURRENT_DATE)::date + 6, 12.30,  'Planilla de agua',          '11111111-1111-1111-1111-111111111002'),
    ('11111111-1111-1111-1111-111111111205', 'egreso',  'internet',      date_trunc('month', CURRENT_DATE)::date + 7, 28.00,  'Internet del mes',          '11111111-1111-1111-1111-111111111002'),
    ('11111111-1111-1111-1111-111111111205', 'egreso',  'mantenimiento', date_trunc('month', CURRENT_DATE)::date + 8, 60.00,  'Limpieza post-huésped',     '11111111-1111-1111-1111-111111111002');
