-- CasaControl · Migración 002: depósito directo al administrador, liquidación e informe por reserva
--
-- Requiere la 001. Es idempotente y compatible con los datos existentes:
--   * todo movimiento anterior queda con 0 recibido directamente por el administrador;
--   * los movimientos anteriores no se vinculan a un contrato, así que la comisión de los meses
--     ya registrados sigue saliendo solo de sus informes (los reportes históricos no cambian).
--
--   docker compose exec -T db psql -v ON_ERROR_STOP=1 -U <usuario> -d <bd> < db/migraciones/002_deposito_directo_liquidacion.sql

BEGIN;

-- 1. Fórmula única de la comisión (la misma de informe_mensual.comision: redondeo a 2 decimales).
CREATE OR REPLACE FUNCTION calcular_comision(base NUMERIC, porcentaje NUMERIC) RETURNS NUMERIC
    LANGUAGE sql IMMUTABLE AS $$ SELECT ROUND(base * porcentaje / 100, 2) $$;

-- 2. Categorías que son cobro de alquiler (las únicas que admiten depósito directo).
ALTER TABLE catalogo_categoria_movimiento ADD COLUMN IF NOT EXISTS es_alquiler BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE catalogo_categoria_movimiento SET es_alquiler = TRUE WHERE codigo IN ('canon', 'reserva') AND NOT es_alquiler;

-- 3. Movimiento: importe que el cliente depositó directamente al administrador y contrato al que pertenece.
--    El valor del movimiento sigue siendo el cobro completo; el depósito es una parte de él (no otro ingreso).
ALTER TABLE movimiento ADD COLUMN IF NOT EXISTS monto_recibido_administrador NUMERIC(12,2) NOT NULL DEFAULT 0;
ALTER TABLE movimiento ADD COLUMN IF NOT EXISTS contrato_id UUID REFERENCES contrato(id) ON DELETE RESTRICT;
ALTER TABLE movimiento DROP CONSTRAINT IF EXISTS ck_recibido_administrador;
ALTER TABLE movimiento ADD CONSTRAINT ck_recibido_administrador CHECK (
    monto_recibido_administrador >= 0
    AND monto_recibido_administrador <= valor
    AND (monto_recibido_administrador = 0 OR (tipo = 'ingreso' AND contrato_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS ix_movimiento_contrato_fecha ON movimiento(contrato_id, fecha);

-- 4. Informe mensual: contrato liquidado y días disponibles del mes (estadísticas de ocupación).
ALTER TABLE informe_mensual ADD COLUMN IF NOT EXISTS contrato_id UUID REFERENCES contrato(id) ON DELETE RESTRICT;
ALTER TABLE informe_mensual ADD COLUMN IF NOT EXISTS dias_disponibles SMALLINT;
ALTER TABLE informe_mensual DROP CONSTRAINT IF EXISTS ck_dias_disponibles;
ALTER TABLE informe_mensual ADD CONSTRAINT ck_dias_disponibles
    CHECK (dias_disponibles IS NULL OR dias_disponibles BETWEEN 1 AND 31);

-- La comisión del informe usa la misma función (mismo resultado: ROUND(base × % / 100, 2)).
ALTER TABLE informe_mensual ALTER COLUMN comision
    SET EXPRESSION AS (calcular_comision(ingreso_bruto, porcentaje_aplicado));

-- 5. Detalle por reserva (formato «Informe detallado» de renta temporal). Se guarda con su informe.
CREATE TABLE IF NOT EXISTS reserva_informe (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    informe_id          UUID NOT NULL REFERENCES informe_mensual(id) ON DELETE CASCADE,
    codigo              VARCHAR(40) NOT NULL,
    fecha_inicio        DATE NOT NULL,
    fecha_fin           DATE NOT NULL,
    noches              SMALLINT NOT NULL CHECK (noches >= 0),
    ingreso_bruto       NUMERIC(12,2) NOT NULL CHECK (ingreso_bruto >= 0),
    ajustes             NUMERIC(12,2) NOT NULL DEFAULT 0,
    tarifa_servicio     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tarifa_servicio >= 0),
    retencion_impuestos NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (retencion_impuestos >= 0),
    tarifa_limpieza     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tarifa_limpieza >= 0),
    -- Cobro recibido = bruto + ajustes − tarifa por servicio − retención; neto = cobro − limpieza.
    cobro_recibido      NUMERIC(12,2) GENERATED ALWAYS AS
                        (ingreso_bruto + ajustes - tarifa_servicio - retencion_impuestos) STORED,
    reserva_neto        NUMERIC(12,2) GENERATED ALWAYS AS
                        (ingreso_bruto + ajustes - tarifa_servicio - retencion_impuestos - tarifa_limpieza) STORED,
    CONSTRAINT ck_reserva_fechas CHECK (fecha_fin >= fecha_inicio)
);
CREATE INDEX IF NOT EXISTS ix_reserva_informe ON reserva_informe(informe_id);

-- 6. Liquidación con el administrador por propiedad, contrato y mes.
--    comisión: la del informe del mes (cálculo actual) o, si no hay informe, calcular_comision(cobros de alquiler).
--    saldo = comisión − total recibido directamente por el administrador.
DROP VIEW IF EXISTS vw_resumen_mensual;
DROP VIEW IF EXISTS vw_liquidacion_administracion;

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

COMMIT;
