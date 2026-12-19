-- CasaControl · Modelo físico v3 (21 tablas)
-- RF/RN del SRS v1.0 · ver referencias en los comentarios de cada tabla

-- Claves primarias cortas y legibles: prefijo de 3 letras + correlativo (USU-0001, PRO-0012, ...).
-- Reemplazan a los UUID de 36 caracteres; el correlativo crece a más dígitos si pasa de 9999.
CREATE DOMAIN id_corto AS VARCHAR(12);

CREATE FUNCTION nuevo_id(prefijo TEXT, n BIGINT) RETURNS TEXT
    LANGUAGE sql IMMUTABLE AS $$ SELECT prefijo || '-' || LPAD(n::text, GREATEST(4, LENGTH(n::text)), '0') $$;

CREATE SEQUENCE seq_usuario;
CREATE SEQUENCE seq_propiedad;
CREATE SEQUENCE seq_historial_modalidad;
CREATE SEQUENCE seq_administrador_propiedad;
CREATE SEQUENCE seq_inquilino;
CREATE SEQUENCE seq_contrato;
CREATE SEQUENCE seq_bien_inventario;
CREATE SEQUENCE seq_informe_mensual;
CREATE SEQUENCE seq_reserva_informe;
CREATE SEQUENCE seq_novedad_mensual;
CREATE SEQUENCE seq_movimiento;
CREATE SEQUENCE seq_historial_movimiento;
CREATE SEQUENCE seq_cierre_mes;

CREATE TYPE estado_contrato  AS ENUM ('vigente', 'vencido', 'terminado');
CREATE TYPE tipo_movimiento  AS ENUM ('ingreso', 'egreso');
CREATE TYPE estado_cierre    AS ENUM ('abierto', 'en_revision', 'cerrado');

-- 1. Catálogos (alimentan GET /api/catalogos; editables sin tocar el esquema)

CREATE TABLE catalogo_clasificacion (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden   SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE catalogo_tipo_renta (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden   SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE catalogo_tipo_contrato (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden   SMALLINT NOT NULL DEFAULT 0
);

-- Estados editables desde la pantalla «Estados»: no se borran, se activan o desactivan.
-- Un estado inactivo ya no se ofrece en los formularios, pero los registros que lo usan lo conservan.
-- sistema = TRUE: lo usa la lógica de la aplicación (p. ej. «libre», «dado_de_baja»); se puede
-- renombrar pero no desactivar.
CREATE TABLE catalogo_estado_propiedad (
    codigo   VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden    SMALLINT NOT NULL DEFAULT 0,
    activo   BOOLEAN  NOT NULL DEFAULT TRUE,
    sistema  BOOLEAN  NOT NULL DEFAULT FALSE
);

CREATE TABLE catalogo_estado_bien (
    codigo   VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden    SMALLINT NOT NULL DEFAULT 0,
    activo   BOOLEAN  NOT NULL DEFAULT TRUE,
    sistema  BOOLEAN  NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX uq_estado_propiedad_etiqueta ON catalogo_estado_propiedad (LOWER(BTRIM(etiqueta)));
CREATE UNIQUE INDEX uq_estado_bien_etiqueta ON catalogo_estado_bien (LOWER(BTRIM(etiqueta)));

CREATE TABLE catalogo_categoria_movimiento (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    tipo    tipo_movimiento NOT NULL, -- RN-22: separa categorías de ingreso y de egreso
    es_alquiler BOOLEAN NOT NULL DEFAULT FALSE, -- cobro de alquiler: admite depósito directo al administrador
    orden   SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE catalogo_tipo_novedad (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden   SMALLINT NOT NULL DEFAULT 0
);

-- 2. Usuarios y permisos (RF-05, RF-06, RN-10)

-- Roles y sus permisos: las 9 claves que arma la matriz de PANT-08 y que leen los middlewares
-- requirePermiso/requireAlgunPermiso. El administrador puede crear roles desde «Usuarios y roles».
-- sistema = TRUE: rol base (CR-01) con comportamiento propio en la aplicación.
CREATE TABLE permisos_rol (
    rol         VARCHAR(40) PRIMARY KEY,
    etiqueta    VARCHAR(40) NOT NULL,
    sistema     BOOLEAN NOT NULL DEFAULT FALSE,
    propiedades BOOLEAN NOT NULL DEFAULT FALSE,
    contratos   BOOLEAN NOT NULL DEFAULT FALSE,
    inventario  BOOLEAN NOT NULL DEFAULT FALSE,
    movimientos BOOLEAN NOT NULL DEFAULT FALSE,
    informes    BOOLEAN NOT NULL DEFAULT FALSE,
    reportes    BOOLEAN NOT NULL DEFAULT FALSE,
    cierre      BOOLEAN NOT NULL DEFAULT FALSE,
    usuarios    BOOLEAN NOT NULL DEFAULT FALSE,
    catalogos   BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE UNIQUE INDEX uq_rol_etiqueta ON permisos_rol (LOWER(BTRIM(etiqueta)));

CREATE TABLE usuario (
    id             id_corto PRIMARY KEY DEFAULT nuevo_id('USU', nextval('seq_usuario')),
    nombre         VARCHAR(120) NOT NULL,
    email          VARCHAR(160) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    rol            VARCHAR(40)  NOT NULL REFERENCES permisos_rol(rol),
    activo         BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- 3. Propiedades y modalidad (RF-01..04, RF-30, RN-07, RN-11, RN-15)

CREATE TABLE propiedad (
    id               id_corto PRIMARY KEY DEFAULT nuevo_id('PRO', nextval('seq_propiedad')),
    propietario_id   id_corto NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    administrador_id id_corto REFERENCES usuario(id) ON DELETE RESTRICT,
    -- Número de predio (catastral): distingue al inmueble; no puede repetirse (ver uq_propiedad_predio)
    predio           VARCHAR(30)   NOT NULL CHECK (BTRIM(predio) <> ''),
    nombre           VARCHAR(120)  NOT NULL,
    ubicacion        VARCHAR(255)  NOT NULL,
    clasificacion    VARCHAR(40)   NOT NULL REFERENCES catalogo_clasificacion(codigo),
    metros_cuadrados NUMERIC(10,2) NOT NULL CHECK (metros_cuadrados > 0),
    infraestructura  TEXT,
    tipo_renta       VARCHAR(40) REFERENCES catalogo_tipo_renta(codigo),
    estado           VARCHAR(40) NOT NULL DEFAULT 'libre' REFERENCES catalogo_estado_propiedad(codigo),
    -- Baja lógica: una propiedad inactiva sigue con su historial, pero no admite registros nuevos
    activa           BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Una propiedad rentada debe indicar su tipo de renta (RN-07)
    CONSTRAINT ck_renta_si_rentada
        CHECK (estado <> 'rentada' OR tipo_renta IS NOT NULL)
);

-- Historial de modalidad (RN-15, PD-02): un solo período abierto (hasta IS NULL) por propiedad
CREATE TABLE historial_modalidad (
    id           id_corto PRIMARY KEY DEFAULT nuevo_id('HMO', nextval('seq_historial_modalidad')),
    propiedad_id id_corto NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    tipo_renta   VARCHAR(40) NOT NULL REFERENCES catalogo_tipo_renta(codigo),
    desde        DATE NOT NULL,
    hasta        DATE,
    CONSTRAINT ck_rango_historial CHECK (hasta IS NULL OR hasta >= desde)
);

-- Administrador de la propiedad (persona a cargo bajo un contrato de administración).
-- No es usuario del sistema ni recibe permisos; la excepción es el propio dueño
-- (usuario_id = propietario_id), que puede administrar sus inmuebles. Ver db/migraciones/001.
CREATE TABLE administrador_propiedad (
    id             id_corto PRIMARY KEY DEFAULT nuevo_id('ADM', nextval('seq_administrador_propiedad')),
    propietario_id id_corto NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    usuario_id     id_corto REFERENCES usuario(id) ON DELETE RESTRICT,
    nombre         VARCHAR(120) NOT NULL,
    cedula         VARCHAR(20),
    telefono       VARCHAR(30),
    email          VARCHAR(160),
    registrado_por id_corto REFERENCES usuario(id) ON DELETE SET NULL,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_administrador_usuario UNIQUE (propietario_id, usuario_id),
    CONSTRAINT ck_administrador_usuario_es_propietario
        CHECK (usuario_id IS NULL OR usuario_id = propietario_id)
);

CREATE UNIQUE INDEX uq_administrador_cedula
    ON administrador_propiedad (propietario_id, cedula) WHERE cedula IS NOT NULL;

-- 4. Inquilinos y contratos (RF-07..09, RF-29, RF-32, RN-06, RN-13, RN-14, RN-21)

-- Arrendatario de renta tradicional o anticresis (ST-05); no es usuario del sistema
CREATE TABLE inquilino (
    id        id_corto PRIMARY KEY DEFAULT nuevo_id('INQ', nextval('seq_inquilino')),
    nombre    VARCHAR(120) NOT NULL,
    cedula    VARCHAR(20),
    telefono  VARCHAR(30),
    email     VARCHAR(160),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE contrato (
    id                  id_corto PRIMARY KEY DEFAULT nuevo_id('CON', nextval('seq_contrato')),
    propiedad_id        id_corto NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    inquilino_id        id_corto REFERENCES inquilino(id) ON DELETE RESTRICT, -- NULL en contratos de administración
    tipo                VARCHAR(40) NOT NULL REFERENCES catalogo_tipo_contrato(codigo),
    fecha_firma         DATE NOT NULL,
    fecha_inicio        DATE NOT NULL,
    fecha_vencimiento   DATE NOT NULL,
    garantia            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (garantia >= 0),
    porcentaje_comision NUMERIC(5,2),
    dias_aviso          INTEGER CHECK (dias_aviso IS NULL OR dias_aviso >= 0), -- RF-29, CR-03
    estado              estado_contrato NOT NULL DEFAULT 'vigente',
    ruta_pdf            VARCHAR(500) NOT NULL,
    subido_por          id_corto REFERENCES usuario(id) ON DELETE SET NULL,
    -- Persona a cargo en los contratos de administración (la API lo exige en los nuevos)
    administrador_propiedad_id id_corto REFERENCES administrador_propiedad(id) ON DELETE RESTRICT,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_fechas_contrato
        CHECK (fecha_inicio >= fecha_firma AND fecha_vencimiento >= fecha_inicio),
    -- El porcentaje (0, 20, 25 o 30 %) solo existe en el contrato de administración (RN-12);
    -- 0 % es un valor elegido y NULL significa «sin porcentaje»
    CONSTRAINT ck_porcentaje_valido
        CHECK (porcentaje_comision IS NULL OR porcentaje_comision IN (0, 20, 25, 30)),
    CONSTRAINT ck_porcentaje_solo_administracion
        CHECK ((tipo = 'administracion') = (porcentaje_comision IS NOT NULL))
);

-- 5. Inventario (RF-10..12, RF-31, RN-09, RN-20)

CREATE TABLE bien_inventario (
    id              id_corto PRIMARY KEY DEFAULT nuevo_id('BIE', nextval('seq_bien_inventario')),
    propiedad_id    id_corto NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    codigo          VARCHAR(20)  NOT NULL, -- lo genera tr_bien_codigo
    descripcion     VARCHAR(255) NOT NULL,
    categoria       VARCHAR(80)  NOT NULL,
    cantidad        INTEGER      NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
    estado          VARCHAR(40) NOT NULL DEFAULT 'nuevo' REFERENCES catalogo_estado_bien(codigo),
    fecha           DATE NOT NULL DEFAULT CURRENT_DATE,
    observaciones   TEXT,
    CONSTRAINT uq_bien_codigo UNIQUE (propiedad_id, codigo)
);

-- Código legible de cada bien, generado a partir de sus datos: 3 letras de la categoría + correlativo
-- dentro de la propiedad (p. ej. ELE-001, MUE-002). La clave primaria es el id corto (BIE-0001).
CREATE FUNCTION prefijo_bien(categoria TEXT) RETURNS TEXT
    LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(NULLIF(LEFT(REGEXP_REPLACE(
        UPPER(TRANSLATE(categoria, 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')), '[^A-Z0-9]', '', 'g'), 3), ''), 'BIE')
$$;

CREATE FUNCTION asignar_codigo_bien() RETURNS trigger AS $$
DECLARE
    prefijo TEXT := prefijo_bien(NEW.categoria);
    siguiente INTEGER;
BEGIN
    -- Un alta a la vez por propiedad, para que dos bienes no reciban el mismo número.
    PERFORM pg_advisory_xact_lock(hashtext(NEW.propiedad_id::text));
    SELECT COALESCE(MAX(SPLIT_PART(codigo, '-', 2)::int), 0) + 1 INTO siguiente
    FROM bien_inventario
    WHERE propiedad_id = NEW.propiedad_id AND SPLIT_PART(codigo, '-', 1) = prefijo;
    NEW.codigo := prefijo || '-' || LPAD(siguiente::text, GREATEST(3, LENGTH(siguiente::text)), '0');
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_bien_codigo
    BEFORE INSERT ON bien_inventario
    FOR EACH ROW EXECUTE FUNCTION asignar_codigo_bien();

-- 6. Informes mensuales y novedades (RF-13..17, RN-01, RN-02, RN-05)

-- Fórmula única de la comisión (redondeo a 2 decimales); la usan el informe y la liquidación.
CREATE FUNCTION calcular_comision(base NUMERIC, porcentaje NUMERIC) RETURNS NUMERIC
    LANGUAGE sql IMMUTABLE AS $$ SELECT ROUND(base * porcentaje / 100, 2) $$;

CREATE TABLE informe_mensual (
    id                   id_corto PRIMARY KEY DEFAULT nuevo_id('INF', nextval('seq_informe_mensual')),
    propiedad_id         id_corto NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    mes                  DATE NOT NULL CHECK (EXTRACT(DAY FROM mes) = 1), -- siempre el día 1
    ingreso_bruto        NUMERIC(12,2) NOT NULL CHECK (ingreso_bruto >= 0),
    porcentaje_aplicado  NUMERIC(5,2)  NOT NULL,
    -- Comisión calculada por la base: ingreso bruto x porcentaje (RN-01, RF-17)
    comision             NUMERIC(12,2) GENERATED ALWAYS AS
                         (calcular_comision(ingreso_bruto, porcentaje_aplicado)) STORED,
    origen               VARCHAR(10) NOT NULL DEFAULT 'pdf' CHECK (origen IN ('pdf', 'api')),
    ruta_pdf             VARCHAR(500) NOT NULL,
    subido_por           id_corto REFERENCES usuario(id) ON DELETE SET NULL,
    contrato_id          id_corto REFERENCES contrato(id) ON DELETE RESTRICT, -- contrato de administración liquidado
    dias_disponibles     SMALLINT, -- días abiertos del mes (estadísticas de ocupación)
    creado_en            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (propiedad_id, mes),
    CONSTRAINT ck_dias_disponibles CHECK (dias_disponibles IS NULL OR dias_disponibles BETWEEN 1 AND 31),
    CONSTRAINT ck_porcentaje_aplicado CHECK (porcentaje_aplicado IN (0, 20, 25, 30))
);

-- Detalle por reserva (formato «Informe detallado» de renta temporal)
CREATE TABLE reserva_informe (
    id                  id_corto PRIMARY KEY DEFAULT nuevo_id('RES', nextval('seq_reserva_informe')),
    informe_id          id_corto NOT NULL REFERENCES informe_mensual(id) ON DELETE CASCADE,
    codigo              VARCHAR(40) NOT NULL,
    fecha_inicio        DATE NOT NULL,
    fecha_fin           DATE NOT NULL,
    noches              SMALLINT NOT NULL CHECK (noches >= 0),
    ingreso_bruto       NUMERIC(12,2) NOT NULL CHECK (ingreso_bruto >= 0),
    ajustes             NUMERIC(12,2) NOT NULL DEFAULT 0,
    tarifa_servicio     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tarifa_servicio >= 0),
    retencion_impuestos NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (retencion_impuestos >= 0),
    tarifa_limpieza     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tarifa_limpieza >= 0),
    cobro_recibido      NUMERIC(12,2) GENERATED ALWAYS AS
                        (ingreso_bruto + ajustes - tarifa_servicio - retencion_impuestos) STORED,
    reserva_neto        NUMERIC(12,2) GENERATED ALWAYS AS
                        (ingreso_bruto + ajustes - tarifa_servicio - retencion_impuestos - tarifa_limpieza) STORED,
    CONSTRAINT ck_reserva_fechas CHECK (fecha_fin >= fecha_inicio)
);

CREATE TABLE novedad_mensual (
    id           id_corto PRIMARY KEY DEFAULT nuevo_id('NOV', nextval('seq_novedad_mensual')),
    propiedad_id id_corto NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    bien_id      id_corto REFERENCES bien_inventario(id) ON DELETE SET NULL,
    mes          DATE NOT NULL CHECK (EXTRACT(DAY FROM mes) = 1),
    tipo         VARCHAR(40) NOT NULL REFERENCES catalogo_tipo_novedad(codigo),
    descripcion  TEXT NOT NULL,
    costo        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (costo >= 0)
);

-- 7. Movimientos (RF-18..20, RN-22) y su historial de cambios

CREATE TABLE movimiento (
    id             id_corto PRIMARY KEY DEFAULT nuevo_id('MOV', nextval('seq_movimiento')),
    propiedad_id   id_corto NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    tipo           tipo_movimiento NOT NULL,
    categoria      VARCHAR(40) NOT NULL REFERENCES catalogo_categoria_movimiento(codigo),
    fecha          DATE NOT NULL,
    valor          NUMERIC(12,2) NOT NULL CHECK (valor > 0),
    descripcion    TEXT,
    registrado_por id_corto REFERENCES usuario(id) ON DELETE SET NULL,
    -- Parte del cobro que el cliente depositó directamente al administrador (no es otro ingreso)
    monto_recibido_administrador NUMERIC(12,2) NOT NULL DEFAULT 0,
    contrato_id    id_corto REFERENCES contrato(id) ON DELETE RESTRICT, -- contrato de administración del cobro
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_recibido_administrador CHECK (
        monto_recibido_administrador >= 0
        AND monto_recibido_administrador <= valor
        AND (monto_recibido_administrador = 0 OR (tipo = 'ingreso' AND contrato_id IS NOT NULL)))
);

-- Cada PUT a /api/movimientos/:id guarda aquí el valor anterior y el nuevo (misma transacción)
CREATE TABLE historial_movimiento (
    id             id_corto PRIMARY KEY DEFAULT nuevo_id('HMV', nextval('seq_historial_movimiento')),
    movimiento_id  id_corto NOT NULL REFERENCES movimiento(id) ON DELETE CASCADE,
    valor_anterior NUMERIC(12,2) NOT NULL,
    valor_nuevo    NUMERIC(12,2) NOT NULL,
    modificado_por id_corto REFERENCES usuario(id) ON DELETE SET NULL,
    modificado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Cierre de mes (RF-24..26, RN-08, RN-16)

CREATE TABLE cierre_mes (
    id            id_corto PRIMARY KEY DEFAULT nuevo_id('CIE', nextval('seq_cierre_mes')),
    propiedad_id  id_corto NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    mes           DATE NOT NULL CHECK (EXTRACT(DAY FROM mes) = 1),
    estado        estado_cierre NOT NULL DEFAULT 'abierto',
    ejecutado_por id_corto REFERENCES usuario(id) ON DELETE SET NULL,
    cerrado_en    TIMESTAMPTZ,
    resumen       JSONB,  -- resumen consolidado guardado al cerrar (RF-24)
    UNIQUE (propiedad_id, mes),
    CONSTRAINT ck_cierre_completo
        CHECK (estado <> 'cerrado' OR (cerrado_en IS NOT NULL AND ejecutado_por IS NOT NULL))
);

-- Índices

CREATE INDEX ix_propiedad_propietario ON propiedad(propietario_id);
-- No puede haber dos propiedades con el mismo nombre ni con el mismo predio
-- (sin distinguir mayúsculas ni espacios al inicio o al final).
CREATE UNIQUE INDEX uq_propiedad_nombre ON propiedad (LOWER(BTRIM(nombre)));
CREATE UNIQUE INDEX uq_propiedad_predio ON propiedad (UPPER(BTRIM(predio)));
CREATE INDEX ix_propiedad_administrador ON propiedad(administrador_id);
CREATE INDEX ix_contrato_propiedad ON contrato(propiedad_id);
CREATE INDEX ix_contrato_inquilino ON contrato(inquilino_id);
CREATE INDEX ix_contrato_administrador ON contrato(administrador_propiedad_id);
CREATE INDEX ix_contrato_vencimiento ON contrato(fecha_vencimiento) WHERE estado = 'vigente';
CREATE INDEX ix_bien_propiedad ON bien_inventario(propiedad_id);
CREATE INDEX ix_novedad_propiedad_mes ON novedad_mensual(propiedad_id, mes);
CREATE INDEX ix_movimiento_propiedad_fecha ON movimiento(propiedad_id, fecha);
CREATE INDEX ix_historial_movimiento_movimiento ON historial_movimiento(movimiento_id);
CREATE INDEX ix_historial_propiedad ON historial_modalidad(propiedad_id);
CREATE INDEX ix_movimiento_contrato_fecha ON movimiento(contrato_id, fecha);
CREATE INDEX ix_reserva_informe ON reserva_informe(informe_id);

-- Disparador de mes cerrado (RNF-03): bloquea INSERT/UPDATE/DELETE en el período cerrado

CREATE FUNCTION fila_en_mes_cerrado(fila JSONB) RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM cierre_mes c
        WHERE c.estado = 'cerrado'
          AND c.propiedad_id = (fila->>'propiedad_id')
          AND c.mes = COALESCE(
                (fila->>'mes')::date,
                date_trunc('month', (fila->>'fecha')::date)::date)
    );
$$ LANGUAGE sql STABLE;

CREATE FUNCTION bloquear_mes_cerrado() RETURNS trigger AS $$
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') AND fila_en_mes_cerrado(to_jsonb(OLD)) THEN
        RAISE EXCEPTION 'El mes está cerrado: no se puede modificar % ', TG_TABLE_NAME;
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') AND fila_en_mes_cerrado(to_jsonb(NEW)) THEN
        RAISE EXCEPTION 'El mes está cerrado: no se puede modificar % ', TG_TABLE_NAME;
    END IF;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tr_movimiento_mes_cerrado
    BEFORE INSERT OR UPDATE OR DELETE ON movimiento
    FOR EACH ROW EXECUTE FUNCTION bloquear_mes_cerrado();

CREATE TRIGGER tr_informe_mes_cerrado
    BEFORE INSERT OR UPDATE OR DELETE ON informe_mensual
    FOR EACH ROW EXECUTE FUNCTION bloquear_mes_cerrado();

CREATE TRIGGER tr_novedad_mes_cerrado
    BEFORE INSERT OR UPDATE OR DELETE ON novedad_mensual
    FOR EACH ROW EXECUTE FUNCTION bloquear_mes_cerrado();

-- Vistas

CREATE VIEW vw_valor_inventario AS
SELECT propiedad_id,
       SUM(cantidad * precio_unitario) AS valor_total
FROM bien_inventario
WHERE estado <> 'dado_de_baja'
GROUP BY propiedad_id;

-- Liquidación con el administrador (ver db/migraciones/002)
CREATE VIEW vw_liquidacion_administracion AS
WITH cobros AS (
    SELECT m.propiedad_id,
           date_trunc('month', m.fecha)::date       AS mes,
           m.contrato_id,
           SUM(m.valor)                             AS ingresos_alquiler,
           SUM(m.monto_recibido_administrador)      AS recibido_administrador,
           COUNT(*) FILTER (WHERE m.monto_recibido_administrador > 0) AS depositos
    FROM movimiento m
    JOIN catalogo_categoria_movimiento cat ON cat.codigo = m.categoria AND cat.es_alquiler
    WHERE m.tipo = 'ingreso' AND m.contrato_id IS NOT NULL
    GROUP BY m.propiedad_id, date_trunc('month', m.fecha), m.contrato_id
),
informes AS (
    SELECT i.*,
           COALESCE(i.contrato_id, (
               SELECT c.id FROM contrato c
               WHERE c.propiedad_id = i.propiedad_id
                 AND c.tipo = 'administracion'
                 AND c.fecha_inicio < (i.mes + INTERVAL '1 month')
                 AND c.fecha_vencimiento >= i.mes
               ORDER BY c.fecha_inicio DESC
               LIMIT 1)) AS contrato_resuelto
    FROM informe_mensual i
),
claves AS (
    SELECT propiedad_id, mes, contrato_id FROM cobros
    UNION
    SELECT propiedad_id, mes, contrato_resuelto FROM informes
),
calculo AS (
    SELECT k.propiedad_id, k.mes, k.contrato_id,
           i.id AS informe_id,
           CASE WHEN i.id IS NOT NULL THEN 'informe' ELSE 'cobros' END AS origen_comision,
           COALESCE(i.porcentaje_aplicado, c.porcentaje_comision, 0)    AS porcentaje,
           COALESCE(i.ingreso_bruto, co.ingresos_alquiler, 0)           AS base_comision,
           COALESCE(i.comision,
                    calcular_comision(COALESCE(co.ingresos_alquiler, 0), COALESCE(c.porcentaje_comision, 0))) AS comision,
           COALESCE(co.ingresos_alquiler, 0)                            AS ingresos_alquiler,
           COALESCE(co.recibido_administrador, 0)                       AS recibido_administrador,
           COALESCE(co.depositos, 0)                                    AS depositos
    FROM claves k
    LEFT JOIN contrato c ON c.id = k.contrato_id
    LEFT JOIN informes i ON i.propiedad_id = k.propiedad_id AND i.mes = k.mes
                        AND i.contrato_resuelto IS NOT DISTINCT FROM k.contrato_id
    LEFT JOIN cobros co ON co.propiedad_id = k.propiedad_id AND co.mes = k.mes
                       AND co.contrato_id IS NOT DISTINCT FROM k.contrato_id
)
SELECT calculo.*, comision - recibido_administrador AS saldo
FROM calculo;

-- vw_resumen_mensual toma la comisión de la liquidación (para meses con informe es la misma de antes).
CREATE VIEW vw_resumen_mensual AS
WITH mov AS (
    SELECT propiedad_id,
           date_trunc('month', fecha)::date AS mes,
           SUM(valor) FILTER (WHERE tipo = 'ingreso') AS ingresos,
           SUM(valor) FILTER (WHERE tipo = 'egreso')  AS egresos
    FROM movimiento
    GROUP BY propiedad_id, date_trunc('month', fecha)
),
com AS (
    SELECT propiedad_id, mes, SUM(comision) AS comision
    FROM vw_liquidacion_administracion
    GROUP BY propiedad_id, mes
)
SELECT COALESCE(m.propiedad_id, c.propiedad_id) AS propiedad_id,
       COALESCE(m.mes, c.mes)                   AS mes,
       COALESCE(m.ingresos, 0)                  AS ingresos,
       COALESCE(m.egresos, 0)                   AS egresos,
       COALESCE(c.comision, 0)                  AS comision,
       COALESCE(m.ingresos, 0) - COALESCE(m.egresos, 0) - COALESCE(c.comision, 0)
                                                AS utilidad_neta
FROM mov m
FULL JOIN com c ON c.propiedad_id = m.propiedad_id AND c.mes = m.mes;
