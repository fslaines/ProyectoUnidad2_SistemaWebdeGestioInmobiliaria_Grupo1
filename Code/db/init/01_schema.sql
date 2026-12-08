-- CasaControl · Modelo físico v3 (18 tablas)
-- RF/RN del SRS v1.0 · ver referencias en los comentarios de cada tabla

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TYPE rol_usuario      AS ENUM ('propietario', 'administrador', 'asistente'); -- CR-01
CREATE TYPE estado_propiedad AS ENUM ('rentada', 'libre', 'mantenimiento');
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

CREATE TABLE catalogo_estado_bien (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden   SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE catalogo_categoria_movimiento (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    tipo    tipo_movimiento NOT NULL, -- RN-22: separa categorías de ingreso y de egreso
    orden   SMALLINT NOT NULL DEFAULT 0
);

CREATE TABLE catalogo_tipo_novedad (
    codigo  VARCHAR(40) PRIMARY KEY,
    etiqueta VARCHAR(80) NOT NULL,
    orden   SMALLINT NOT NULL DEFAULT 0
);

-- 2. Usuarios y permisos (RF-05, RF-06, RN-10)

CREATE TABLE usuario (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre         VARCHAR(120) NOT NULL,
    email          VARCHAR(160) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    rol            rol_usuario  NOT NULL,
    activo         BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- Las 9 claves que arma la matriz de PANT-08 y que leen los middlewares requirePermiso/requireAlgunPermiso
CREATE TABLE permisos_rol (
    rol         rol_usuario PRIMARY KEY,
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

-- 3. Propiedades y modalidad (RF-01..04, RF-30, RN-07, RN-11, RN-15)

CREATE TABLE propiedad (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propietario_id   UUID NOT NULL REFERENCES usuario(id) ON DELETE RESTRICT,
    administrador_id UUID REFERENCES usuario(id) ON DELETE RESTRICT,
    nombre           VARCHAR(120)  NOT NULL,
    ubicacion        VARCHAR(255)  NOT NULL,
    clasificacion    VARCHAR(40)   NOT NULL REFERENCES catalogo_clasificacion(codigo),
    metros_cuadrados NUMERIC(10,2) NOT NULL CHECK (metros_cuadrados > 0),
    infraestructura  TEXT,
    tipo_renta       VARCHAR(40) REFERENCES catalogo_tipo_renta(codigo),
    estado           estado_propiedad NOT NULL DEFAULT 'libre',
    creado_en        TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- Una propiedad rentada debe indicar su tipo de renta (RN-07)
    CONSTRAINT ck_renta_si_rentada
        CHECK (estado <> 'rentada' OR tipo_renta IS NOT NULL)
);

-- Historial de modalidad (RN-15, PD-02): un solo período abierto (hasta IS NULL) por propiedad
CREATE TABLE historial_modalidad (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propiedad_id UUID NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    tipo_renta   VARCHAR(40) NOT NULL REFERENCES catalogo_tipo_renta(codigo),
    desde        DATE NOT NULL,
    hasta        DATE,
    CONSTRAINT ck_rango_historial CHECK (hasta IS NULL OR hasta >= desde)
);

-- Administrador de la propiedad (persona a cargo bajo un contrato de administración).
-- No es usuario del sistema ni recibe permisos; la excepción es el propio dueño
-- (usuario_id = propietario_id), que puede administrar sus inmuebles. Ver db/migraciones/001.
CREATE TABLE administrador_propiedad (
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

CREATE UNIQUE INDEX uq_administrador_cedula
    ON administrador_propiedad (propietario_id, cedula) WHERE cedula IS NOT NULL;

-- 4. Inquilinos y contratos (RF-07..09, RF-29, RF-32, RN-06, RN-13, RN-14, RN-21)

-- Arrendatario de renta tradicional o anticresis (ST-05); no es usuario del sistema
CREATE TABLE inquilino (
    id        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nombre    VARCHAR(120) NOT NULL,
    cedula    VARCHAR(20),
    telefono  VARCHAR(30),
    email     VARCHAR(160),
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE contrato (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propiedad_id        UUID NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    inquilino_id        UUID REFERENCES inquilino(id) ON DELETE RESTRICT, -- NULL en contratos de administración
    tipo                VARCHAR(40) NOT NULL REFERENCES catalogo_tipo_contrato(codigo),
    fecha_firma         DATE NOT NULL,
    fecha_inicio        DATE NOT NULL,
    fecha_vencimiento   DATE NOT NULL,
    garantia            NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (garantia >= 0),
    porcentaje_comision NUMERIC(5,2),
    dias_aviso          INTEGER CHECK (dias_aviso IS NULL OR dias_aviso >= 0), -- RF-29, CR-03
    estado              estado_contrato NOT NULL DEFAULT 'vigente',
    ruta_pdf            VARCHAR(500) NOT NULL,
    subido_por          UUID REFERENCES usuario(id) ON DELETE SET NULL,
    -- Persona a cargo en los contratos de administración (la API lo exige en los nuevos)
    administrador_propiedad_id UUID REFERENCES administrador_propiedad(id) ON DELETE RESTRICT,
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
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propiedad_id    UUID NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    descripcion     VARCHAR(255) NOT NULL,
    categoria       VARCHAR(80)  NOT NULL,
    cantidad        INTEGER      NOT NULL CHECK (cantidad > 0),
    precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
    estado          VARCHAR(40) NOT NULL DEFAULT 'nuevo' REFERENCES catalogo_estado_bien(codigo),
    fecha           DATE NOT NULL DEFAULT CURRENT_DATE,
    observaciones   TEXT
);

-- 6. Informes mensuales y novedades (RF-13..17, RN-01, RN-02, RN-05)

CREATE TABLE informe_mensual (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propiedad_id         UUID NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    mes                  DATE NOT NULL CHECK (EXTRACT(DAY FROM mes) = 1), -- siempre el día 1
    ingreso_bruto        NUMERIC(12,2) NOT NULL CHECK (ingreso_bruto >= 0),
    porcentaje_aplicado  NUMERIC(5,2)  NOT NULL,
    -- Comisión calculada por la base: ingreso bruto x porcentaje (RN-01, RF-17)
    comision             NUMERIC(12,2) GENERATED ALWAYS AS
                         (ROUND(ingreso_bruto * porcentaje_aplicado / 100, 2)) STORED,
    origen               VARCHAR(10) NOT NULL DEFAULT 'pdf' CHECK (origen IN ('pdf', 'api')),
    ruta_pdf             VARCHAR(500) NOT NULL,
    subido_por           UUID REFERENCES usuario(id) ON DELETE SET NULL,
    creado_en            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (propiedad_id, mes),
    CONSTRAINT ck_porcentaje_aplicado CHECK (porcentaje_aplicado IN (0, 20, 25, 30))
);

CREATE TABLE novedad_mensual (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propiedad_id UUID NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    bien_id      UUID REFERENCES bien_inventario(id) ON DELETE SET NULL,
    mes          DATE NOT NULL CHECK (EXTRACT(DAY FROM mes) = 1),
    tipo         VARCHAR(40) NOT NULL REFERENCES catalogo_tipo_novedad(codigo),
    descripcion  TEXT NOT NULL,
    costo        NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (costo >= 0)
);

-- 7. Movimientos (RF-18..20, RN-22) y su historial de cambios

CREATE TABLE movimiento (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propiedad_id   UUID NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    tipo           tipo_movimiento NOT NULL,
    categoria      VARCHAR(40) NOT NULL REFERENCES catalogo_categoria_movimiento(codigo),
    fecha          DATE NOT NULL,
    valor          NUMERIC(12,2) NOT NULL CHECK (valor > 0),
    descripcion    TEXT,
    registrado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    creado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Cada PUT a /api/movimientos/:id guarda aquí el valor anterior y el nuevo (misma transacción)
CREATE TABLE historial_movimiento (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    movimiento_id  UUID NOT NULL REFERENCES movimiento(id) ON DELETE CASCADE,
    valor_anterior NUMERIC(12,2) NOT NULL,
    valor_nuevo    NUMERIC(12,2) NOT NULL,
    modificado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    modificado_en  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. Cierre de mes (RF-24..26, RN-08, RN-16)

CREATE TABLE cierre_mes (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    propiedad_id  UUID NOT NULL REFERENCES propiedad(id) ON DELETE RESTRICT,
    mes           DATE NOT NULL CHECK (EXTRACT(DAY FROM mes) = 1),
    estado        estado_cierre NOT NULL DEFAULT 'abierto',
    ejecutado_por UUID REFERENCES usuario(id) ON DELETE SET NULL,
    cerrado_en    TIMESTAMPTZ,
    resumen       JSONB,  -- resumen consolidado guardado al cerrar (RF-24)
    UNIQUE (propiedad_id, mes),
    CONSTRAINT ck_cierre_completo
        CHECK (estado <> 'cerrado' OR (cerrado_en IS NOT NULL AND ejecutado_por IS NOT NULL))
);

-- Índices

CREATE INDEX ix_propiedad_propietario ON propiedad(propietario_id);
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

-- Disparador de mes cerrado (RNF-03): bloquea INSERT/UPDATE/DELETE en el período cerrado

CREATE FUNCTION fila_en_mes_cerrado(fila JSONB) RETURNS BOOLEAN AS $$
    SELECT EXISTS (
        SELECT 1
        FROM cierre_mes c
        WHERE c.estado = 'cerrado'
          AND c.propiedad_id = (fila->>'propiedad_id')::uuid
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

CREATE VIEW vw_resumen_mensual AS
WITH mov AS (
    SELECT propiedad_id,
           date_trunc('month', fecha)::date AS mes,
           SUM(valor) FILTER (WHERE tipo = 'ingreso') AS ingresos,
           SUM(valor) FILTER (WHERE tipo = 'egreso')  AS egresos
    FROM movimiento
    GROUP BY propiedad_id, date_trunc('month', fecha)
)
SELECT COALESCE(m.propiedad_id, i.propiedad_id) AS propiedad_id,
       COALESCE(m.mes, i.mes)                   AS mes,
       COALESCE(m.ingresos, 0)                  AS ingresos,
       COALESCE(m.egresos, 0)                   AS egresos,
       COALESCE(i.comision, 0)                  AS comision,
       COALESCE(m.ingresos, 0) - COALESCE(m.egresos, 0) - COALESCE(i.comision, 0)
                                                AS utilidad_neta
FROM mov m
FULL JOIN informe_mensual i
       ON i.propiedad_id = m.propiedad_id AND i.mes = m.mes;
